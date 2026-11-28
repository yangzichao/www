export type PostEditSource = 'web' | 'ai';

export type PostRevisionSource = PostEditSource | 'unknown';

export interface PostRevisionSummary {
  id: number;
  postId: string;
  source: PostRevisionSource;
  createdAt: string;
  title: string;
}

export interface PostRevision extends PostRevisionSummary {
  path: string;
  description: string | null;
  venue: string | null;
  tags: string[];
  bodyMarkdown: string;
  isPublic: boolean;
}
