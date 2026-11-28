import type { PostRevision, PostRevisionSource, PostRevisionSummary } from '../post-revision-types';

export interface PostRevisionSummaryRow {
  id: number;
  post_id: string;
  source: PostRevisionSource;
  created_at: string;
  title: string;
}

export interface PostRevisionRow extends PostRevisionSummaryRow {
  path: string;
  description: string | null;
  venue: string | null;
  tags: string;
  body_markdown: string;
  is_public: number;
}

export const POST_REVISION_SUMMARY_COLUMNS = 'id, post_id, source, created_at, title';

export const POST_REVISION_COLUMNS = `${POST_REVISION_SUMMARY_COLUMNS}, path, description, venue, tags, body_markdown, is_public`;

function parseTags(storedJson: string): string[] {
  const parsed: unknown = JSON.parse(storedJson);
  return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === 'string') : [];
}

export function toPostRevisionSummary(row: PostRevisionSummaryRow): PostRevisionSummary {
  return { id: row.id, postId: row.post_id, source: row.source, createdAt: row.created_at, title: row.title };
}

export function toPostRevision(row: PostRevisionRow): PostRevision {
  return {
    ...toPostRevisionSummary(row),
    path: row.path,
    description: row.description,
    venue: row.venue,
    tags: parseTags(row.tags),
    bodyMarkdown: row.body_markdown,
    isPublic: row.is_public === 1,
  };
}
