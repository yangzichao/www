import { parseDevVars } from './parse-dev-vars';

export interface PostSyncConfig {
  apiOrigin: string;
  agentToken: string;
}

export const DEFAULT_API_ORIGIN = 'https://zichaoyang.com';

export function resolvePostSyncConfig(
  devVarsText: string | null,
  environment: Readonly<Record<string, string | undefined>>,
): PostSyncConfig {
  const devVars = parseDevVars(devVarsText ?? '');
  const agentToken = environment.POSTS_AGENT_TOKEN ?? devVars.get('POSTS_AGENT_TOKEN');
  if (!agentToken) throw new Error('POSTS_AGENT_TOKEN is missing. Add it to .dev.vars or the environment.');
  const apiOrigin = environment.POSTS_API_ORIGIN ?? devVars.get('POSTS_API_ORIGIN') ?? DEFAULT_API_ORIGIN;
  return { apiOrigin: apiOrigin.replace(/\/+$/, ''), agentToken };
}
