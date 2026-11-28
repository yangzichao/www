export interface LocalPost {
  id: string | null;
  version: string | null;
  path: string;
  title: string;
  description: string | null;
  venue: string | null;
  tags: string[];
  isPublic: boolean;
  bodyMarkdown: string;
}

const FENCE = '---';

const FRONTMATTER_KEYS = ['id', 'version', 'path', 'title', 'description', 'venue', 'tags', 'isPublic'] as const;

type FrontmatterKey = (typeof FRONTMATTER_KEYS)[number];

export function serializeLocalPost(post: LocalPost): string {
  const frontmatter = FRONTMATTER_KEYS.map((key) => `${key}: ${JSON.stringify(post[key])}`);
  return [FENCE, ...frontmatter, FENCE, '', post.bodyMarkdown].join('\n');
}

function isFrontmatterKey(key: string): key is FrontmatterKey {
  return (FRONTMATTER_KEYS as readonly string[]).includes(key);
}

function parseFrontmatterLine(line: string, lineNumber: number): [FrontmatterKey, unknown] {
  const separatorIndex = line.indexOf(':');
  const key = line.slice(0, Math.max(separatorIndex, 0)).trim();
  if (!isFrontmatterKey(key)) throw new Error(`Line ${lineNumber}: unknown frontmatter key "${key}".`);
  try {
    return [key, JSON.parse(line.slice(separatorIndex + 1))];
  } catch {
    throw new Error(`Line ${lineNumber}: the value of "${key}" must be JSON, like "text", null, true, or ["a"].`);
  }
}

function optionalText(value: unknown, key: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string or null.`);
  return value;
}

function readTags(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((tag) => typeof tag === 'string'))
    throw new Error('"tags" must be a list of strings.');
  return value;
}

function readIsPublic(value: unknown): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean') throw new Error('"isPublic" must be true or false.');
  return value;
}

function splitFrontmatter(text: string): { frontmatterLines: string[]; bodyMarkdown: string } {
  const lines = text.split('\n');
  const closingIndex = lines.indexOf(FENCE, 1);
  if (lines[0] !== FENCE || closingIndex === -1) throw new Error('The file must start with a --- frontmatter block.');
  const bodyLines = lines.slice(closingIndex + 1);
  if (bodyLines[0] === '') bodyLines.shift();
  return { frontmatterLines: lines.slice(1, closingIndex), bodyMarkdown: bodyLines.join('\n') };
}

export function parseLocalPost(text: string, pathFromLocation: string): LocalPost {
  const { frontmatterLines, bodyMarkdown } = splitFrontmatter(text);
  const fields = new Map(
    frontmatterLines
      .map((line, index) => ({ line, lineNumber: index + 2 }))
      .filter(({ line }) => line.trim().length > 0)
      .map(({ line, lineNumber }) => parseFrontmatterLine(line, lineNumber)),
  );
  const title = optionalText(fields.get('title'), 'title');
  if (!title) throw new Error('"title" is required.');
  return {
    id: optionalText(fields.get('id'), 'id'),
    version: optionalText(fields.get('version'), 'version'),
    path: optionalText(fields.get('path'), 'path') ?? pathFromLocation,
    title,
    description: optionalText(fields.get('description'), 'description'),
    venue: optionalText(fields.get('venue'), 'venue'),
    tags: readTags(fields.get('tags')),
    isPublic: readIsPublic(fields.get('isPublic')),
    bodyMarkdown,
  };
}
