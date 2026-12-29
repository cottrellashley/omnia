import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { cellsIn, knownAt } from '../../contract/known-ground.ts';
import { reachIn, settledNear } from '../../contract/settled.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { holesInCover } from '../../cook/cover/proof.ts';
import { requestsTo } from '../../cook/directory/reach.ts';
import { pageOfKnown } from '../../cook/ground/known.ts';
import { childrenOn } from '../../cook/outside/children.ts';
import { ownFolder } from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { cooked, entriesAt } from './cooked.ts';
import { opened } from './loader.ts';

const GLOBE = 'block:small/globe';
const ACROSS = { kinds: 8, used: 4, climate: 2 };

/** One number for each cell of so many maps below each other. A map tells that it is the map of this place in the list. */
const mapsOf = (many: number, across: number, number: (map: number) => number) => {
  return Uint8Array.from({ length: many * cellsIn(across) }, (_, at) =>
    number(Math.floor(at / cellsIn(across))),
  );
};
const MAPS = {
  // Sand by itself, and snow from half of all the ice on. No place lies under the ice.
  kinds: mapsOf(6, ACROSS.kinds, (map) => [1, 0, 0, 2, 100, 255][map] as number),
  used: mapsOf(2, ACROSS.used, (map) => [0, 31][map] as number),
  climate: mapsOf(6, ACROSS.climate, (map) => [110, 90, 120, 100, 80, 40][map] as number),
};

interface Named {
  readonly name: string;
  readonly hash: string;
}

type Files = { readonly [File in keyof typeof MAPS]: Named };

const HEAD =
  'name,longitude,latitude,first year,last year,from,reach in metres in that year and in each of the years that follow';
/** A town that began before its first reach is told, and one that was left. */
const ROWS = ['Oldtown,10,20,1210,,1300,400 800', 'Left,-100.5,-30,,,1200,90 0'];

/** Writes the maps as pictures with one number for each pixel. */
function write(folder: string, file: keyof typeof MAPS, numbers: Uint8Array, across: number = ACROSS[file]) {
  const png = new PNG({ width: across, height: numbers.length / across });
  for (const [pixel, number] of numbers.entries()) png.data.set([number, number, number, 255], 4 * pixel);
  const bytes = new Uint8Array(PNG.sync.write(png, { colorType: 0 }));
  writeFileSync(join(folder, `${file}.png`), bytes);
  return { name: `${file}.png`, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 32) };
}

/** Writes a table of towns, and a map that puts all of the globe into its second part. */
function writeTowns(folder: string, rows: readonly string[] = ROWS, part = 2) {
  const text = [HEAD, ...rows, ''].join('\n');
  writeFileSync(join(folder, 'towns.csv'), text);
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 32);
  const png = new PNG({ width: 4, height: 2 });
  for (let pixel = 0; pixel < 8; pixel += 1) png.data.set([part, part, part, 255], 4 * pixel);
  const map = PNG.sync.write(png, { colorType: 0 });
  writeFileSync(join(folder, 'parts.png'), map);
  const pngHash = createHash('sha256').update(map).digest('hex').slice(0, 32);
  return { table: { name: 'towns.csv', hash }, parts: { name: 'parts.png', hash: pngHash } };
}

function written(folder: string): Files {
  return {
    kinds: write(folder, 'kinds', MAPS.kinds),
    used: write(folder, 'used', MAPS.used),
    climate: write(folder, 'climate', MAPS.climate),
  };
}

