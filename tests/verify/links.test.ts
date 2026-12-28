import { expect, test } from 'vitest';
import { links } from '../../tools/verify/links.ts';
import { readPage } from '../../tools/verify/markdown.ts';
import { holding } from './repositories.ts';

const OTHER = '# The first heading\n\n## Twice\n\n## Twice\n\n### `kit/` and "marks": 1.5 at once?\n';

/** What the check says of one page in docs/, among a few others. */
async function faultsOf(page: string, others: Record<string, string> = {}): Promise<readonly string[]> {
  const files = { 'AGENTS.md': '# Agents\n', 'docs/other.md': OTHER, 'docs/pictures/globe.png': '' };
  return (await links.run(holding({ ...files, ...others, 'docs/page.md': page }))).faults;
}

test.for([
  '[a page](other.md)',
  '[a heading](other.md#the-first-heading)',
  '[the second of two](other.md#twice-1)',
  '[a heading with marks](other.md#kit-and-marks-15-at-once)',
  '[a page above](../AGENTS.md)',
  '# Here\n\n[this page](#here)',
  '![a picture](pictures/globe.png)',
  '<img src="pictures/globe.png" alt="">',
  '[with its address below][other]\n\n[other]: other.md',
  '[the web](https://www.w3.org/TR/webgpu/#limits)',
  '`[an example of a link](address)`',
])('a good link: %s', async (page) => {
  expect(await faultsOf(page)).toEqual([]);
});

test.for([
  ['[a page](gone.md)', 'links to gone.md. There is no file docs/gone.md in the repository.'],
  ['![a picture](gone.png)', 'links to gone.png. There is no file docs/gone.png in the repository.'],
  ['<a href="gone.md">a page</a>', 'links to gone.md. There is no file docs/gone.md in the repository.'],
  ['[a page][gone]\n\n[gone]: gone.md', 'links to gone.md. There is no file docs/gone.md'],
  ['[a heading](other.md#gone)', 'links to other.md#gone. docs/other.md has no heading #gone.'],
  ['[this page](#gone)', 'links to #gone. docs/page.md has no heading #gone.'],
  ['[a folder](pictures/)', 'links to pictures/. That is a folder.'],
  ['[outside](../../notes.md)', 'links to ../../notes.md. That leaves the repository.'],
  ['[from the top](/docs/other.md)', 'links to /docs/other.md. That leaves the repository.'],
  ['[a disk](file:///home/owner/a.md)', 'That is neither a file in the repository nor a web address.'],
  ['[here](http://localhost:3000/)', 'That is not a public web address, so a reader cannot open it.'],
  ['[a machine](http://192.168.1.4/a)', 'That is not a public web address, so a reader cannot open it.'],
  ['[a chat](https://claude.ai/chat/1)', 'That is not a public web address, so a reader cannot open it.'],
] as const)('a broken link: %s', async ([page, fault]) => {
  const faults = await faultsOf(page);
  expect(faults).toHaveLength(1);
  expect(faults[0]).toMatch(/^docs\/page\.md:1 /);
  expect(faults[0]).toContain(fault);
});

test('a broken link is told with its own line, in a table and in a list as well', async () => {
  const page =
    '# Page\n\nOne line,\nand [a link](a.md).\n\n| A | B |\n|---|---|\n| 1 | [b](b.md) |\n\n- [c](c.md)\n';
  const lines = (await faultsOf(page)).map((fault) => fault.split(' ')[0]);
  expect(lines).toEqual(['docs/page.md:4', 'docs/page.md:8', 'docs/page.md:10']);
});

test.for([
  [
    'The detail is in Tests.md.',
    'names Tests.md, which is not in the repository, so a builder cannot open it.',
  ],
  ['| Where |\n|---|\n| `notes/plan.txt` |', 'names notes/plan.txt, which is not in the repository'],
  ['Open ~/omnia/plan first.', "names ~/omnia/plan, which is a path on somebody's own machine."],
  ['Open `C:\\omnia\\plan` first.', "names C:\\omnia\\plan, which is a path on somebody's own machine."],
] as const)('a page sends a builder outside: %s', async ([page, fault]) => {
  const faults = await faultsOf(page);
  expect(faults).toHaveLength(1);
  expect(faults[0]).toContain(fault);
});

test('a page may name a file that is here, one that a change will add, and one under the heading Sources', async () => {
  const change = { 'docs/changes/0001-first.md': '# Change 0001\n\nIt adds `tests/oracles/pin.ts`.\n' };
  const page = '# Page\n\nSee other.md and tests/oracles/pin.ts.\n\n## Sources\n\nFrom Tests.md.\n';
  expect(await faultsOf(page, change)).toEqual([]);
});

test('the pages that record sources may name them', async () => {
  const text = '# Sources\n\n## What was taken\n\nFrom Tests.md, in ~/omnia.\n';
  const others = { 'docs/sources.md': text, 'docs/review/README.md': text };
  expect(await faultsOf('# Page\n', others)).toEqual([]);
});

test('a page is read into its sections, with their passages and tables', () => {
  const { sections } = readPage(
    '# Top\n\nWords with `code`\nand a [link](a.md).\n\n1. First\n2. Second\n\n## Below\n\n| A | B |\n|---|---|\n| 1 | **two** |\n',
  );
  expect(sections.map(({ heading }) => heading)).toEqual(['', 'Top', 'Below']);
  expect(sections[1]?.passages).toEqual([
    {
      words: 'Words with code and a link.',
      source: 'Words with `code`\nand a [link](a.md).',
      line: 3,
      numbered: false,
    },
    { words: 'First', source: 'First', line: 6, numbered: true },
    { words: 'Second', source: 'Second', line: 7, numbered: true },
  ]);
  expect(sections[2]?.tables).toEqual([
    {
      line: 11,
      columns: ['A', 'B'],
      rows: [
        {
          line: 13,
          cells: [
            { words: '1', source: '1' },
            { words: 'two', source: '**two**' },
          ],
        },
      ],
    },
  ]);
});
