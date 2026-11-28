import { describe, expect, it } from 'vitest';
import { describeFieldChanges } from '../../../../src/features/posts/revisions/diff/describe-field-changes';

const BEFORE = {
  title: 'Draft',
  path: 'physics/draft',
  description: null,
  venue: 'PRL',
  tags: [],
  isPublic: false,
};

describe('describeFieldChanges', () => {
  it('lists only the fields that changed, with readable values', () => {
    const after = {
      ...BEFORE,
      title: 'Final',
      description: 'Now described.',
      tags: ['nuclear', 'decay'],
      isPublic: true,
    };

    expect(describeFieldChanges(BEFORE, after)).toStrictEqual([
      { label: 'Title', before: 'Draft', after: 'Final' },
      { label: 'Description', before: '—', after: 'Now described.' },
      { label: 'Tags', before: '—', after: 'nuclear, decay' },
      { label: 'Visibility', before: 'Private', after: 'Public' },
    ]);
  });

  it('shows a removed venue as empty', () => {
    expect(describeFieldChanges(BEFORE, { ...BEFORE, venue: null, path: 'physics/moved' })).toStrictEqual([
      { label: 'Path', before: 'physics/draft', after: 'physics/moved' },
      { label: 'Venue', before: 'PRL', after: '—' },
    ]);
  });

  it('returns nothing for identical revisions', () => {
    expect(describeFieldChanges(BEFORE, { ...BEFORE, tags: [] })).toStrictEqual([]);
  });
});