/** The small world, whose globe has typical ground, and known ground out of these files. */
function worldWith(
  folder: string,
  { kinds, used, climate }: Files,
  towns?: { readonly table: Named; readonly parts: Named },
  things = '',
): World {
  const small = new URL('./small/world.yaml', import.meta.url);
  const text = `
typical ground: ${GLOBE}
otherwise: land
covers: [{ name: sand, look: sand, material: rock }, { name: snow, look: ice, material: rock }]
kinds:
  - { name: sand, on: [land], covers: [{ cover: sand }] }
  - { name: snow, on: [land], covers: [{ cover: snow }] }
  - { name: field, on: [land], only known: true, covers: [{ cover: sand }] }
evidence: [{ source: block:small/made-up, sure: made up }]

---
known ground: ${GLOBE}
start: 1200
mixes: [[{ kind: sand }], [{ kind: snow }]]
under ice: snow
ice: [{ date: 1300, share: 1 }, { date: 1400, share: 0 }]
before: { start: 1400, step: 10 years, ice: 0.5 }
kinds: { png: ${kinds.name}, png hash: "${kinds.hash}" }
used: { kinds: [field], dates: [1500, 1700], png: ${used.name}, png hash: "${used.hash}" }
climate: { png: ${climate.name}, png hash: "${climate.hash}" }
${
  towns
    ? `towns:
  years: [1200, 1300, 1500]
  parts: [the west, the east]
  table: ${towns.table.name}
  table hash: "${towns.table.hash}"
  png: ${towns.parts.name}
  png hash: "${towns.parts.hash}"
`
    : ''
}evidence: [{ source: block:small/made-up, sure: made up }]
${things}`;
  return worldIn([
    { path: 'small/world.yaml', text: readFileSync(small, 'utf8') },
    { path: `${folder}/known.yaml`, text },
  ]);
}

test('a globe names the page with its known ground, and that page tells what the recipe and its maps say', async () => {
  const folder = ownFolder();
  const { block, directory, shelf } = await cooked(worldWith(folder, written(folder)));
  const [entry] = await entriesAt(directory, { holds: 'thing', of: GLOBE });
  const outside = entry?.way.at(-1);
  const page = await opened(shelf, outside?.known ?? '');
  if (!('known' in page)) throw new Error('That page holds no known ground.');
  const at = (year: number) => knownAt(page.known, { day: 365 * (year - 2000), nanoseconds: 0 }, [12, 12]);
  expect(at(1150)).toBeUndefined();
  expect(at(1290)?.kinds).toEqual([{ kind: 'snow', share: 1 }]);
  expect(at(1450)).toEqual({
    kinds: [{ kind: 'sand', share: 1 }],
    unused: [{ kind: 'sand', share: 1 }],
    climate: { coldest: 10, warmest: 20, rain: 800 },
  });
  // All of it is a field by then, and the page still tells what would lie there without anybody's hand.
  expect(at(1990)).toMatchObject({
    kinds: [{ kind: 'field', share: 1 }],
    unused: [{ kind: 'sand', share: 1 }],
  });
  expect(await holesInCover(block, directory)).toEqual([]);
  const requests = await requestsTo(directory, block, (inside) => childrenOn(shelf, inside));
  expect(requests.get(outside?.known ?? '')).toBe(1);
  expect([...requests.keys()].sort()).toEqual([...shelf.names()].sort());
});

