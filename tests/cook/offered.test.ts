import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { foldersSharedBy } from '../../contract/world.ts';
import { check } from '../../cook/command/check.ts';
import { cook } from '../../cook/command/cook.ts';
import { recipesIn } from '../../cook/command/recipes.ts';
import { cookWorlds, revisionOf } from '../../tools/build/worlds.ts';

/* The worlds that the site offers: those of the block, and whatever else the build is given. */

const ROOT = resolve(import.meta.dirname, '../..');
const BLOCK = join(ROOT, 'content');
/** Our own universe takes far longer to cook than a tiny world. */
const PATIENCE = 600_000;

/**
 * The worlds of the block, by the names of their folders. A folder that some world names in its release holds recipes that
 * worlds share, and is none itself.
 */
function worldsOfBlock(): string[] {
  const folders = [BLOCK, join(ROOT, 'tests/worlds')].flatMap((place) => {
    return readdirSync(place, { withFileTypes: true }).flatMap((entry) => {
      return entry.isDirectory() ? [join(place, entry.name)] : [];
    });
  });
  const named = folders.flatMap((world) => foldersSharedBy(recipesIn(world)).map(({ folder }) => folder));
  return readdirSync(BLOCK).filter((name) => !named.includes(`content/${name}`));
}

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-offered-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

test('every world of the block can be cooked, and its folder bears its name', {
  timeout: PATIENCE,
}, async () => {
  const cooked = join(folder, 'block');
  const worlds = worldsOfBlock();
  expect(worlds).not.toEqual([]);
  for (const name of worlds) {
    const said: string[] = [];
    const isFine = await cook([join(BLOCK, name)], cooked, (line) => said.push(line));
    expect(isFine, said.join('\n')).toBe(true);
    expect(readdirSync(cooked)).toContain(name);
  }
});

test('no world of the block names a look that the kit does not have, or is wrong in any other way', () => {
  for (const name of worldsOfBlock()) {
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
  const offered = await cookWorlds(folder, site, ['missing', 'small', 'wrong', 'other'], (words) => {
    said.push(words);
  });
  const pages = join(site, 'small', 'pages');
  expect(offered).toEqual({ first: 'small', there: new Map([['small', revisionOf(pages)]]) });
  expect(existsSync(join(site, 'small', 'record.json'))).toBe(false);
  expect(readdirSync(pages).length).toBeGreaterThan(5);
  // The page names whoever made what it shows, on their terms.
  const sources = JSON.parse(readFileSync(join(site, 'small', 'sources.json'), 'utf8'));
  expect(sources).not.toEqual([]);
  for (const source of sources) expect(source).toMatchObject({ credit: /./, licence: /./ });
  expect(said).toHaveLength(3);
  expect(said[0]).toContain('The world in missing is not on the site.\n\nThere is no folder "');
  expect(said[1]).toContain('The world in wrong is not on the site.\n\n');
  expect(said[1]).toContain('Nothing can be cooked until it is mended.');
  expect(said[2]).toContain('Its folder is called "other", and its release has another name.');

  await expect(cookWorlds(folder, site, ['missing', 'wrong'], () => {})).rejects.toThrow(
    'There is no world to put on the site.',
  );
});

test('a site is not built without the world that opens first, so the last whole one stays online', async () => {
  const said: string[] = [];
  const worlds = ['missing', 'wrong', 'small'];
  await expect(cookWorlds(folder, join(folder, 'dark'), worlds, (words) => said.push(words))).rejects.toThrow(
    'The world in wrong is the one that opens first, and it is not on the site.',
  );
  expect(said[1]).toContain('Nothing can be cooked until it is mended.');
});

test('a world that is cooked anew has another revision, though its directory keeps its names', async () => {
  const [recipes, site] = [join(folder, 'small'), join(folder, 'again')];
  cpSync(join(import.meta.dirname, 'small'), recipes, { recursive: true });
  const cooked = async () => {
    const { there } = await cookWorlds(folder, site, ['small'], () => {});
    return { revision: there.get('small'), names: readdirSync(join(site, 'small', 'pages')) };
  };
  const first = await cooked();
  expect(first.revision).toMatch(/^[0-9a-f]{16}$/);
  expect(await cooked()).toEqual(first);

  // The width of the first view stands in the root of the directory, and nowhere else.
  const file = join(recipes, 'world.yaml');
  writeFileSync(file, readFileSync(file, 'utf8').replace('width: 1e7', 'width: 2e7'));
  const second = await cooked();
  expect(second.names).toEqual(first.names);
  expect(second.revision).not.toBe(first.revision);
});
