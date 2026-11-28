import { describe, expect, it } from 'vitest';
import { parseRevisionId } from '../../../../src/features/posts/revisions/parse-revision-id';
import { editedBySuffix, revisionSourceLabel } from '../../../../src/features/posts/revisions/revision-source-label';

describe('revision labels', () => {
  it.each([
    { source: 'web', label: 'Web', suffix: ' on web' },
    { source: 'ai', label: 'AI', suffix: ' by AI' },
    { source: 'unknown', label: 'Before history', suffix: '' },
  ] as const)('names $source revisions', ({ source, label, suffix }) => {
    expect(revisionSourceLabel(source)).toBe(label);
    expect(editedBySuffix(source)).toBe(suffix);
  });

  it('adds no suffix when the source is not known', () => {
    expect(editedBySuffix(undefined)).toBe('');
  });
});

describe('parseRevisionId', () => {
  it('reads a positive whole number', () => {
    expect(parseRevisionId('42')).toBe(42);
  });

  it.each([null, '', '0', '-1', '1.5', '07', 'abc', '12345678901234567'])('rejects %j', (value) => {
    expect(parseRevisionId(value)).toBeNull();
  });
});