describe('the towns of a globe', () => {
  const folder = ownFolder();
  const files = written(folder);
  const cookWith = async (rows?: readonly string[], part?: number) => {
    const [known] = worldWith(folder, files, writeTowns(folder, rows, part)).knownGrounds;
    if (!known) throw new Error('This world has no known ground.');
    return pageOfKnown(known);
  };

  test('come out of their table and stand on the page beside its maps', async () => {
    const { block, directory, shelf } = await cooked(worldWith(folder, files, writeTowns(folder)));
    const [entry] = await entriesAt(directory, { holds: 'thing', of: GLOBE });
    const page = await opened(shelf, entry?.way.at(-1)?.known ?? '');
    if (!('known' in page) || !page.known.towns) throw new Error('That page holds no towns.');
    expect(await holesInCover(block, directory)).toEqual([]);
    const near = settledNear(page.known.towns, 1000, [10, 20], 10_000);
    expect(near.map(({ part, grew }) => [part, grew.map(({ year }) => year)])).toEqual([
      ['the east', [1210, 1300, 1500]],
      ['the east', [1200, 1300]],
    ]);
    const [old, left] = near.map((town) => [1200, 1250, 1500, 1900].map((year) => reachIn(town, year)));
    expect(old?.[0]).toBe(0);
    expect((old?.[1] ?? 0) / 200).toBeCloseTo(1, 1);
    expect((old?.[2] ?? 0) / 800).toBeCloseTo(1, 1);
    expect(old?.[3]).toBe(old?.[2]);
    expect(left?.[0]).toBeGreaterThan(80);
    expect(left?.[2]).toBe(0);
    expect(page.known.maps.climate).toHaveLength(6);
  });

  test('stand in the index of names, or are the things that are no more than a name there', async () => {
    const rows = [
      ...ROWS,
      'Newtown by the Sea,-10,40,,,1500,30000',
      'Sunk,50,10,1210,1304,1300,300 0',
      'Twin,70,10,,,1300,100',
      'Twin,71,10,,,1300,200',
      'Named,-50,10,,,1200,700 900 600',
      'Far; Yonder; Beyond (1250 to 1320); Before Far (900 to 1199),150,-40,,1450,1200,80 100 0',
    ];
    // One bears the name of a town, and one stands on the ground of a town under another name.
    const things = `
---
thing: block:small/named
names: [{ name: Another name, language: en, end: 1300 }, { name: Named, language: en, start: 1300 }]
life: { start: 1220, end: 1400 }
parent: block:small/globe
place: { ground: [-50.1, 10] }
rank: 40
evidence: [{ source: block:small/made-up, sure: made up }]

---
thing: block:small/fort
names: [{ name: The fort, language: en }]
life: { start: 1250, end: 1290 }
parent: block:small/globe
place: { ground: [50.001, 10] }
rank: 30
evidence: [{ source: block:small/made-up, sure: made up }]
`;
    const { directory } = await cooked(worldWith(folder, files, writeTowns(folder, rows), things));
    const [{ entries = [] } = {}] = await entriesAt(directory, { holds: 'names', piece: 0 });
    const yearIn = (date?: ExactDate) => (date ? Math.floor(2000 + (date.day + 2) / 365.2425) : undefined);
    const told = entries.flatMap(({ name, within, of, at, from, until }) => {
      if (!('town' in of) || !of.town) return [];
      const { on, at: place, width, largest } = of.town;
      expect([on, at]).toEqual([GLOBE, 'thing' in of ? of.thing : GLOBE]);
      return [[name, within, place, yearIn(from), yearIn(until), width, yearIn(largest)]];
    });
    expect(told).toEqual([
      ['Another name', 'The globe', [-50, 10], 1220, 1300, 1200, 1300],
      // By a name that it had for some years, it is seen in one of those. In the years of the last one it was not there yet.
      ['Beyond', 'The East', [150, -40], 1250, 1321, 250, 1320],
      ['Far', 'The East', [150, -40], 1200, 1451, 250, 1450],
      ['Left', 'The East', [-100.5, -30], 1200, 1300, 225, 1200],
      ['Named', 'The globe', [-50, 10], 1300, 1400, 1200, 1300],
      ['Newtown by the Sea', 'The East', [-10, 40], 1500, undefined, 1200, 1500],
      ['Oldtown', 'The East', [10, 20], 1210, undefined, 1200, 1500],
      ['Sunk', 'The East', [50, 10], 1210, 1305, 750, 1304],
      ['The fort', 'The globe', [50, 10], 1250, 1290, 678, 1290],
      ['Twin', 'The East', [70, 10], 1300, undefined, 250, 1500],
      ['Twin', 'The East', [71, 10], 1300, undefined, 500, 1500],
      ['Yonder', 'The East', [150, -40], 1200, 1451, 250, 1450],
    ]);
    // Whatever is a thing comes before every town, and a larger town before a smaller one.
    const ranks = entries.toSorted((a, b) => b.rank - a.rank).map(({ name }) => name);
    expect(ranks.slice(0, 2)).toEqual(['Space', 'The globe']);
    const smaller = ['Oldtown', 'Sunk', 'Twin', 'Beyond', 'Far', 'Twin', 'Yonder', 'Left'];
    expect(ranks.slice(-9)).toEqual(['Newtown by the Sea', ...smaller]);
  });

  test.for([
    [
      ['Oldtown,10,20,,,1300'],
      'In line 2 are 6 columns, and there have to be 7. The line is "Oldtown,10,20,,,1300".',
    ],
    [[' ,10,20,,,1300,400'], 'In line 2 the name is missing.'],
    [['Here; ,10,20,,,1300,400'], 'In line 2 no name stands after a ";".'],
    [['Here; Here,10,20,,,1300,400'], 'In line 2 the name "Here" stands twice.'],
    [
      ['Here (1200 to 1300),10,20,,,1300,400'],
      'In line 2 the first name has years. Begin with one that has none.',
    ],
    [['Here; There (1300 to 1200),10,20,,,1300,400'], 'In line 2 the name "There" ends before it begins.'],
    [
      ['Here; There (since 1200),10,20,,,1300,400'],
      'In line 2 the name "There (since 1200)" has to be as in "Edo (1457 to 1868)".',
    ],
    [[ROWS[0], 'Far,190,20,,,1300,400'], 'In line 3 the longitude is no number from -180 to 180.'],
    [['High,10,,,,1300,400'], 'In line 2 the latitude is no number from -90 to 90.'],
    [['Odd,10,20,,,1250,400'], 'In line 2 the year "1250" is none of the years in the recipe.'],
    [['Long,10,20,,,1300,400 500 600'], 'In line 2 are 3 reaches, and only 2 years from 1300 on.'],
    [['Dash,10,20,,,1300,400 -'], 'In line 2 one of the reaches is no number of metres from 0 to 200000.'],
    [['Early,10,20,soon,,1300,400'], 'In line 2 the first year is no whole year.'],
    [['Late,10,20,,soon,1300,400'], 'In line 2 the last year is no whole year.'],
    [['Back,10,20,1350,1340,1500,400'], 'In line 2 the last year comes before the town began.'],
    [['Never,10,20,,1250,1300,400'], 'In line 2 the last year comes before the town began.'],
    [
      ['On,10,20,,1250,1200,400 300'],
      'In line 2 the town has houses in the year 1300, after its last year 1250. Write a 0 there.',
    ],
    [[], 'It has no towns. Give it one row for each.'],
  ] as const)('in the table %j are refused', async ([rows, said]) => {
    await expect(cookWith(rows as readonly string[])).rejects.toThrow(
      `The file "${folder}/towns.csv" is no table of towns. ${said}`,
    );
  });

  test('are refused where the map names a part that the recipe does not', async () => {
    await expect(cookWith(ROWS, 3)).rejects.toThrow(
      `The file "${folder}/parts.png" has the number 3, and there are only 2 parts. The known ground of "${GLOBE}" needs it.`,
    );
  });
});

