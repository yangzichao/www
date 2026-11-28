import type {
  Post,
  PostListResponse,
  PostResponse,
  PostSubmission,
  PostSummary,
} from '../../src/features/posts/post-types';
import type { PostSyncConfig } from './post-sync-config';

export interface PostsAgentClient {
  listPosts(): Promise<PostSummary[]>;
  getPost(postId: string): Promise<Post>;
  createPost(submission: PostSubmission): Promise<Post>;
  updatePost(postId: string, submission: PostSubmission, baseVersion: string): Promise<Post>;
}

async function readJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? `The posts API answered ${response.status}.`);
  return payload;
}

export function createPostsAgentClient(config: PostSyncConfig, fetchFromApi: typeof fetch): PostsAgentClient {
  async function request<T>(method: string, apiPath: string, body?: object): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${config.agentToken}` };
    const init: RequestInit = { method, headers };
    if (body) {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    return readJsonOrThrow<T>(await fetchFromApi(`${config.apiOrigin}${apiPath}`, init));
  }

  const postApiPath = (postId: string) => `/api/posts/${encodeURIComponent(postId)}`;

  return {
    listPosts: async () => (await request<PostListResponse>('GET', '/api/posts')).posts,
    getPost: async (postId) => (await request<PostResponse>('GET', postApiPath(postId))).post,
    createPost: async (submission) => (await request<PostResponse>('POST', '/api/posts', submission)).post,
    updatePost: async (postId, submission, baseVersion) =>
      (await request<PostResponse>('PATCH', postApiPath(postId), { ...submission, baseVersion })).post,
  };
}
