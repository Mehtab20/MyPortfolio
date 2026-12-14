-- Lead pipeline for contact messages: inquiry type, optional budget and timeline,
-- a status (new → reviewing → qualified → contacted → proposal → won / lost),
-- private notes, and a history of status changes. Additive only: existing
-- messages keep working and start as "new".

alter table messages
  add column type text not null default 'general' check (type in ('employment', 'freelance', 'general')),
  add column budget text not null default '' check (char_length(budget) <= 100),
  add column timeline text not null default '' check (char_length(timeline) <= 100),
  add column status text not null default 'new' check (status in ('new', 'reviewing', 'qualified', 'contacted', 'proposal', 'won', 'lost')),
  add column notes text not null default '' check (char_length(notes) <= 5000),
  add column status_at timestamptz;

-- Messages sent with 2.4.0 carry their type at the start of the subject.
update messages set type = case
  when subject like '[Employment]%' then 'employment'
  when subject like '[Freelance project]%' then 'freelance'
  else 'general' end;

create index messages_status on messages (status, created_at desc);

-- Every status change, kept until the message is deleted.
create table message_events (
  id bigint generated always as identity primary key,
  message_id uuid not null references messages (id) on delete cascade,
  status text not null,
  at timestamptz not null default now()
);
create index message_events_message_at on message_events (message_id, at);