describe('known ground whose files are not as its recipe says', () => {
  const folder = ownFolder();
  const files = written(folder);
  const cookWith = (other: Partial<Files>) => {
    const [known] = worldWith(folder, { ...files, ...other }).knownGrounds;
    if (!known) throw new Error('This world has no known ground.');
    return pageOfKnown(known);
  };

  test('is told by the name of the file', async () => {
    await expect(cookWith({ kinds: { name: 'nowhere.png', hash: '0'.repeat(32) } })).rejects.toThrow(
      `There is no file "${folder}/nowhere.png". The known ground of "${GLOBE}" needs it.`,
    );
    await expect(cookWith({ used: { ...files.used, hash: '0'.repeat(32) } })).rejects.toThrow(
      `The file "${folder}/used.png" has the hash ${files.used.hash}, and its recipe says ${'0'.repeat(32)}.`,
    );
  });

  test('is refused where it holds more or fewer maps than its recipe says', async () => {
    await expect(cookWith({ climate: files.used })).rejects.toThrow(
      'is 4 pixels wide and 4 high. For 6 maps below each other, each half as high as it is wide, it has to be 12 high.',
    );
  });

  test('is refused where a map names a mix that nobody describes', async () => {
    const others = ownFolder();
    const numbers = MAPS.kinds.map((number, at) => (at === 3 * cellsIn(ACROSS.kinds) ? 3 : number));
    const [known] = worldWith(others, {
      ...written(others),
      kinds: write(others, 'kinds', numbers),
    }).knownGrounds;
    await expect(known && pageOfKnown(known)).rejects.toThrow(
      `Map 4 of the file "${others}/kinds.png" has the number 3, and the known ground of "${GLOBE}" has only 2 mixes.`,
    );
  });
});
