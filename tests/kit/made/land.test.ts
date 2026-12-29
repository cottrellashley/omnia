import { describe, expect, test } from 'vitest';
import type { WorkedLand } from '../../../contract/land.ts';
import { LAYERS_A_LEVEL, LAYERS_FROM, MOST_COVERS } from '../../../contract/made.ts';
import { type Offset, pairOf } from '../../../contract/plane.ts';
import { type Direction, directionIn, type Tile } from '../../../contract/tiles.ts';
import type { KindOfGround } from '../../../contract/typical.ts';
import { layerIn } from '../../../kit/templates/cover/packed.ts';
import {
  groundUnder,
  type LaidOnNet,
  laidAs,
  landOf,
  landOnNet,
} from '../../../kit/templates/typical/land/laid.ts';
import { type Laid, landThere, sideOf, type UsedAs } from '../../../kit/templates/typical/land/land.ts';
import type { CellOfLand, LandHere } from '../../../kit/templates/typical/land/uses.ts';
import { areaOf } from '../../../kit/templates/typical/outlines.ts';
import { staysMade } from '../../../kit/templates/typical/page.ts';
import { levelOfCrowd } from '../../../kit/templates/typical/sets.ts';
import { onFace } from '../../../kit/templates/typical/surfaces.ts';
import { type GroundThere, type GroundToMake, groundThere } from '../../../kit/templates/typical/there.ts';
import { randomWholes } from '../../random.ts';
import { evenly, ground, PLATE, RADIUS, RULES, SEA } from './rules.ts';
import { toldBy } from './told.ts';

/*
 * The land that people work, laid out by rule. What a tile tells of it is held against a slow and plain answer for one
 * place, and against what the rules were asked for.
 */

