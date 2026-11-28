-- Local development database for mehtabakbar.com.
-- Loaded automatically by `docker compose up` the first time the volume is created.
-- Mirrors frontend/src/content/*.json so the future admin can be built against it.

CREATE TABLE content (
  collection  text        NOT NULL,              -- profile, about, projects, experience, education, services, skills
  slug        text        NOT NULL DEFAULT '',   -- '' for single documents (profile, about)
  position    integer     NOT NULL DEFAULT 0,    -- display order inside a collection
  status      text        NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  data        jsonb       NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, slug)
);

-- Every change is kept, so the admin can offer "undo".
CREATE TABLE content_history (
  id          bigserial   PRIMARY KEY,
  collection  text        NOT NULL,
  slug        text        NOT NULL,
  data        jsonb       NOT NULL,
  status      text        NOT NULL,
  changed_at  timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION keep_history() RETURNS trigger AS $$
BEGIN
  INSERT INTO content_history (collection, slug, data, status) VALUES (OLD.collection, OLD.slug, OLD.data, OLD.status);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER content_keep_history BEFORE UPDATE ON content
  FOR EACH ROW WHEN (OLD.data IS DISTINCT FROM NEW.data OR OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION keep_history();

-- Contact-form inbox.
CREATE TABLE messages (
  id          bigserial   PRIMARY KEY,
  name        text        NOT NULL,
  email       text        NOT NULL,
  subject     text        NOT NULL DEFAULT 'Portfolio enquiry',
  message     text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  read_at     timestamptz,
  archived    boolean     NOT NULL DEFAULT false
);
CREATE INDEX messages_inbox ON messages (archived, created_at DESC);

-- Uploaded images (screenshots, portrait). Files live in storage; this is the index.
CREATE TABLE media (
  id          bigserial   PRIMARY KEY,
  url         text        NOT NULL,
  alt         text        NOT NULL,
  width       integer,
  height      integer,
  created_at  timestamptz NOT NULL DEFAULT now()
);
