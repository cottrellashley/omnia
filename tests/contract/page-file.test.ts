import { deflateRawSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { asPage, onGrid } from '../../contract/climate-page.ts';
import type { TileEntry } from '../../contract/directory.ts';
import {
  acrossGrid,
  asDifferences,
  distanceOf,
  fromDifferences,
  LOOK_PIXELS,
  NUMBERS_IN_LOOK,
  NUMBERS_IN_TILE,
  STEPS_A_PIXEL,
} from '../../contract/grids.ts';
import { cellsIn, type MapsOfKnown, mapsLaidOut, type WordsOfKnown } from '../../contract/known-ground.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, LookEntry } from '../../contract/outside.ts';
import { contentIn, directoryIn, layOut, listOf, unpacked } from '../../contract/page-file.ts';
import {
  type ClimateHeader,
  type DirectoryHeader,
  hashOf,
  type KnownGroundHeader,
  type LooksHeader,
  type OutlinesHeader,
  type OutsidesHeader,
  type PageAddress,
  type TileHeader,
} from '../../contract/pages.ts';
import { TILE_PIXELS } from '../../contract/tiles.ts';
import { randomWholes } from '../random.ts';

const TILE: TileHeader = {
  contract: 0,
  holds: 'tile',
  of: 'block:up/ball',
  part: 'map',
  layer: 'land',
  tile: { face: 0, level: 0, x: 0, y: 0 },
};
const OUTSIDES: OutsidesHeader = { contract: 0, holds: 'outsides', of: 'block:up/all', entries: 1, grids: 2 };
const LOOKS: LooksHeader = {
  contract: 0,
  holds: 'looks',
  of: 'block:up/ball',
  part: 'map',
  entries: 1,
  grids: 2,
};
const LOOK: LookEntry = {
  map: 'map',
  layer: 'land',
  face: 5,
  cuts: [
    { from: { day: 0, nanoseconds: 0 }, grid: 1, blends: true },
    { from: { day: 4, nanoseconds: 0 }, grid: 0 },
  ],
  end: { day: 9, nanoseconds: 0 },
};
const OUTLINES: OutlinesHeader = {
  contract: 0,
  holds: 'outlines',
  of: 'block:up/ball',
  part: 'map',
  entries: 1,
};
const CLIMATE: ClimateHeader = { contract: 0, holds: 'climate', of: 'block:up/ball', entries: 1 };
const LAND: LayerOutlines = {
  layer: 'land',
  keys: [
    {
      from: { day: 0, nanoseconds: 0 },
      shapes: [
        {
          plate: 'north',
          outline: [
            [0, 0],
            [9.25, 0],
            [0, 9],
          ],
        },
      ],
    },
  ],
};

const KNOWN: KnownGroundHeader = {
  contract: 0,
  holds: 'known ground',
  of: 'block:up/ball',
  across: { kinds: 6, used: 4, climate: 2 },
};
const YEAR = { date: { day: 0, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } };
const LATER = { ...YEAR, date: { day: 9, nanoseconds: 0 } };
const WORDS: WordsOfKnown = {
  start: YEAR,
  mixes: [[{ kind: 'sand', share: 1 }]],
  underIce: 'ice',
  ice: [{ share: 0.5 }],
  before: { start: YEAR, step: { days: 9, nanoseconds: 0 }, ice: 0.5 },
  used: { kinds: ['field', 'town'], notOn: [], dates: [YEAR, LATER] },
};

/** Of a child only its form matters here, because the reader looks at the hash and not into the list. */
const CHILD: Child = {
  outside: {
    id: 'block:up/ball',
    names: [{ name: 'Énée ☾', language: 'fr' }],
    life: { start: { date: { day: 0, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } } },
    frame: {},
    rank: 3,
    maps: [],
  },
  looks: [],
};
const ADDRESS = { release: 'up', holds: 'tiles', of: 'block:up/ball', part: 'map', tile: TILE.tile } as const;
const ENTRIES: readonly TileEntry[] = [
  {
    layer: 'land',
    tile: TILE.tile,
    halved: 0,
    cuts: [{ from: { day: 0, nanoseconds: 0 }, whole: true }],
    end: { day: 1, nanoseconds: 0 },
  },
];

const whole = randomWholes(23n);
const grid = (length: number) => Uint8Array.from({ length }, () => whole(0, 255));
const maps = (many: number, across: number) => Array.from({ length: many }, () => grid(cellsIn(across)));
const MAPS: MapsOfKnown = { kinds: maps(6, 6), used: maps(4, 4), climate: maps(6, 2) };
const written = (numbers: Uint8Array, pixels: number) => asDifferences(numbers, acrossGrid(pixels));

test('the numbers of a grid come back out of their differences', () => {
  for (const [across, down] of [
    [1, 1],
    [1, 9],
    [7, 1],
    [264, 264],
  ] as const) {
    const numbers = grid(across * down);
    expect(fromDifferences(asDifferences(numbers, across), across)).toEqual(numbers);
  }
});

test('a number says how far the outline is, evenly, and never that it is right here', () => {
  expect([distanceOf(0), distanceOf(127), distanceOf(128), distanceOf(255)]).toEqual([
    -15.9375, -0.0625, 0.0625, 15.9375,
  ]);
  for (let number = 1; number < 256; number += 1) {
    expect(distanceOf(number) - distanceOf(number - 1)).toBe(1 / STEPS_A_PIXEL);
  }
});

test('a page of content comes back from its file as it was laid out', async () => {
  const inTile = grid(NUMBERS_IN_TILE);
  const tile = layOut(TILE, [], [written(inTile, TILE_PIXELS)]);
  expect(await contentIn(await hashOf(tile), await sent(tile))).toEqual({
    value: { header: TILE, grid: inTile },
  });
  const looks = [grid(NUMBERS_IN_LOOK), grid(NUMBERS_IN_LOOK)];
  const outsides = layOut(
    OUTSIDES,
    [CHILD],
    looks.map((look) => written(look, LOOK_PIXELS)),
  );
  expect(await contentIn(await hashOf(outsides), await sent(outsides))).toEqual({
    value: { header: OUTSIDES, children: [CHILD], grids: looks },
  });
  const onEarlierDates = layOut(
    LOOKS,
    [LOOK],
    looks.map((look) => written(look, LOOK_PIXELS)),
  );
  expect(await contentIn(await hashOf(onEarlierDates), await sent(onEarlierDates))).toEqual({
    value: { header: LOOKS, looks: [LOOK], grids: looks },
  });
  const outlines = layOut(OUTLINES, [LAND]);
  expect(await contentIn(await hashOf(outlines), await sent(outlines))).toEqual({
    value: { header: OUTLINES, layers: [LAND] },
  });
  const climate = onGrid({ maps: [{ coldest: [[-4], [20]], warmest: [[12], [31]], rain: [[300], [1900]] }] });
  const { list, grids } = asPage(climate);
  const warm = layOut(CLIMATE, list, [grids]);
  expect(await contentIn(await hashOf(warm), await sent(warm))).toEqual({
    value: { header: CLIMATE, climate },
  });
  const knownGround = layOut(KNOWN, [WORDS], mapsLaidOut(WORDS.used, MAPS));
  expect(await contentIn(await hashOf(knownGround), await sent(knownGround))).toEqual({
    value: { header: KNOWN, known: { ...WORDS, maps: MAPS } },
  });
});

test('a page of the directory comes back from its file as it was laid out', async () => {
  const page = await directoryPage(ADDRESS, ENTRIES);
  expect(await directoryIn(ADDRESS, await sent(page))).toEqual({ value: ENTRIES });
});

test('a file that was cut short, or is something else, is refused in plain words', async () => {
  const file = deflateRawSync(layOut(TILE, [], [grid(NUMBERS_IN_TILE)]));
  for (const wrong of [
    file.subarray(0, 0),
    file.subarray(0, 1),
    file.subarray(0, file.length / 2),
    file.subarray(0, file.length - 1),
    new TextEncoder().encode('<!doctype html><title>404</title>'),
  ]) {
    const { fault } = await unpacked(Uint8Array.from(wrong));
    expect(fault).toBe(
      `These ${wrong.length} bytes are no packed page, or a piece of one is missing. Ask again.`,
    );
  }
});

test('a page of content with one bit changed, or one that bears another name, is refused', async () => {
  const page = layOut(TILE, [], [grid(NUMBERS_IN_TILE)]);
  const name = await hashOf(page);
  const changed = page.with(whole(0, page.length - 1), 0x5a);
  const other = page.with(0, (page[0] as number) ^ 1);
  for (const wrong of [page.subarray(0, -1), new Uint8Array(0), other, changed]) {
    const hash = await hashOf(Uint8Array.from(wrong));
    if (hash === name) continue;
    expect(await contentIn(name, Uint8Array.from(wrong))).toEqual({
      fault: `This is not page ${name}. What it holds has the hash ${hash}.`,
    });
  }
});

test('a page whose hash is right and whose form is not is refused as well', async () => {
  const refused = async (page: Uint8Array<ArrayBuffer>) => (await contentIn(await hashOf(page), page)).fault;
  const nothing = 'This is no page. A page begins with a head that says what it holds.';
  expect(await refused(new Uint8Array(0))).toBe(nothing);
  expect(await refused(new Uint8Array(3))).toBe(nothing);
  expect(await refused(Uint8Array.from(new TextEncoder().encode('<!doctype html>')))).toBe(nothing);
  expect(await refused(layOut({ ...TILE, contract: 1, more: 'words' }, [], [grid(NUMBERS_IN_TILE)]))).toBe(
    'The head of this page is wrong. "contract" is 1. This code reads version 0 of the contract. Cook the page again.',
  );
  expect(await refused(layOut(TILE, [], [grid(100)]))).toBe(
    'This page should hold 1 grids of 69696 bytes, and it holds 100 bytes.',
  );
  expect(await refused(layOut(OUTSIDES, [CHILD], [grid(NUMBERS_IN_LOOK)]))).toBe(
    'This page should hold 2 grids of 5184 bytes, and it holds 5184 bytes.',
  );
});

test('an answer to another question, and one that was changed, is found out by its address and its hash', async () => {
  const other = { ...ADDRESS, release: 'down' } as const;
  const { fault: strange } = await directoryIn(ADDRESS, await directoryPage(other, ENTRIES));
  expect(strange).toMatch(/^This page speaks of .*"down".* and .*"up".* was asked for\.$/);
  const page = await directoryPage(ADDRESS, ENTRIES);
  for (const wrong of [page.subarray(0, -1), page.with(-1, 32)]) {
    const { fault } = await directoryIn(ADDRESS, Uint8Array.from(wrong));
    expect(fault).toMatch(/^The page of the directory for .* was cut short, or changed\. Ask again\.$/);
  }
});

async function directoryPage(
  address: PageAddress,
  entries: readonly unknown[],
): Promise<Uint8Array<ArrayBuffer>> {
  const hash = await hashOf(listOf(entries));
  const head: DirectoryHeader = { contract: 0, address, hash, entries: entries.length };
  return layOut(head, entries);
}

/** A page after it was packed by another program and came over the line. */
async function sent(page: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const { value } = await unpacked(Uint8Array.from(deflateRawSync(page)));
  if (!value) throw new Error('The page did not unpack.');
  return value;
}
