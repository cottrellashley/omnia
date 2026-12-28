import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { check } from '../../cook/command/check.ts';
import { cook } from '../../cook/command/cook.ts';
import { cookWorlds } from '../../tools/build/worlds.ts';

/* The worlds that the site offers: those of the block, and whatever else the build is given. */

const ROOT = resolve(import.meta.dirname, '../..');
const BLOCK = join(ROOT, 'content');
/** Our own universe takes far longer to cook than a tiny world. */
const PATIENCE = 600_000;

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-offered-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

test('every world of the block can be cooked, and its folder bears its name', {
  timeout: PATIENCE,
}, async () => {
  const cooked = join(folder, 'block');
  for (const name of existsSync(BLOCK) ? readdirSync(BLOCK) : []) {
    const said: string[] = [];
    const isFine = await cook([join(BLOCK, name)], cooked, (line) => said.push(line));
    expect(isFine, said.join('\n')).toBe(true);
    expect(readdirSync(cooked)).toContain(name);
  }
});

test('no world of the block names a look that the kit does not have, or is wrong in any other way', () => {
  for (const name of readdirSync(BLOCK)) {
    const said: string[] = [];
    expect(
      check([join(BLOCK, name)], (line) => said.push(line)),
      said.join('\n'),
    ).toBe(true);
  }
});

test('a world that is not there yet or cannot be cooked does not keep the others from the site', async () => {
  const small = join(import.meta.dirname, 'small');
  for (const name of ['small', 'other']) cpSync(small, join(folder, name), { recursive: true });
  mkdirSync(join(folder, 'wrong'));
  writeFileSync(join(folder, 'wrong', 'world.yaml'), 'release: wrong\n');

  const [site, said] = [join(folder, 'site'), [] as string[]];
  const offered = await cookWorlds(folder, site, ['missing', 'wrong', 'other', 'small'], (words) => {
    said.push(words);
  });
  // The first that is there would have opened, and the page has to say so.
  expect(offered).toEqual({ first: 'wrong', there: ['small'] });
  expect(existsSync(join(site, 'small', 'record.json'))).toBe(false);
  expect(readdirSync(join(site, 'small', 'pages')).length).toBeGreaterThan(5);
  expect(said).toHaveLength(3);
  expect(said[0]).toContain('The world in missing is not on the site.\n\nThere is no folder "');
  expect(said[1]).toContain('The world in wrong is not on the site.\n\n');
  expect(said[1]).toContain('Nothing can be cooked until it is mended.');
  expect(said[2]).toContain('Its folder is called "other", and its release has another name.');

  await expect(cookWorlds(folder, site, ['missing', 'wrong'], () => {})).rejects.toThrow(
    'There is no world to put on the site.',
  );
});
