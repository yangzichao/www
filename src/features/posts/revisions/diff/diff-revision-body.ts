import { diffLines, type ChangeObject } from 'diff';

export type DiffLineKind = 'added' | 'removed' | 'unchanged';

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
}

export type DiffBlock = { kind: 'lines'; lines: DiffLine[] } | { kind: 'skipped'; lineCount: number };

export interface RevisionBodyDiff {
  blocks: DiffBlock[];
  addedLineCount: number;
  removedLineCount: number;
}

const CONTEXT_LINE_COUNT = 3;

function changeKind(change: ChangeObject<string>): DiffLineKind {
  if (change.added) return 'added';
  if (change.removed) return 'removed';
  return 'unchanged';
}

function splitChangeIntoLines(change: ChangeObject<string>): DiffLine[] {
  const kind = changeKind(change);
  return change.value
    .replace(/\n$/, '')
    .split('\n')
    .map((text) => ({ kind, text }));
}

function linesNearAChange(lines: DiffLine[]): boolean[] {
  const isShown = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind === 'unchanged') return;
    const firstShown = Math.max(0, index - CONTEXT_LINE_COUNT);
    const lastShown = Math.min(lines.length - 1, index + CONTEXT_LINE_COUNT);
    for (let shownIndex = firstShown; shownIndex <= lastShown; shownIndex++) isShown[shownIndex] = true;
  });
  return isShown;
}

function appendLine(blocks: DiffBlock[], line: DiffLine, isShown: boolean): void {
  const lastBlock = blocks.at(-1);
  if (isShown && lastBlock?.kind === 'lines') lastBlock.lines.push(line);
  else if (isShown) blocks.push({ kind: 'lines', lines: [line] });
  else if (lastBlock?.kind === 'skipped') lastBlock.lineCount++;
  else blocks.push({ kind: 'skipped', lineCount: 1 });
}

function countLines(lines: DiffLine[], kind: DiffLineKind): number {
  return lines.filter((line) => line.kind === kind).length;
}

export function diffRevisionBody(before: string, after: string): RevisionBodyDiff {
  const lines = diffLines(before, after).flatMap(splitChangeIntoLines);
  const isShown = linesNearAChange(lines);
  const blocks: DiffBlock[] = [];
  lines.forEach((line, index) => {
    appendLine(blocks, line, isShown[index] ?? false);
  });
  return { blocks, addedLineCount: countLines(lines, 'added'), removedLineCount: countLines(lines, 'removed') };
}
