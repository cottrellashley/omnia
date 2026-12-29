import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { beforeAll, describe, expect, test } from 'vitest';
import { isMade, madeFrom } from '../../contract/made.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { openRelease } from '../../tools/prove/release.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { ownFolder } from '../sheets.ts';
import { filesOf, worldIn } from '../worlds/worlds.ts';

/*
 * The land that people work, from a map of how much of it was farmed on two dates down to the fields on the pages of the
 * ground.
 */

const PATIENCE = 120_000;
const WINDOW = { across: 640, down: 480, quality: { across: 640, down: 480, pictures: 60 }, beat: 0 };
const [HOME, WOODS] = ['block:one/home', [-12, 30]] as const;

const hashOf = (file: Uint8Array | string) => createHash('sha256').update(file).digest('hex').slice(0, 32);

/** Maps of two cells across the globe, one below the other. Each has one number all over. */
function write(folder: string, name: string, ...maps: readonly number[]): string {
  const png = new PNG({ width: 2, height: maps.length });
  for (const [map, number] of maps.entries()) {
    for (const pixel of [2 * map, 2 * map + 1]) png.data.set([number, number, number, 255], 4 * pixel);
  }
  const bytes = PNG.sync.write(png, { colorType: 0 });
  writeFileSync(join(folder, `${name}.png`), bytes);
  return `png: ${name}.png, png hash: "${hashOf(bytes)}"`;
}

/** One town, far from the woods. */
const TOWNS = `name,longitude,latitude,first year,last year,from,reach in metres in that year and in each of the years that follow
Farthing,120,-30,,,1500,400 800
`;

/** The small world with rules for its ground, where 6 of 10 parts of all land were farmed in 1700, and none in 1500. */
function worldWithLand(): World {
  const typical = readFileSync(new URL('../worlds/made/typical.yaml', import.meta.url), 'utf8')
    .replace(
      '\nkinds:\n',
      `
kinds:
  - { name: field, on: [land], only known: true, covers: [{ cover: sand }] }
  - { name: pasture, on: [land], only known: true, covers: [{ cover: grass }] }
`,
    )
    .concat(`
land:
  farmed: field
  grazed: pasture
  villages: [{ parts: [everywhere], apart: 2000, reach: { least: 60, most: 150 }, ground: stone }]
  uses:
    - name: corn
      parts: [everywhere]
      field: { least: 10000, most: 30000 }
      cuts: by its sides
      crops: [{ cover: sand, share: 1 }]
      crops by: field
      grazed: grass
      lane: { cover: stone, wide: 5 }
`);
  const folder = ownFolder();
  writeFileSync(join(folder, 'towns.csv'), TOWNS);
  const known = `
known ground: ${HOME}
start: 1000
mixes: [[{ kind: park }]]
under ice: ice sheet
ice: [{ date: 1000, share: 0 }, { date: 1100, share: 0.1 }]
before: { start: 1000, step: 10 years, ice: 0 }
kinds: { ${write(folder, 'kinds', 1, 0, 0, 0, 255, 255)} }
used: { kinds: [field, pasture], dates: [1500, 1700], ${write(folder, 'used', 0, 153, 0, 51)} }
climate: { ${write(folder, 'climate', 110, 110, 120, 120, 80, 80)} }
towns:
  { years: [1500, 1700], parts: [everywhere], table: towns.csv, table hash: "${hashOf(TOWNS)}", ${write(folder, 'parts', 1)} }
evidence: [{ source: block:one/made-up, sure: made up }]
`;
  return worldIn([
    ...filesOf('one'),
    { path: 'typical.yaml', text: typical },
    { path: `${folder}/known.yaml`, text: known },
  ]);
}

let whole: Cooked;
beforeAll(async () => {
  whole = await cooked(coarser(worldWithLand(), 4));
}, PATIENCE);

function viewIn(year: number): View {
  const { firstView } = whole.world.release;
  const { kept: _, away: __, picked: ___, ...still } = firstView;
  const date = { day: Math.floor((year - 2000) * 365.2425), nanoseconds: 0 };
  return {
    ...still,
    chosen: HOME,
    pin: { follows: 'body' },
    angles: { stars: firstView.angles.stars, ground: WOODS },
    width: 3_000,
    date,
  };
}

/** The pages that a picture of the woods shows, and how many dates each of them tells of. */
async function pagesIn(year: number): Promise<ReadonlyMap<string, number>> {
  const { known, planned } = await openRelease(whole.shelf, whole.world.release.name);
  const { stays } = await planned(viewIn(year), WINDOW);
  const names = stays.flatMap(({ pages }) => pages).map(({ page }) => page);
  const covers = names.filter((page) => isMade(page) && madeFrom(page).holds === 'covers');
  return new Map(covers.map((page) => [page, known.stays(page)?.stays.dates.length ?? 0]));
}

/** What such a page tells of the land, by its name. */
function landOn(page: string): string | undefined {
  const from = madeFrom(page);
  return from.holds === 'here' ? undefined : from.land;
}

describe('land that people work', { timeout: PATIENCE }, () => {
  test('is on one page for all the years between two dates of a map, and comes field by field', async () => {
    const [early, late] = [await pagesIn(1550), await pagesIn(1650)];
    expect(early.size).toBeGreaterThan(3);
    expect(late).toEqual(early);
    expect(Math.max(...early.values())).toBeGreaterThan(20);
    for (const page of early.keys()) expect(landOn(page)).toBeDefined();
  });

  test('has other pages from the next date of the map on, where all stays as it was', async () => {
    const [between, after] = [await pagesIn(1690), await pagesIn(1710)];
    expect([...after.keys()].filter((page) => between.has(page))).toEqual([]);
    expect(Math.max(...after.values())).toBe(1);
  });

  test('is in no name of a page from before anybody told of it', async () => {
    const before = await pagesIn(900);
    expect(before.size).toBeGreaterThan(3);
    for (const page of before.keys()) expect(landOn(page)).toBeUndefined();
  });
});
