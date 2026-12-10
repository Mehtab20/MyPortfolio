-- Admin actions as Postgres functions. Each call is one transaction, so
-- publishing, saving history, undo and reordering can't half-happen.
-- Who may call them is checked by the Vercel function (api/admin.js) before
-- it runs them: a valid Neon Auth token for a user listed in admins.

-- Claims the site must never make (same rules as scripts/check-content.mjs;
-- tests/db.test.mjs checks the two lists agree).
create function content_problems(doc jsonb) returns text[]
language sql immutable as $$
  select coalesce(array_agg(why order by n), '{}') from (values
    (1, '\y92\s?%', 'unverified accuracy figure (92%)'),
    (2, '500\+?\s*(daily\s*)?patients', 'unverified patient count'),
    (3, '99\.9\s?%', 'unverified uptime figure'),
    (4, '\y35\s?%', 'unverified improvement figure'),
    (5, 'production[- ]ready', '"production-ready" without evidence'),
    (6, 'testimonial', 'testimonials without a real source'),
    (7, '\ycertified\y', 'certification without evidence')
  ) as rules (n, re, why)
  where coalesce(doc::text, '') ~* re;
$$;

-- Same slugs as before: profile and about have none; others come from slug, title, degree, name or label.
create function slug_for(p_collection text, doc jsonb) returns text
language sql immutable as $$
  select case when p_collection in ('profile', 'about') then ''
    else coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(
      doc->>'slug', doc->>'title', doc->>'degree', doc->>'name', doc->>'label', '')), '[^a-z0-9]+', '-', 'g')), ''), 'item')
  end;
$$;

-- A slug that is free in the collection, adding -2, -3… when needed.
create function free_slug(p_collection text, base text, p_except uuid) returns text
language plpgsql stable as $$
declare candidate text := base; n int := 1;
begin
  while exists (select 1 from content c where c.collection = p_collection and c.slug = candidate and c.id is distinct from p_except) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  return candidate;
end $$;

create function save_draft(p_id uuid, p_draft jsonb) returns void
language plpgsql as $$
begin
  if p_draft is null or jsonb_typeof(p_draft) <> 'object' then raise exception 'Draft must be an object'; end if;
  if length(p_draft::text) > 200000 then raise exception 'Draft is too large'; end if;
  update content set draft = p_draft, updated_at = now() where id = p_id;
  if not found then raise exception 'Not found'; end if;
end $$;

-- Publish the draft (or republish what's live). Refused while it breaks the accuracy rules.
create function publish(p_id uuid) returns jsonb
language plpgsql as $$
declare r content; nxt jsonb; problems text[];
begin
  select * into r from content where id = p_id for update;
  if not found then raise exception 'Not found'; end if;
  nxt := coalesce(r.draft, r.data);
  if nxt is null then raise exception 'Nothing to publish'; end if;
  problems := content_problems(nxt);
  if cardinality(problems) > 0 then return jsonb_build_object('ok', false, 'problems', to_jsonb(problems)); end if;
  if r.data is not null then
    insert into history (content_id, collection, slug, data) values (r.id, r.collection, r.slug, r.data);
  end if;
  update content
     set data = nxt, draft = null, updated_at = now(), published_at = now(),
         slug = free_slug(r.collection, slug_for(r.collection, nxt), r.id)
   where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create function discard_draft(p_id uuid) returns void
language plpgsql as $$
begin
  update content set draft = null, updated_at = now() where id = p_id;
end $$;

-- Take an item off the site without deleting it; what was live becomes its draft.
create function unpublish(p_id uuid) returns void
language plpgsql as $$
declare r content;
begin
  select * into r from content where id = p_id for update;
  if not found or r.collection in ('profile', 'about') then raise exception 'This item cannot be unpublished'; end if;
  if r.data is not null then
    insert into history (content_id, collection, slug, data) values (r.id, r.collection, r.slug, r.data);
  end if;
  update content set draft = coalesce(r.draft, r.data), data = null, updated_at = now() where id = p_id;
end $$;

-- New item, saved as a draft at the end of its collection. Returns its id.
create function create_item(p_collection text, p_draft jsonb) returns uuid
language plpgsql as $$
declare new_id uuid;
begin
  if p_collection not in ('projects', 'experience', 'education', 'services', 'skills') then raise exception 'Unknown collection'; end if;
  if p_draft is null or jsonb_typeof(p_draft) <> 'object' then raise exception 'Draft must be an object'; end if;
  perform pg_advisory_xact_lock(hashtext('content:' || p_collection));
  insert into content (collection, slug, position, data, draft, published_at)
  values (p_collection, free_slug(p_collection, slug_for(p_collection, p_draft), null),
          coalesce((select max(position) + 1 from content where collection = p_collection), 0),
          null, p_draft, null)
  returning id into new_id;
  return new_id;
end $$;

-- Delete for good. What was live is kept in history.
create function remove_item(p_id uuid) returns void
language plpgsql as $$
declare r content;
begin
  select * into r from content where id = p_id for update;
  if not found or r.collection in ('profile', 'about') then raise exception 'This item cannot be deleted'; end if;
  if r.data is not null then
    insert into history (content_id, collection, slug, data) values (r.id, r.collection, r.slug, r.data);
  end if;
  delete from content where id = p_id;
end $$;

-- Swap an item with its neighbour (dir < 0 up, > 0 down) and renumber the collection 0..n-1.
create function move_item(p_id uuid, p_dir integer) returns void
language plpgsql as $$
declare coll text; ids uuid[]; i int; j int; tmp uuid;
begin
  select collection into coll from content where id = p_id;
  if not found then raise exception 'Not found'; end if;
  perform pg_advisory_xact_lock(hashtext('content:' || coll));
  select array_agg(id order by position, id) into ids from content where collection = coll;
  i := array_position(ids, p_id);
  j := i + case when p_dir < 0 then -1 else 1 end;
  if j < 1 or j > cardinality(ids) then return; end if;
  tmp := ids[i]; ids[i] := ids[j]; ids[j] := tmp;
  update content c set position = k.ord - 1
    from unnest(ids) with ordinality as k(cid, ord)
   where c.id = k.cid and c.position is distinct from k.ord - 1;
end $$;

-- Put an old version back into the draft, ready to review and publish.
create function restore_version(p_history_id uuid) returns void
language plpgsql as $$
declare h history;
begin
  select * into h from history where id = p_history_id;
  if not found or h.content_id is null then raise exception 'Version not found'; end if;
  update content set draft = h.data, updated_at = now() where id = h.content_id;
end $$;

-- Contact-form rate limit. Returns true when this request is over the limit.
create function rate_hit(p_key text, p_window_seconds integer default 600, p_limit integer default 5) returns boolean
language plpgsql as $$
declare recent int;
begin
  perform pg_advisory_xact_lock(hashtext('rate:' || p_key));
  delete from rate_hits where key = p_key and at <= now() - make_interval(secs => p_window_seconds);
  select count(*) into recent from rate_hits where key = p_key;
  insert into rate_hits (key) values (p_key);
  -- Keep the table small: forget other keys' old hits too.
  delete from rate_hits where at < now() - interval '1 day';
  return recent + 1 > p_limit;
end $$;

-- Store a visitor's browser error, keeping the newest 500.
create function record_client_error(p_message text, p_where text, p_stack text) returns void
language plpgsql as $$
begin
  insert into client_errors (message, "where", stack)
  values (left(coalesce(p_message, ''), 500), left(coalesce(p_where, ''), 300), left(coalesce(p_stack, ''), 2000));
  delete from client_errors where id in (select id from client_errors order by at desc offset 500);
end $$;
