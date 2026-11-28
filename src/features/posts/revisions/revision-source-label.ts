import type { PostRevisionSource } from './post-revision-types';

const SOURCE_LABELS: Readonly<Record<PostRevisionSource, string>> = {
  web: 'Web',
  ai: 'AI',
  unknown: 'Before history',
};

export function revisionSourceLabel(source: PostRevisionSource): string {
  return SOURCE_LABELS[source];
}

const EDITED_BY_SUFFIXES: Readonly<Record<PostRevisionSource, string>> = {
  web: ' on web',
  ai: ' by AI',
  unknown: '',
};

export function editedBySuffix(source: PostRevisionSource | undefined): string {
  return source ? EDITED_BY_SUFFIXES[source] : '';
}
