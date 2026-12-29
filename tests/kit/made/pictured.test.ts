import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { STEPS_A_PIXEL } from '../../../contract/grids.ts';
import {
  ICE_FLOATS_FROM,
  LAKE,
  LAKES_DRY_UP,
  numberOfDepth,
  numberOfOldIce,
} from '../../../contract/ground-by-date.ts';
import { CELL, type PictureOver } from '../../../contract/made.ts';
import { ACROSS_COLOUR, ACROSS_GROUND, NUMBERS_OF_CHANGE, type Picture } from '../../../contract/pictures.ts';
import { pixelAt, type Tile } from '../../../contract/tiles.ts';
import { SURFACES, type Surface } from '../../../contract/typical.ts';
import { hereMade } from '../../../kit/templates/typical/here.ts';
import { pictureTold } from '../../../kit/templates/typical/pictured.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import { RADIUS, RULES } from './rules.ts';

/* What made ground reads out of the picture of its globe, one page of today and one of a time before. */

const PIECE: Tile = { face: 1, level: CELL, x: 40, y: 200 };
/** The tile of the picture that the piece lies in, and how much coarser the one is that tells of the time before. */
const TILE: Tile = { face: 1, level: 5, x: 5, y: 25 };
const COARSER = 2;

/** What a page tells of all its places alike. A shore is so many pixels away, and more than 0 over land. */
interface Alike {
  readonly shore: number;
  readonly deep?: number;
  readonly ice?: number;
  /** When its shore came to where it is. */
  readonly came?: number;
}

function pageOf({ shore, deep = LAKE, ice = 0, came }: Alike): Picture {
  const colour = [90, 110, 60, 127.5 + STEPS_A_PIXEL * shore];
  const evenly = (across: number, four: readonly number[]) => {
    return Uint8Array.from({ length: 4 * across ** 2 }, (_, at) => four[at % 4] as number);
  };
  return {
    colour: evenly(ACROSS_COLOUR, colour),
    ground: evenly(ACROSS_GROUND, [128, 128, came ?? 255, came ?? 255]),
    ...(came === undefined && { times: evenly(ACROSS_GROUND, [0, 128, deep, ice]) }),
  };
}

/** What a place in the middle of the piece has, in metres, by its surface. */
function toldBy(
  pages: { readonly now: Alike; readonly before?: Alike },
  {
    ice = 0,
    sea = 0,
    reached = 16,
  }: { readonly ice?: number; readonly sea?: number; readonly reached?: number },
) {
  const sheet = sheetOf({ ice, sea }, pages.before && reached);
  const opened = { now: pageOf(pages.now), before: pages.before && pageOf(pages.before) };
  const pictureOf = (page: string) => opened[page as 'now' | 'before'] as Picture;
  const place = placeIn(PIECE, 0.5, 0.5);
  const told = pictureTold(sheet, RADIUS, { pictureOf, gridOf: nobody });
  return Object.fromEntries(told.map(({ is, inside }) => [SURFACES[is], inside(place)])) as Partial<
    Record<Surface, number>
  >;
}

function sheetOf({ ice, sea }: Pick<PictureOver, 'ice' | 'sea'>, reached: number | undefined): PictureOver {
  const before = reached === undefined ? {} : { before: { page: 'before', coarser: COARSER, reached } };
  return { picture: [{ tile: TILE, page: 'now', ...before }], ice, sea };
}

function nobody(): never {
  throw new Error('No layer is asked for here.');
}

const [FINE, COARSE] = [TILE.level, TILE.level - COARSER].map((level) => pixelAt(RADIUS, level)) as [
  number,
  number,
];

describe('the shore of a place', () => {
  const pages = { now: { shore: 3 }, before: { shore: -2, came: 100 } };

  test('is that of the time before until its own number is reached, and goes over evenly into that of today', () => {
    // A pixel of the page before is so much wider, and so its distances are too.
    const [was, is] = [-2 * COARSE, 3 * FINE];
    for (const [reached, share] of [
      [16, 0],
      [100, 0],
      [102, 1 / 4],
      [104, 1 / 2],
      [100 + NUMBERS_OF_CHANGE, 1],
      [255, 1],
    ] as const) {
      const far = toldBy(pages, { reached }).land as number;
      expect(Math.abs(far - (was + share * (is - was))), `${reached}`).toBeLessThan(COARSE / STEPS_A_PIXEL);
    }
  });

  test('is that of today in an ice age, where a lake lay on what is land now', () => {
    const at = (ice: number) => toldBy(pages, { ice }).land as number;
    expect(at(255 * LAKES_DRY_UP[0])).toBe(at(0));
    expect(at(0)).toBeLessThan(0);
    expect(at(255 * LAKES_DRY_UP[1])).toBeGreaterThan(0);
    // The sea may still come over land then.
    const bay = { now: { shore: -3, deep: LAKE }, before: { shore: 2, came: 100 } };
    expect(toldBy(bay, { ice: 200 }).land).toBeGreaterThan(0);
  });

  test('goes out as far as the floor of the sea has fallen dry', () => {
    const shelf = (metres: number) => ({ now: { shore: -3, deep: numberOfDepth(metres) } });
    expect(toldBy(shelf(50), { sea: -120 }).land).toBeGreaterThan(0);
    expect(toldBy(shelf(50), { sea: -30 }).land).toBeLessThan(0);
    expect(toldBy(shelf(50), {}).land).toBeLessThan(0);
    expect(toldBy(shelf(4_000), { sea: -120 }).land).toBeLessThan(0);
    // A lake does not fall with the sea.
    expect(toldBy({ now: { shore: -3 } }, { sea: -120 }).land).toBeLessThan(0);
  });
});

