import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { NOTHING } from '../../contract/things.ts';
import { check } from '../../cook/command/check.ts';
import { cook } from '../../cook/command/cook.ts';
import { notMadeYet } from '../../cook/command/summary.ts';
import { NAMES_OF_LOOKS } from '../../kit/looks/names.ts';
import { NAMES_OF_PARTS } from '../../kit/looks/parts.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/* The two commands, as somebody meets them who has never seen the engine. */

const ROOT = resolve(import.meta.dirname, '../..');
const SMALL = join(import.meta.dirname, 'small');
/** Names as a message tells them one after the other. */
function told(names: readonly string[]): string {
  const quoted = names.map((name) => `"${name}"`);
  return `${quoted.slice(0, -1).join(', ')} and ${quoted.at(-1)}.`;
}
const ALL_LOOKS = `The kit has these: ${told(NAMES_OF_LOOKS)}`;
const ALL_PARTS = `The kit draws these: ${told(NAMES_OF_PARTS)}`;

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-cook-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

/** What a command answers, and all that it says. */
async function said(run: (say: (line: string) => void) => boolean | Promise<boolean>) {
  const lines: string[] = [];
  const isFine = await run((line) => lines.push(line));
  return { isFine, text: lines.join('\n') };
}

const checkOnly = (given: readonly string[]) => said((say) => check(given, say));
const cookOnly = (given: readonly string[]) => said((say) => cook(given, folder, say));

/** A folder with the recipes of the small world, changed by a hand. */
function recipes(name: string, change: (text: string) => string): string {
  const own = join(folder, name);
  mkdirSync(own, { recursive: true });
  writeFileSync(join(own, 'world.yaml'), change(readFileSync(join(SMALL, 'world.yaml'), 'utf8')));
  return own;
}

test('check says what sound recipes describe, and what cannot be shown yet', async () => {
  const { isFine, text } = await said((say) => check([SMALL], say));
  expect(isFine).toBe(true);
  expect(text).toContain(
    'They describe release "small": 3 things, 1 happening, 2 parts, 0 descents, 0 journeys and 1 source.',
  );
  expect(text).toContain(
    '4 stretches of dates and widths are "not made yet". Something is there, and no recipe gives a picture of it:',
  );
  // Space is there for a hundred years before the globe is, and no recipe says what is in it.
  expect(text).toContain(
    '  "block:small/space" from 1000-07-02 12:00:00 until 1100-07-02 12:00:00, where the view is 1e-10 m wide or more',
  );
  expect(text).toContain('No page can hold these yet: the sources, and how sure each fact is.');
});

test('cook names the first of what is not made yet, and check names all of it', () => {
  const world = tinyWorld('one');
  const [first, ...all] = notMadeYet(world);
  expect(first).toMatch(/^14 stretches of dates and widths are "not made yet"\./);
  expect(all).toHaveLength(14);
  expect(notMadeYet(world, 9)).toEqual([
    first,
    ...all.slice(0, 9),
    '  and 5 more, which the command "check" lists',
  ]);
  expect(notMadeYet(world, 14)).toEqual([first, ...all]);
  // An empty space owes nothing.
  const [root] = world.things.filter(({ parent }) => parent === undefined);
  const things = root ? [{ ...root, material: NOTHING }] : [];
  expect(notMadeYet({ ...world, things, parts: [] })).toEqual(['Nothing in it is "not made yet".']);
});

test.each([
  ['no folder at all', () => [], 'Name the one folder that holds the recipes of a world, as in'],
  ['two folders', () => [SMALL, SMALL], 'Name the one folder that holds the recipes of a world, as in'],
  [
    'a folder that is not there',
    () => ['no/such/folder'],
    'There is no folder "no/such/folder". Give the way to it from',
  ],
  [
    'a folder without recipes',
    () => [mkdtempSync(join(folder, 'empty-'))],
    'holds no recipes. They lie in files that end in ".yaml" or ".json".',
  ],
] as const)('both commands refuse %s, and say what to do', async (_, given, words) => {
  for (const run of [checkOnly, cookOnly]) {
    const { isFine, text } = await run(given());
    expect(isFine).toBe(false);
    expect(text).toContain(words);
  }
});

test('both commands refuse recipes with faults, and say where each lies', async () => {
  const own = recipes('wrong', (text) => {
    return text.replace('rank: 40', 'rank: 400').replace('radius: 1e6', 'radius: 0');
  });
  for (const run of [checkOnly, cookOnly]) {
    const { isFine, text } = await run([own]);
    expect(isFine).toBe(false);
    expect(text.split('\n')).toEqual([
      '2 things are wrong in the recipes. Nothing can be cooked until they are mended.',
      '',
      `${own}/world.yaml:39`,
      '  "radius" is 0. Give metres, more than 0.',
      '',
      `${own}/world.yaml:65`,
      '  "rank" is 400. Give a whole number from 1 to 100, where 100 matters most.',
    ]);
  }
});

test('check refuses a look or a part that the kit does not have, and cook says it and goes on', async () => {
  const own = recipes('looks', (text) => {
    return `${text.replace('look: sea', 'look: silver sea').replace('look: land', 'look: lnad')}
---
part: ground
of: block:small/tower
across: 100
detail: 1
parts: [{ name: lether, material: rock }]
evidence: [{ source: block:small/made-up, sure: made up }]
`;
  });
  const strange = [
    `${own}/world.yaml:39`,
    `  There is no look "silver sea", so this would show as plain grey ground. Did you mean "sea", "shallow sea", "green sea" or "sea under smoke"? ${ALL_LOOKS}`,
    '',
    `${own}/world.yaml:49`,
    `  There is no look "lnad", so this would show as plain grey ground. Did you mean "land"? ${ALL_LOOKS}`,
    '',
    `${own}/world.yaml:100`,
    `  There is no part "lether", so nobody would ever come to it. Did you mean "leather"? ${ALL_PARTS}`,
  ];
  const checked = await checkOnly([own]);
  expect(checked.isFine).toBe(false);
  expect(checked.text.split('\n')).toEqual([
    '3 things are wrong in the recipes. Nothing can be cooked until they are mended.',
    '',
    ...strange,
  ]);
  // The kit and the recipes are written side by side, and a world with some grey ground is better than none.
  const cooked = await cookOnly([own]);
  expect(cooked.isFine).toBe(true);
  const lines = cooked.text.split('\n');
  const at = lines.indexOf('3 things in them are not right yet. They are cooked all the same.');
  expect(lines.slice(at + 2, at + 2 + strange.length)).toEqual(strange);
});

