import type { PostRevision } from '../post-revision-types';

export interface FieldChange {
  label: string;
  before: string;
  after: string;
}

type ComparedRevision = Pick<PostRevision, 'title' | 'path' | 'description' | 'venue' | 'tags' | 'isPublic'>;

const EMPTY_FIELD = '—';

const COMPARED_FIELDS: readonly { label: string; display: (revision: ComparedRevision) => string }[] = [
  { label: 'Title', display: (revision) => revision.title },
  { label: 'Path', display: (revision) => revision.path },
  { label: 'Description', display: (revision) => revision.description ?? EMPTY_FIELD },
  { label: 'Venue', display: (revision) => revision.venue ?? EMPTY_FIELD },
  { label: 'Tags', display: (revision) => (revision.tags.length > 0 ? revision.tags.join(', ') : EMPTY_FIELD) },
  { label: 'Visibility', display: (revision) => (revision.isPublic ? 'Public' : 'Private') },
];

export function describeFieldChanges(before: ComparedRevision, after: ComparedRevision): FieldChange[] {
  return COMPARED_FIELDS.map(({ label, display }) => ({
    label,
    before: display(before),
    after: display(after),
  })).filter((change) => change.before !== change.after);
}
