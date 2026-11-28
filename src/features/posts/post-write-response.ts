import { jsonError, jsonNoStore } from '../http/json-responses';
import { parsePostSubmission } from './input/parse-post-submission';
import type { Post, PostResponse, PostSubmission } from './post-types';
import { PostPathTakenError, PostVersionConflictError } from './store/post-store';

export interface PostWriteRequest {
  submission: PostSubmission;
  baseVersion: string | null;
}

function readBaseVersion(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null || !('baseVersion' in payload)) return null;
  return typeof payload.baseVersion === 'string' ? payload.baseVersion : null;
}

function describeWriteConflict(error: unknown): string | null {
  if (error instanceof PostPathTakenError || error instanceof PostVersionConflictError) return error.message;
  return null;
}

export async function respondToPostWrite(
  request: Request,
  write: (writeRequest: PostWriteRequest) => Promise<Post | null>,
  successStatus: number,
): Promise<Response> {
  const payload: unknown = await request.json().catch(() => null);
  const submission = parsePostSubmission(payload);
  if (typeof submission === 'string') return jsonError(400, submission);
  try {
    const post = await write({ submission, baseVersion: readBaseVersion(payload) });
    if (!post) return jsonError(404, 'Post not found.');
    const response: PostResponse = { post };
    return jsonNoStore(response, successStatus);
  } catch (error) {
    const conflict = describeWriteConflict(error);
    if (conflict) return jsonError(409, conflict);
    throw error;
  }
}