test.each(WORLDS)('tiny world %s names no look that the kit does not have', async (name) => {
  const { text } = await checkOnly([join(ROOT, 'tests/worlds', name)]);
  expect(text).toMatch(/^The recipes in .* are sound\./);
});

test('a command tells the first hundred of many faults, and how many more there are', async () => {
  const own = recipes('wrong all over', (text) => {
    return `${text}\n---\n${Array.from({ length: 1200 }, (_, at) => `thing: block:small/ball-${at}`).join('\n---\n')}\n`;
  });
  const { isFine, text } = await checkOnly([own]);
  expect(isFine).toBe(false);
  // Each of these balls lacks its names, its life, its rank and its evidence.
  expect(text).toMatch(/^4,800 things are wrong in the recipes\./);
  expect(text.match(/world\.yaml:\d+$/gm)).toHaveLength(100);
  expect(text).toMatch(
    /\n\nAnd 4,700 more\. Mend these first, because one slip of a program is often behind them all\.$/,
  );
});

test('cook leaves the pages of a release, and the next one says what a change has reached', async () => {
  const cooked = join(folder, 'cooked');
  const first = await said((say) => cook([recipes('world', (text) => text)], cooked, say));
  expect(first.isFine).toBe(true);
  expect(first.text).toContain(
    'On every date and at every width there is a true picture, a labelled diagram, a plain "nothing here", or a plain "not made yet".',
  );
  const shelf = join(cooked, 'small', 'pages');
  const pages = readdirSync(shelf).sort();
  expect(pages.every((name) => /^[\da-f]{32}$/.test(name))).toBe(true);
  expect(first.text).toMatch(new RegExp(`All of them +${pages.length} `));

  // A cook that was broken off in the middle of a page has left a piece of it.
  writeFileSync(join(shelf, `${pages[0]}.unfinished`), 'a piece of a page');
  const again = await said((say) => cook([recipes('world', (text) => text)], cooked, say));
  expect(again.text).toContain('No recipe has changed since the last cook.');
  expect(readdirSync(shelf).sort()).toEqual(pages);

  const changed = recipes('world', (text) => text.replace('name: The tower', 'name: The keep'));
  const after = await said((say) => cook([changed], cooked, say));
  expect(after.isFine).toBe(true);
  expect(after.text).toContain(
    'Since the last cook, 1 piece of the recipes changed:\n  thing block:small/tower: names',
  );
  expect(after.text).toMatch(/That can reach \d pages of \d+ pages, and [12] have a new name\./);
  expect(readdirSync(shelf)).toHaveLength(pages.length);
});

test('cook does not pass pages that are too heavy for the line, and says what to do', async () => {
  // Two layers on one map, each with an outline like a burr.
  const random = randomWholes(7n);
  const burr = () => {
    const corners = Array.from({ length: 4000 }, (_, at) => {
      const [far, angle] = [random(200, 1501) / 100, (at / 2000) * Math.PI];
      return [12 + far * Math.cos(angle), 12 + far * Math.sin(angle)];
    });
    return `change: jumps, keys: [{ shapes: [{ outline: ${JSON.stringify(corners)} }] }]`;
  };
  const own = recipes('burr', (text) => {
    const layers = ['land', 'ice'].map((name) => `{ name: ${name}, look: ${name}, ${burr()} }`);
    const plain = text.replace('detail: 200', 'detail: 400');
    return plain.replace(/layers:\n.*?\nevidence/s, `layers: [${layers.join(', ')}]\nevidence`);
  });
  const { isFine, text } = await cookOnly([own]);
  expect(isFine).toBe(false);
  expect(text).toContain(
    'These pages are not fit to be shown. Where a tile is too heavy, simpler recipes mend that.',
  );
  expect(text).toMatch(
    /A picture of the map "ground" of "block:small\/globe" can need 1\.\d MB over the line for one level/,
  );
  expect(text).toMatch(
    /It is tile \d+, \d+ of face \d at level \d,\n {2}on .+\. Its heaviest layer is "(land|ice)", with 3\d\.\d KB\./,
  );
  expect(text).toContain('Give the map fewer layers, or simpler outlines there.');
});

test('the scripts hand their answer to the shell', () => {
  const run = (script: string, ...given: string[]) => {
    return spawnSync(process.execPath, [join(ROOT, 'cook', script), ...given], {
      cwd: ROOT,
      encoding: 'utf8',
    });
  };
  const fine = run('check.ts', 'tests/cook/small');
  expect([fine.status, fine.stderr]).toEqual([0, '']);
  expect(fine.stdout).toContain('The recipes in tests/cook/small are sound.');
  expect(run('check.ts', 'nowhere').status).toBe(1);
  expect(run('cook.ts', 'nowhere').status).toBe(1);
  // Nothing that a cook leaves is ever put into the repository.
  expect(execFileSync('git', ['check-ignore', 'cooked/small'], { cwd: ROOT, encoding: 'utf8' })).toBe(
    'cooked/small\n',
  );
});
