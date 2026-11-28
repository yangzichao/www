import { describe, expect, it } from 'vitest';
import { parseLocalPost, serializeLocalPost, type LocalPost } from '../../../tooling/post-sync/local-post-file';
import { localPostFilePath } from '../../../tooling/post-sync/local-post-location';

const SAVED_POST: LocalPost = {
  id: 'post-1',
  version: '2026-11-23T08:00:00.000Z',
  path: 'physics/first-post',
  title: 'First "post"',
  description: null,
  venue: 'PRL',
  tags: ['physics', 'nuclear'],
  isPublic: true,
  bodyMarkdown: '## Intro\n\n---\n\nHello.\n',
};

describe('local post file', () => {
  it('writes JSON frontmatter above the markdown body', () => {
    expect(serializeLocalPost(SAVED_POST)).toBe(
      [
        '---',
        'id: "post-1"',
        'version: "2026-11-23T08:00:00.000Z"',
        'path: "physics/first-post"',
        'title: "First \\"post\\""',
        'description: null',
        'venue: "PRL"',
        'tags: ["physics","nuclear"]',
        'isPublic: true',
        '---',
        '',
        '## Intro\n\n---\n\nHello.\n',
      ].join('\n'),
    );
  });

  it('reads back exactly what it wrote', () => {
    expect(parseLocalPost(serializeLocalPost(SAVED_POST), 'other/path')).toStrictEqual(SAVED_POST);
  });

  it('fills defaults for a new post written by hand', () => {
    expect(parseLocalPost('---\ntitle: "New"\n\n---\nBody', 'drafts/new')).toStrictEqual({
      id: null,
      version: null,
      path: 'drafts/new',
      title: 'New',
      description: null,
      venue: null,
      tags: [],
      isPublic: false,
      bodyMarkdown: 'Body',
    });
  });

  it.each([
    { text: 'title: "No fence"', problem: 'The file must start with a --- frontmatter block.' },
    { text: '---\ntitle: "Unclosed"', problem: 'The file must start with a --- frontmatter block.' },
    { text: '---\nauthor: "me"\n---\n', problem: 'Line 2: unknown frontmatter key "author".' },
    { text: '---\nno colon\n---\n', problem: 'Line 2: unknown frontmatter key "".' },
    { text: '---\ntitle: bare words\n---\n', problem: 'Line 2: the value of "title" must be JSON' },
    { text: '---\ndescription: "d"\n---\n', problem: '"title" is required.' },
    { text: '---\ntitle: 7\n---\n', problem: '"title" must be a string or null.' },
    { text: '---\ntitle: "T"\ntags: "one"\n---\n', problem: '"tags" must be a list of strings.' },
    { text: '---\ntitle: "T"\ntags: [1]\n---\n', problem: '"tags" must be a list of strings.' },
    { text: '---\ntitle: "T"\nisPublic: "yes"\n---\n', problem: '"isPublic" must be true or false.' },
  ])('explains $problem', ({ text, problem }) => {
    expect(() => parseLocalPost(text, 'drafts/new')).toThrow(problem);
  });
});

describe('localPostFilePath', () => {
  it('keeps posts under .posts by their path', () => {
    expect(localPostFilePath('physics/first-post')).toBe('.posts/physics/first-post.md');
  });

  it.each(['../secrets', 'physics', 'Physics/Upper', 'physics/../../etc'])('refuses %j', (postPath) => {
    expect(() => localPostFilePath(postPath)).toThrow('is not a post path like category/slug.');
  });
});
