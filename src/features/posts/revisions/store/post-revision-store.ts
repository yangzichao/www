import type { PostRevision, PostRevisionSource, PostRevisionSummary } from '../post-revision-types';
import {
  POST_REVISION_COLUMNS,
  POST_REVISION_SUMMARY_COLUMNS,
  toPostRevision,
  toPostRevisionSummary,
  type PostRevisionRow,
  type PostRevisionSummaryRow,
} from './post-revision-row';

export async function listPostRevisions(database: D1Database, postId: string): Promise<PostRevisionSummary[]> {
  const { results } = await database
    .prepare(`SELECT ${POST_REVISION_SUMMARY_COLUMNS} FROM post_revisions WHERE post_id = ?1 ORDER BY id DESC`)
    .bind(postId)
    .all<PostRevisionSummaryRow>();
  return results.map(toPostRevisionSummary);
}

export async function findPostRevision(
  database: D1Database,
  postId: string,
  revisionId: number,
): Promise<PostRevision | null> {
  const row = await database
    .prepare(`SELECT ${POST_REVISION_COLUMNS} FROM post_revisions WHERE post_id = ?1 AND id = ?2`)
    .bind(postId, revisionId)
    .first<PostRevisionRow>();
  return row ? toPostRevision(row) : null;
}

export async function findRevisionBefore(database: D1Database, revision: PostRevision): Promise<PostRevision | null> {
  const row = await database
    .prepare(
      `SELECT ${POST_REVISION_COLUMNS} FROM post_revisions WHERE post_id = ?1 AND id < ?2 ORDER BY id DESC LIMIT 1`,
    )
    .bind(revision.postId, revision.id)
    .first<PostRevisionRow>();
  return row ? toPostRevision(row) : null;
}

export async function listLatestRevisionSources(database: D1Database): Promise<Map<string, PostRevisionSource>> {
  const { results } = await database
    .prepare(
      'SELECT post_id, source FROM post_revisions WHERE id IN (SELECT MAX(id) FROM post_revisions GROUP BY post_id)',
    )
    .all<{ post_id: string; source: PostRevisionSource }>();
  return new Map(results.map((row) => [row.post_id, row.source]));
}
