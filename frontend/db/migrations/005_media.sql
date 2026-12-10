-- Pictures uploaded from the admin (for now: the profile photo). The admin
-- crops and shrinks them in the browser first, so each is well under 1 MB.
-- Served by api/media.js at /api/media/<id>; ids never change meaning, so
-- they're cached for a year. Old pictures are kept, so restoring an earlier
-- version of the profile still shows its photo.
create table media (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('image/webp', 'image/jpeg', 'image/png')),
  bytes bytea not null check (octet_length(bytes) between 1 and 1000000),
  width integer check (width between 1 and 4000),
  height integer check (height between 1 and 4000),
  created_at timestamptz not null default now()
);
