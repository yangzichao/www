import { describe, expect, it } from 'vitest';
import { diffRevisionBody } from '../../../../src/features/posts/revisions/diff/diff-revision-body';

function numberedLines(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `line ${index + 1}`);
}

describe('diffRevisionBody', () => {
  it('marks added and removed lines and counts them', () => {
    const diff = diffRevisionBody('keep\nold\n', 'keep\nnew\nmore\n');

    expect(diff).toStrictEqual({
      blocks: [
        {
          kind: 'lines',
          lines: [
            { kind: 'unchanged', text: 'keep' },
            { kind: 'removed', text: 'old' },
            { kind: 'added', text: 'new' },
            { kind: 'added', text: 'more' },
          ],
        },
      ],
      addedLineCount: 2,
      removedLineCount: 1,
    });
  });

  it('keeps three lines of context and folds the rest', () => {
    const before = numberedLines(20);
    const after = before.map((line) => (line === 'line 10' ? 'line ten' : line));

    const { blocks } = diffRevisionBody(before.join('\n'), after.join('\n'));

    expect(blocks.map((block) => (block.kind === 'skipped' ? block.lineCount : block.lines.length))).toStrictEqual([
      6, 8, 7,
    ]);
    expect(blocks[0]).toStrictEqual({ kind: 'skipped', lineCount: 6 });
    expect(blocks[2]).toStrictEqual({ kind: 'skipped', lineCount: 7 });
  });

  it('reports no changes for identical bodies', () => {
    const diff = diffRevisionBody('same\ntext', 'same\ntext');

    expect(diff.addedLineCount + diff.removedLineCount).toBe(0);
    expect(diff.blocks).toStrictEqual([{ kind: 'skipped', lineCount: 2 }]);
  });
});
