CREATE TABLE post_revisions (
  id INTEGER PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts (id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('web', 'ai', 'unknown')),
  created_at TEXT NOT NULL,
  path TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  venue TEXT,
  tags TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  is_public INTEGER NOT NULL CHECK (is_public IN (0, 1))
);

CREATE INDEX post_revisions_by_post ON post_revisions (post_id, id);

INSERT INTO post_revisions (post_id, source, created_at, path, title, description, venue, tags, body_markdown, is_public)
SELECT id, 'unknown', COALESCE(updated_at, created_at), path, title, description, venue, tags, body_markdown, is_public
FROM posts
ORDER BY COALESCE(updated_at, created_at), id;
