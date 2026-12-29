import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { GUTTER, STEPS_A_PIXEL } from '../../../contract/grids.ts';
import {
  COLDER,
  highestAt,
  ICE_FLOATS_FROM,
  LAKE,
  LAKES_DRY_UP,
  numberOfDepth,
  numberOfOldIce,
  numberOfSnow,
} from '../../../contract/ground-by-date.ts';
import { CELL, type PictureOver } from '../../../contract/made.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  LINE_STEPS_A_PIXEL,
  NUMBERS_OF_CHANGE,
  type Picture,
} from '../../../contract/pictures.ts';
import { pixelAt, type Tile } from '../../../contract/tiles.ts';
import { SURFACES, type Surface } from '../../../contract/typical.ts';
import { type Here, hereMade } from '../../../kit/templates/typical/here.ts';
import { pictureTold } from '../../../kit/templates/typical/pictured.ts';
import { placeIn, surfacesIn } from '../../../kit/templates/typical/surfaces.ts';
import { groundThere } from '../../../kit/templates/typical/there.ts';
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
  readonly snow?: number;
  /** When its shore came to where it is. */
  readonly came?: number;
}

function pageOf({ shore, deep = LAKE, ice = 0, snow = 0, came }: Alike): Picture {
  const colour = [90, 110, 60, 127.5 + STEPS_A_PIXEL * shore];
  const evenly = (across: number, four: readonly number[]) => {
    return Uint8Array.from({ length: 4 * across ** 2 }, (_, at) => four[at % 4] as number);
  };
  return {
    colour: evenly(ACROSS_COLOUR, colour),
    ground: evenly(ACROSS_GROUND, [128, 128, came ?? 255, came ?? 255]),
    ...(came === undefined && { times: evenly(ACROSS_GROUND, [snow, 128, deep, ice]) }),
  };
}

/** What a place in the middle of a piece has, in metres, by its surface. */
function toldBy(
  pages: { readonly now: Alike; readonly before?: Alike },
  { reached = 16, ...date }: Partial<Omit<PictureOver, 'picture'>> & { readonly reached?: number },
  piece = PIECE,
) {
  const sheet = sheetOf(date, pages.before && reached, piece);
  const opened = { now: pageOf(pages.now), before: pages.before && pageOf(pages.before) };
  const pictureOf = (page: string) => opened[page as 'now' | 'before'] as Picture;
  const place = placeIn(piece, 0.5, 0.5);
  const told = pictureTold(sheet, RADIUS, { pictureOf, gridOf: nobody });
  return Object.fromEntries(told.map(({ is, inside }) => [SURFACES[is], inside(place)])) as Partial<
    Record<Surface, number>
  >;
}

