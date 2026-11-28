import type { PostEditSource } from '../post-revision-types';

const RECORD_REVISION_UNLESS_UNCHANGED = `
  INSERT INTO post_revisions (post_id, source, created_at, path, title, description, venue, tags, body_markdown, is_public)
  SELECT post.id, ?2, ?3, post.path, post.title, post.description, post.venue, post.tags, post.body_markdown, post.is_public
  FROM posts AS post
  WHERE post.id = ?1
    AND NOT EXISTS (
      SELECT 1 FROM post_revisions AS latest
      WHERE latest.id = (SELECT MAX(id) FROM post_revisions WHERE post_id = post.id)
        AND latest.path = post.path
        AND latest.title = post.title
        AND latest.description IS post.description
        AND latest.venue IS post.venue
        AND latest.tags = post.tags
        AND latest.body_markdown = post.body_markdown
        AND latest.is_public = post.is_public
    )`;

export function recordPostRevision(
  database: D1Database,
  postId: string,
  source: PostEditSource,
  recordedAt: string,
): D1PreparedStatement {
  return database.prepare(RECORD_REVISION_UNLESS_UNCHANGED).bind(postId, source, recordedAt);
}