describe('ice that no summer melts', () => {
  const ice = numberOfOldIce(0.4);

  test('lies where the number of the place says so, whatever shore the place had before', () => {
    for (const before of [undefined, { shore: 2, came: 100 }, { shore: -2, came: 0 }]) {
      const pages = { now: { shore: 3, ice }, ...(before && { before }) };
      expect(toldBy(pages, { ice: 0.45 * 255 })['ice on land']).toBeGreaterThan(0);
      expect(toldBy(pages, { ice: 0.35 * 255 })['ice on land']).toBeLessThan(0);
    }
    // Most places tell that none ever comes there, not even with the most ice.
    expect(toldBy({ now: { shore: 3 } }, { ice: 255 })['ice on land']).toBeLessThan(-1e6);
  });

  test('stands on the ground of lakes and of shallow seas, and floats on deep ones', () => {
    const on = (shore: number, deep: number) => {
      const told = toldBy({ now: { shore, deep, ice } }, { ice: 200 });
      return (['ice on land', 'ice on the sea'] as const).find((is) => (told[is] as number) > 0);
    };
    expect(on(3, LAKE)).toBe('ice on land');
    expect(on(-3, LAKE)).toBe('ice on land');
    expect(on(-3, numberOfDepth(60))).toBe('ice on land');
    expect(on(-3, numberOfDepth(ICE_FLOATS_FROM + 5))).toBe('ice on the sea');
  });
});

describe('what is said of a piece', () => {
  /** A coast that runs over the piece, with land on its right. The shore came there once `came` was reached. */
  const middle = ((PIECE.x + 0.5) / 2 ** (CELL - TILE.level) - TILE.x) * 256;
  const textsAt = (came: number, { reached = 16, ice = 0, icy = 0 }) => {
    const now = pageOf({ shore: 0, deep: numberOfDepth(4_000), ice: icy });
    const beside = (ACROSS_COLOUR - 256) / 2;
    for (const at of now.colour.keys()) {
      const right = ((at >> 2) % ACROSS_COLOUR) - beside + 0.5;
      if (at % 4 === 3) now.colour[at] = 127.5 + STEPS_A_PIXEL * (right - middle);
    }
    const old = pageOf({ shore: 5, came });
    const pictureOf = (page: string) => (page === 'now' ? now : old);
    const sheets = [sheetOf({ ice, sea: 0 }, reached)];
    const when = { day: 0, nanoseconds: 0 };
    const pages = { pictureOf, gridOf: nobody };
    return hereMade({ tile: PIECE, when, sheets }, { rules: RULES, radius: RADIUS, yearZero: 0, pages })
      .texts;
  };

  test('changes with the date only while its shores change', () => {
    const [then, now] = [textsAt(100, { reached: 30 }), textsAt(100, { reached: 108 })];
    expect(then).not.toEqual(now);
    expect(textsAt(100, { reached: 90 })).toEqual(then);
    expect(textsAt(100, { reached: 250 })).toEqual(now);
    expect(now[0]).toContain('"page":"now"');
    expect(now[0]).not.toContain('before');
    expect(textsAt(100, { reached: 106 })).not.toEqual(textsAt(100, { reached: 107 }));
  });

  test('says how much ice there is only where some may lie', () => {
    const at = (ice: number, icy: number) => textsAt(100, { reached: 250, ice, icy });
    expect(at(120, 90)).toEqual(at(0, 90));
    expect(at(164, 90)).toEqual(at(0, 90));
    expect(at(166, 90)).not.toEqual(at(0, 90));
  });
});

test('the globe is drawn by the same numbers', () => {
  const [spots, dated] = ['from-above', 'dated'].map((name) => {
    return readFileSync(new URL(`../../../engine/stages/surface/${name}.wgsl`, import.meta.url), 'utf8');
  }) as [string, string];
  const [from, to] = LAKES_DRY_UP;
  expect(spots).toContain(`smoothstep(${from}, ${to}, under.ice)`);
  const [, shallow, deep] = /let deep = smoothstep\((\d+), (\d+), told\)/.exec(dated) ?? [];
  expect((Number(shallow) + Number(deep)) / 2).toBe(ICE_FLOATS_FROM);
  expect(dated).toContain('number + dated.ice - 2 + smoothstep(0, 0.04, number)');
});
