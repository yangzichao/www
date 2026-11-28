import type { APIContext } from 'astro';
import { env } from 'cloudflare:workers';
import { jsonError } from '../../http/json-responses';
import type { PostEditSource } from '../../posts/revisions/post-revision-types';
import { rejectUnlessAdmin } from '../require-admin';
import { rejectUnlessSameOriginAdmin } from '../require-same-origin-admin';
import { matchesAgentToken } from './matches-agent-token';

export type PostEditorAccess = { kind: 'granted'; source: PostEditSource } | { kind: 'rejected'; response: Response };

export type PostEditorRequestKind = 'read' | 'write';

type PostEditorContext = Pick<APIContext, 'request' | 'url' | 'cookies'>;

async function authorizeAgent(authorization: string): Promise<PostEditorAccess> {
  if (await matchesAgentToken(authorization, env.POSTS_AGENT_TOKEN)) return { kind: 'granted', source: 'ai' };
  return { kind: 'rejected', response: jsonError(401, 'Agent token rejected.') };
}

async function authorizeAdminSession(
  context: PostEditorContext,
  requestKind: PostEditorRequestKind,
): Promise<PostEditorAccess> {
  const rejection =
    requestKind === 'write' ? await rejectUnlessSameOriginAdmin(context) : await rejectUnlessAdmin(context.cookies);
  return rejection ? { kind: 'rejected', response: rejection } : { kind: 'granted', source: 'web' };
}

export async function authorizePostEditor(
  context: PostEditorContext,
  requestKind: PostEditorRequestKind,
): Promise<PostEditorAccess> {
  const authorization = context.request.headers.get('authorization');
  if (authorization !== null) return authorizeAgent(authorization);
  return authorizeAdminSession(context, requestKind);
}