const wholes = randomWholes(31n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

const LAND: WorkedLand = {
  farmed: 'field',
  grazed: 'pasture',
  villages: [
    { parts: ['all'], apart: 2_000, strays: 1, bends: 1, reach: { least: 60, most: 150 }, ground: 'village' },
  ],
  uses: [
    {
      name: 'corn and hay',
      parts: ['all'],
      often: 1,
      field: { least: 9_000, most: 30_000 },
      cuts: 'by its sides',
      strays: 0.15,
      crops: [
        { cover: 'corn', share: 0.6 },
        { cover: 'hay', share: 0.4 },
      ],
      cropsBy: 'field',
      grazed: 'meadow',
      between: [{ cover: 'hedge', wide: 4, share: 0.9 }],
      lane: { cover: 'lane', wide: 5 },
    },
  ],
};
const COVERS = ['corn', 'hay', 'meadow', 'hedge', 'lane', 'village'];

const FACE = 1;
const SIDE = sideOf(RADIUS);
/** A tile of a level, near the middle of the face, and how wide it is there. */
const tileAt = (level: number, right = 0, up = 0): Tile => {
  const middle = 2 ** (level - 1);
  return { face: FACE, level, x: middle + right, y: middle + up };
};
const wideAt = (level: number) => SIDE / 2 ** level;

/** Even land round the middle of the face: so much of it is farmed and grazed, in the first year and in the last. */
function even([farmed, later, grazed, last]: readonly [number, number, number, number]): LandHere {
  const [longitude, latitude] = pairOf(directionIn(tileAt(8), 0.5, 0.5));
  const [column, row] = [Math.floor(longitude + 180) - 2, Math.floor(90 - latitude) - 2];
  const cell = [farmed, later, grazed, last].map((share) => Math.round(255 * share));
  const cells = Array.from({ length: 25 }, () => [...cell, 0] as unknown as CellOfLand);
  return { years: [1700, 1800], villages: 0, map: [360, column, row, 5], cells, barren: [1] };
}

const thereOf = (here: LandHere, towns: Parameters<typeof landThere>[0]['towns'] = []) => {
  return landThere({ rules: LAND, seed: 5, radius: RADIUS, here, towns }, FACE);
};

/** A place anywhere in the tiles of a level round the middle of the face, in metres. */
function anywhereIn(level: number): Offset {
  const { x, y } = tileAt(level);
  return [random(x, x + 1) * wideAt(level), random(y, y + 1) * wideAt(level)];
}

function isRound(line: readonly Offset[], [x, y]: Offset): boolean {
  let isIn = false;
  let [u, v] = line.at(-1) as Offset;
  for (const [s, t] of line) {
    if (t > y !== v > y && x < ((u - s) * (y - t)) / (v - t) + s) isIn = !isIn;
    [u, v] = [s, t];
  }
  return isIn;
}

/** What lies at a place by the pieces of a tile, as far as its patches say so. */
function shownAt(laid: readonly Laid[], place: Offset): string | undefined {
  const there = laid.filter(({ wide, line }) => wide === undefined && isRound(line, place));
  return there.sort((one, other) => other.over - one.over)[0]?.cover;
}

const AS_USED: Readonly<Record<string, UsedAs>> = {
  corn: 'field',
  hay: 'field',
  meadow: 'pasture',
  village: 'village',
};

test('as much land is farmed and grazed as the map says', () => {
  const there = thereOf(even([0.3, 0.3, 0.2, 0.2]));
  const used = Array.from({ length: 6_000 }, () => there.usedAt(anywhereIn(7)));
  const share = (as: UsedAs) => used.filter((one) => one === as).length / used.length;
  // Some 1,500 villages lie there, so chance takes no more than this.
  expect(Math.abs(share('field') - 0.3)).toBeLessThan(0.03);
  expect(Math.abs(share('pasture') - 0.2)).toBeLessThan(0.03);
  expect(share('village')).toBeLessThan(0.03);
});

test('a tile shows a place as what it is used for', () => {
  const there = thereOf(even([0.35, 0.35, 0.3, 0.3]));
  let [same, all] = [0, 0];
  for (let nth = 0; nth < 40; nth += 1) {
    const tile = tileAt(14, wholes(0, 60), wholes(0, 60));
    const laid = there.laidOn(tile);
    for (let place = 0; place < 25; place += 1) {
      const at: Offset = [random(tile.x, tile.x + 1) * wideAt(14), random(tile.y, tile.y + 1) * wideAt(14)];
      const used = there.usedAt(at);
      if (used === 'lane') continue;
      all += 1;
      const shown = shownAt(laid, at);
      if ((shown === undefined ? undefined : AS_USED[shown]) === used) same += 1;
    }
  }
  // A bound is bent corner by corner on a tile, and place by place for whoever asks. So close to one the two may differ.
  expect(same / all).toBeGreaterThan(0.96);
});

test('every patch lies to the left of its line, as the drawing of a page asks', () => {
  const laid = thereOf(even([0.4, 0.4, 0.3, 0.3])).laidOn(tileAt(12));
  const patches = laid.filter(({ wide }) => wide === undefined);
  expect(patches.length).toBeGreaterThan(20);
  for (const { line } of patches) expect(areaOf(line)).toBeGreaterThan(0);
});

test('two tiles side by side show the same on both sides of their edge', () => {
  const there = thereOf(even([0.35, 0.35, 0.3, 0.3]));
  let [same, all] = [0, 0];
  for (let nth = 0; nth < 30; nth += 1) {
    const [right, up] = [wholes(0, 200), wholes(0, 200)];
    const [left, beside] = [tileAt(14, right, up), tileAt(14, right + 1, up)];
    const [one, other] = [there.laidOn(left), there.laidOn(beside)];
    for (let place = 0; place < 20; place += 1) {
      const [edge, y] = [beside.x * wideAt(14), random(left.y, left.y + 1) * wideAt(14)];
      all += 1;
      if (shownAt(one, [edge - 0.01, y]) === shownAt(other, [edge + 0.01, y])) same += 1;
    }
  }
  expect(same / all).toBeGreaterThan(0.995);
});

test('a finer tile shows the same land with more in it', () => {
  const there = thereOf(even([0.4, 0.4, 0.3, 0.3]));
  let [same, all] = [0, 0];
  for (let nth = 0; nth < 12; nth += 1) {
    const coarse = tileAt(12, wholes(0, 20), wholes(0, 20));
    const fine = { face: FACE, level: 14, x: coarse.x * 4 + wholes(0, 3), y: coarse.y * 4 + wholes(0, 3) };
    const [far, near] = [there.laidOn(coarse), there.laidOn(fine)];
    for (let place = 0; place < 40; place += 1) {
      const at: Offset = [random(fine.x, fine.x + 1) * wideAt(14), random(fine.y, fine.y + 1) * wideAt(14)];
      all += 1;
      if ((shownAt(far, at) === undefined) === (shownAt(near, at) === undefined)) same += 1;
    }
  }
  // The coarse one tells small fields together, and bends its bounds at fewer corners.
  expect(same / all).toBeGreaterThan(0.9);
});

test('fields come one after the other while more of the land is farmed, and go as less of it is', () => {
  const tile = tileAt(12, 3, 1);
  const fields = (here: LandHere) =>
    thereOf(here)
      .laidOn(tile)
      .filter(({ over }) => over === 0);
  const more = fields(even([0.05, 0.6, 0, 0]));
  expect(more.length).toBeGreaterThan(20);
  const from = more.flatMap(({ from }) => from ?? []);
  expect(from.length).toBeGreaterThan(more.length / 2);
  expect(new Set(from).size).toBeGreaterThan(from.length / 2);
  for (const year of from) expect(year).toBeGreaterThan(1700);
  for (const year of from) expect(year).toBeLessThan(1800);
  expect(more.every(({ until }) => until === undefined)).toBe(true);
  const less = fields(even([0.6, 0.05, 0, 0]));
  expect(less.filter(({ until }) => until !== undefined).length).toBeGreaterThan(less.length / 2);
  expect(less.every(({ from }) => from === undefined)).toBe(true);
});

test('nothing lies on land that nobody works, and no field lies in a town', () => {
  expect(thereOf(even([0, 0, 0, 0])).laidOn(tileAt(12))).toEqual([]);
  const at = pairOf(directionIn(tileAt(12), 0.5, 0.5));
  const town = {
    at,
    grew: [
      { year: 1700, reach: 900 },
      { year: 1800, reach: 900 },
    ],
  };
  const there = thereOf(even([0.5, 0.5, 0.4, 0.4]), [town]);
  const { x, y } = tileAt(12);
  const middle: Offset = [(x + 0.5) * wideAt(12), (y + 0.5) * wideAt(12)];
  expect(there.usedAt(middle)).toBe('town');
  expect(shownAt(there.laidOn(tileAt(12)), middle)).toBeUndefined();
});

describe('a page', () => {
  /** The rules of the made-up globe, with a cover for all that lies on the land. */
  const rules: GroundToMake['rules'] = {
    ...RULES,
    covers: [...RULES.covers, ...COVERS.map((name) => ({ name, look: 'soil', material: 'earth' }))],
    // Whatever surface these two lie on is one that people can use.
    kinds: [
      ...RULES.kinds,
      ...[LAND.farmed, LAND.grazed].map((name) => ({ ...(RULES.kinds[2] as KindOfGround), name })),
    ],
    land: LAND,
  };
  const PARK = { is: 'land' as const, kinds: evenly({ 2: 255 }), things: evenly({ 0: 255 }) };
  const made = (here: LandHere | undefined, surfaces = [PARK]): GroundToMake => ({
    ...ground({ surfaces }),
    rules,
    ...(here && { land: { here, yearZero: -730_485 } }),
  });
  const page = (of: GroundToMake, holds: 'covers' | 'crowds', tile: Tile) => {
    return staysMade(of, { holds, of: RULES.of, plate: PLATE, tile, from: { day: -4e9, nanoseconds: 0 } });
  };
  const layersOf = (of: GroundToMake, tile: Tile) => {
    return toldBy(page(of, 'covers', tile)).map(({ own }) => {
      const layer = layerIn(own) % LAYERS_A_LEVEL;
      return { over: Math.floor(layer / MOST_COVERS), rows: own[3], number: own[4] };
    });
  };
  const isOfLand = ({ over }: { readonly over: number }) =>
    over >= LAYERS_FROM.fields && over < LAYERS_FROM.towns;

  test('lays the land over the covers of its kind', () => {
    const tile = tileAt(13, 2, 2);
    const land = layersOf(made(even([0.5, 0.5, 0.3, 0.3])), tile).filter(isOfLand);
    expect(land.length).toBeGreaterThan(20);
    expect(land.every(({ number }) => number !== 0)).toBe(true);
    expect(new Set(land.map(({ rows }) => rows)).size).toBeGreaterThan(3);
    expect(layersOf(made(undefined), tile).filter(isOfLand)).toEqual([]);
  });

  test('says from which day to which a field is there', () => {
    const { header } = page(made(even([0.05, 0.6, 0, 0])), 'covers', tileAt(13, 2, 2));
    const years = (header.dates > 1 && header.first === -4e9) as boolean;
    expect(years).toBe(true);
  });

  test('has no field on ground that nobody works, and none on the sea', () => {
    const DESERT = { ...PARK, kinds: evenly({ 1: 255 }) };
    const land = even([0.5, 0.5, 0.3, 0.3]);
    expect(layersOf(made(land, [DESERT]), tileAt(13, 2, 2)).filter(isOfLand)).toEqual([]);
    expect(layersOf(made(land, [SEA as never]), tileAt(13, 2, 2)).filter(isOfLand)).toEqual([]);
  });

  /** The patches that the land lays on a tile, with what the ground is there to whoever wants to work it. */
  const patchesOn = (of: GroundToMake, tile: Tile, towns?: GroundThere['towns']) => {
    const net = { tile, squares: 64, square: wideAt(tile.level) / 64 };
    const there: GroundThere = { ...groundThere(of, net.square), ...(towns && { towns }) };
    const patches = [...landOnNet(of, there, net)].filter(({ width }) => width === undefined);
    return { patches, under: groundUnder(of, there, tile) };
  };
  const highestAt = (patches: readonly LaidOnNet[], place: Offset) => {
    const there = patches.filter(({ line }) => isRound(line, place));
    return there.sort((one, other) => other.over - one.over)[0]?.cover;
  };

  test('leaves a field to nature that would reach onto ground that nobody works, and so do its trees', () => {
    // Most of it is park, with some desert in between.
    const of = made(even([0.7, 0.7, 0.3, 0.3]), [{ ...PARK, kinds: evenly({ 1: 20, 2: 235 }) }]);
    const land = landOf(of, FACE);
    const count = { same: 0, all: 0, left: 0 };
    for (let nth = 0; nth < 24; nth += 1) {
      const tile = tileAt(14, wholes(0, 60), wholes(0, 60));
      const { patches, under } = patchesOn(of, tile);
      for (let place = 0; place < 30; place += 1) {
        const at: Offset = [random(0, 64), random(0, 64)];
        const [x, y] = [tile.x + at[0] / 64, tile.y + at[1] / 64].map((tiles) => tiles * wideAt(14)) as [
          number,
          number,
        ];
        const used = land?.usedAt([x, y], (_, restsOn) => laidAs(under, restsOn) !== undefined);
        if (used === 'lane') continue;
        const shown = highestAt(patches, at);
        count.all += 1;
        if ((shown === undefined ? undefined : AS_USED[shown]) === used) count.same += 1;
        if (used === undefined) count.left += 1;
      }
    }
    // A bound is bent corner by corner on a tile, and place by place for whoever asks.
    expect(count.same / count.all).toBeGreaterThan(0.94);
    expect(count.left).toBeGreaterThan(50);
    expect(count.all - count.left).toBeGreaterThan(50);
  });

  test('lays a green before a town in place of the last fields', () => {
    const of = made(even([0.7, 0.7, 0.3, 0.3]));
    const count = { green: 0, fields: 0, same: 0 };
    for (let nth = 0; nth < 12; nth += 1) {
      const tile = tileAt(13, wholes(0, 30), wholes(0, 30));
      // All that lies to the right of the middle of this tile is a town.
      const isInTown = (way: Direction) => onFace(way).across * 2 ** tile.level - tile.x > 0.5;
      const towns = { isInTown, all: [{ town: { of: {} } }] } as unknown as GroundThere['towns'];
      const [{ patches }, { patches: alone }] = [patchesOn(of, tile, towns), patchesOn(of, tile)];
      const metres = wideAt(13) / 64;
      for (const { line, cover, over } of patches) {
        // Of a field that goes on in the next tile nobody sees all corners here.
        if (over !== 0 || line.some(([, y]) => y <= 0 || y >= 64)) continue;
        const far = line.map(([x]) => (x - 32) * metres);
        // Between two corners a bound may bend a little further.
        if (cover === 'village') {
          count.green += 1;
          expect(Math.min(...far)).toBeLessThan(15);
          expect(Math.max(...far)).toBeGreaterThan(-15);
        } else {
          count.fields += 1;
          expect(Math.max(...far)).toBeLessThan(15);
        }
      }
      for (let place = 0; place < 40; place += 1) {
        // No field is as long as the way from here to the town.
        const at: Offset = [random(0, 32 - 420 / metres), random(0, 64)];
        expect(highestAt(patches, at)).toBe(highestAt(alone, at));
        count.same += 1;
        const inside: Offset = [random(32 + 420 / metres, 64), random(0, 64)];
        expect(highestAt(patches, inside) ?? 'nothing').toBe('nothing');
      }
    }
    expect(count.green).toBeGreaterThan(30);
    expect(count.fields).toBeGreaterThan(100);
  });

  test('has few trees where the land is worked', () => {
    const count = (here: LandHere | undefined, surfaces = [PARK]) => {
      let trees = 0;
      const level = levelOfCrowd(RADIUS, { apart: 14 });
      for (const tile of [tileAt(level), tileAt(level, 9), tileAt(level, 0, 9), tileAt(level, 9, 9)]) {
        const { stays } = page(made(here, surfaces), 'crowds', tile);
        trees += stays.shapes.length;
      }
      return trees;
    };
    const wild = count(undefined);
    expect(wild).toBeGreaterThan(0);
    expect(count(even([1, 1, 0, 0]))).toBeLessThan(0.12 * wild);
    const grazed = count(even([0, 0, 1, 1]));
    expect(grazed).toBeGreaterThan(0.08 * wild);
    expect(grazed).toBeLessThan(0.35 * wild);
    // Where a field cannot be laid, the trees are still there. Else not one of them would be left.
    const mixed = [{ ...PARK, kinds: evenly({ 1: 60, 2: 195 }) }];
    const left = count(even([1, 1, 0, 0]), mixed) / count(undefined, mixed);
    expect(left).toBeGreaterThan(0.05);
  });
});