function sheetOf(
  { ice = 0, sea = 0, snow }: Partial<Omit<PictureOver, 'picture'>>,
  reached: number | undefined,
  { face, x, y }: Tile = PIECE,
): PictureOver {
  const before = reached === undefined ? {} : { before: { page: 'before', coarser: COARSER, reached } };
  const wider = 2 ** (CELL - TILE.level);
  const tile = { face, level: TILE.level, x: Math.floor(x / wider), y: Math.floor(y / wider) };
  const picture = [{ tile, page: 'now', ...before }];
  return { picture, ice, sea, ...(snow !== undefined && { snow }) };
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

// On fine sheets a shore and the line round permanent ice can both lie closer than a bend in a coarse map.
test('made ground keeps the dated shore of a fine picture and adds no patches of ice', () => {
  const tile = { face: 1, level: 11, x: 320, y: 1600 };
  const now = pageOf({ shore: 1, snow: numberOfSnow(-0.4) });
  const before = pageOf({ shore: -1, came: 100 });
  const pages = { gridOf: nobody, pictureOf: (name: string) => (name === 'now' ? now : before) };
  const inside = new Float64Array(SURFACES.length);
  for (const [reached, expected] of [
    [16, 'sea'],
    [255, 'land'],
    [16, 'sea'],
  ] as const) {
    const sheet = {
      picture: [{ tile, page: 'now', before: { page: 'before', coarser: 0, reached } }],
      ice: 0,
      sea: 0,
      snow: numberOfSnow(0.4),
    };
    for (const apart of [80, 20, 0]) {
      const tell = surfacesIn([sheet], RULES, { radius: RADIUS, pages, apart });
      for (let i = 0; i < 64; i += 1) {
        tell(placeIn(tile, ((i % 8) + 0.5) / 8, (Math.floor(i / 8) + 0.5) / 8), inside);
        expect(SURFACES.filter((_, at) => (inside[at] as number) > 0)).toEqual([expected]);
      }
    }
  }
});

test('a river between probes keeps its course through the building and cover levels', () => {
  const tile = { face: PIECE.face, level: 6, x: 10, y: 50 };
  const now = pageOf({ shore: 8 });
  // This piece covers 64 pixels, sampled at even columns. The river runs down
  // column 31. A parallel road at 41 must stay on dry ground.
  for (let at = 0; at < now.ground.length; at += 4) {
    const x = 2 * ((at / 4) % ACROSS_GROUND) + 1 - GUTTER;
    now.ground[at + 2] = Math.min(255, Math.abs(x - 31) * LINE_STEPS_A_PIXEL);
    now.ground[at + 3] = Math.min(255, Math.abs(x - 41) * LINE_STEPS_A_PIXEL);
  }
  const pages = { gridOf: nobody, pictureOf: () => now };
  const rules = { ...RULES, land: { farmed: 'park', grazed: 'desert', villages: [], uses: [] } };
  const sheets = [{ picture: [{ tile, page: 'now' }], ice: 0, sea: 0 }];
  const when = { day: 0, nanoseconds: 0 };
  const { parts, texts } = hereMade(
    { tile: PIECE, when, sheets },
    { rules, radius: RADIUS, yearZero: 0, pages },
  );
  expect(parts[7]).toBe(0);
  const here = JSON.parse(texts[0] as string) as Here;
  expect(here.surfaces.map(({ is }) => is)).toContain('sea');
  for (const apart of [60, 10, 1, 0]) {
    const ground = groundThere({ rules, here, pages, radius: RADIUS }, apart);
    for (const along of [0, 0.2, 0.5, 0.9, 1]) {
      for (const x of [30, 31, 32, 41]) {
        ground.goTo(placeIn(PIECE, x / 64, along));
        expect(ground.isToUse(20)).toBe(x !== 31);
        const on = ground.kinds[ground.kind()]?.on;
        expect(here.surfaces[on ?? -1]?.is).toBe(x === 31 ? 'sea' : 'land');
      }
    }
  }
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

describe('snow that no summer melts', () => {
  /** The lamp stands no higher than this over the equator of the globe. */
  const HIGHEST = 0.4;
  const snow = numberOfSnow(HIGHEST);
  const [always, nearly] = [numberOfSnow(HIGHEST + 0.05), numberOfSnow(HIGHEST - 0.05)];
  const isAt = (now: Alike, date: Partial<PictureOver> = { snow }, piece = PIECE) => {
    const told = Object.entries(toldBy({ now }, date, piece));
    return told.find(([, inside]) => inside > 0)?.[0] ?? 'sea';
  };

  test('lies where the lamp never stands high enough for the place, and nowhere else', () => {
    expect(isAt({ shore: 3, snow: always })).toBe('ice on land');
    expect(isAt({ shore: 3, snow: nearly })).toBe('land');
    // Nobody can say it of a globe that goes round no lamp.
    expect(isAt({ shore: 3, snow: always }, {})).toBe('land');
  });

  test('floats on water as ice, however deep that is', () => {
    for (const deep of [LAKE, numberOfDepth(20), numberOfDepth(4_000)]) {
      expect(isAt({ shore: -3, deep, snow: always })).toBe('ice on the sea');
      expect(isAt({ shore: -3, deep, snow: nearly })).toBe('sea');
    }
  });

  test('comes to more places while old ice lies on the world, and to water sooner than to land', () => {
    const ice = 0.5 * 255;
    const [onLand, onWater] = [HIGHEST - COLDER.snow / 2, HIGHEST - COLDER.ice / 2];
    for (const [is, shore, from] of [
      ['ice on land', 3, onLand],
      ['ice on the sea', -3, onWater],
    ] as const) {
      expect(isAt({ shore, snow: numberOfSnow(from + 0.02) }, { snow, ice })).toBe(is);
      expect(isAt({ shore, snow: numberOfSnow(from - 0.02) }, { snow, ice })).not.toBe(is);
      expect(isAt({ shore, snow: numberOfSnow(from + 0.02) })).not.toBe(is);
    }
  });

  test('needs less close to the equator, where the lamp is as low on the one side as on the other', () => {
    // Its lower edge lies on the equator.
    const near: Tile = { face: 1, level: CELL, x: 40, y: 128 };
    expect(highestAt(0.01, HIGHEST)).toBeCloseTo(0.12 * HIGHEST, 9);
    expect(highestAt(-0.5, HIGHEST)).toBe(HIGHEST);
    expect(isAt({ shore: 3, snow: numberOfSnow(0.1) }, { snow }, near)).toBe('ice on land');
    expect(isAt({ shore: 3, snow: numberOfSnow(0.1) })).toBe('land');
  });

  test('reaches as far as its numbers say, and never further than that in metres', () => {
    // No number goes up or down by more than 1 on the way from one pixel to the next, which is two pixels of the picture wide.
    const { 'ice on land': inside } = toldBy({ now: { shore: 1_000, snow: 255 } }, { snow });
    expect(inside).toBeGreaterThan(0);
    expect(inside).toBeLessThan(2 * FINE);
  });
});

describe('what is said of a piece', () => {
  /** A coast that runs over the piece, with land on its right. The shore came there once `came` was reached. */
  const middle = ((PIECE.x + 0.5) / 2 ** (CELL - TILE.level) - TILE.x) * 256;
  const textsAt = (came: number, { reached = 16, ice = 0, icy = 0, snow = 0 }) => {
    const now = pageOf({ shore: 0, deep: numberOfDepth(4_000), ice: icy, snow });
    const beside = (ACROSS_COLOUR - 256) / 2;
    for (const at of now.colour.keys()) {
      const right = ((at >> 2) % ACROSS_COLOUR) - beside + 0.5;
      if (at % 4 === 3) now.colour[at] = 127.5 + STEPS_A_PIXEL * (right - middle);
    }
    const old = pageOf({ shore: 5, came });
    const pictureOf = (page: string) => (page === 'now' ? now : old);
    const sheets = [sheetOf({ ice, sea: 0, snow: numberOfSnow(0.4) }, reached)];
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

  test('says how high the lamp stands only where some snow may lie all year', () => {
    const at = (sine: number, ice = 0) => textsAt(100, { reached: 250, ice, snow: numberOfSnow(sine) });
    expect(at(0.3)).toEqual(at(-1));
    expect(at(0.39)).toEqual(at(-1));
    expect(at(0.3)[0]).not.toContain('snow');
    expect(at(0.45)[0]).toContain('"snow":');
    // In a cold age it comes to such a place too, and then the page says how much ice there is.
    expect(at(0.3, 100)[0]).toContain('"ice":100');
    expect(at(0.1, 100)[0]).toContain('"ice":0');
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
  const byDate = readFileSync(new URL('../../../kit/shaders/by-date.wgsl', import.meta.url), 'utf8');
  expect(byDate).toContain('return 2 * number - 1 + colder * dated.ice - stood;');
  expect(byDate).toContain(`const SNOW_COLDER = ${COLDER.snow};`);
  expect(byDate).toContain(`const ICE_COLDER = ${COLDER.ice};`);
  expect(byDate).toContain('* clamp(12 * north, -1, 1);');
  expect(highestAt(1 / 24, 1)).toBeCloseTo(0.5, 12);
});
