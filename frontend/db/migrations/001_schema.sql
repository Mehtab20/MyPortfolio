-- Portfolio content, admin and contact data (replaces the old Convex schema).
-- Sign-in and sessions belong to Neon Auth (schema neon_auth); one-time content
-- updates are numbered files in this folder, recorded in schema_migrations.
-- Only the Vercel functions in frontend/api connect to this database.

create table content (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('profile', 'about', 'projects', 'experience', 'education', 'services', 'skills')),
  slug text not null,
  position integer not null default 0,
  data jsonb,           -- what the site shows; null = not on the site
  draft jsonb,          -- unpublished edits; null = none
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (collection, slug),
  check (draft is null or jsonb_typeof(draft) = 'object'),
  check (data is null or jsonb_typeof(data) = 'object')
);
create index content_collection_position on content (collection, position);

-- Every version that was replaced or taken down, for undo. Kept when the item is deleted.
create table history (
  id uuid primary key default gen_random_uuid(),
  content_id uuid references content (id) on delete set null,
  collection text not null,
  slug text not null,
  data jsonb not null,
  at timestamptz not null default now()
);
create index history_content_at on history (content_id, at desc);

create table messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 200),
  subject text not null default 'Portfolio enquiry' check (char_length(subject) <= 200),
  message text not null check (char_length(message) between 1 and 5000),
  created_at timestamptz not null default now(),
  read boolean not null default false,
  archived boolean not null default false
);
create index messages_inbox on messages (archived, created_at desc);

-- Contact-form rate limit: one row per request, keyed by a hash of the IP (never the IP).
create table rate_hits (
  id bigint generated always as identity primary key,
  key text not null,
  at timestamptz not null default now()
);
create index rate_hits_key_at on rate_hits (key, at);

-- Errors reported by visitors' browsers through /api/report.
create table client_errors (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) <= 500),
  "where" text not null default '' check (char_length("where") <= 300),
  stack text not null default '' check (char_length(stack) <= 2000),
  at timestamptz not null default now()
);
create index client_errors_at on client_errors (at desc);

-- Who may use /admin: Neon Auth user ids (neon_auth.user.id), added by hand.
-- No foreign key, so this works before Neon Auth is switched on.
create table admins (
  user_id text primary key,
  email text,
  added_at timestamptz not null default now()
);
