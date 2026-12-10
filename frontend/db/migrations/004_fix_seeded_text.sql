-- 003_seed.sql went out with two mistakes from the Convex → Neon rewrite:
-- the MehZu AI and Gohar HMS diagrams had their "Convex" column renamed to
-- "Neon Postgres" (those projects do use Convex), and "This portfolio" still
-- said "real-time CMS" and "two small serverless functions".
-- Fixes each value only while it still holds the wrong text, so an edit made
-- in the admin in the meantime is left alone. The old version goes to history.
do $$
declare f record; r content;
begin
  for f in select * from (values
    ('mehzu-ai', '{diagram,columns,1,label}', '"Neon Postgres"', '"Convex"'),
    ('gohar-hms', '{diagram,columns,3,label}', '"Neon Postgres"', '"Convex"'),
    ('portfolio', '{kind}', '"Personal site with a real-time CMS and quality gates"', '"Personal site with an editable CMS and quality gates"'),
    ('portfolio', '{diagram,columns,3,nodes,0,d}',
      '"Static pages and two small serverless functions (contact form and error reports) behind a strict Content Security Policy."',
      '"Static pages plus small serverless functions (public content, admin, sign-in, contact form and error reports) behind a strict Content Security Policy."')
  ) as v (slug, path, wrong, fixed) loop
    select * into r from content where collection = 'projects' and slug = f.slug for update;
    if found and r.data #> f.path::text[] = f.wrong::jsonb then
      insert into history (content_id, collection, slug, data) values (r.id, r.collection, r.slug, r.data);
      update content set data = jsonb_set(data, f.path::text[], f.fixed::jsonb), updated_at = now() where id = r.id;
    end if;
  end loop;
end $$;
