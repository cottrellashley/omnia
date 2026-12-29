import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { acrossGrid, distanceOf, GUTTER, LOOK_PIXELS } from '../../contract/grids.ts';
import type { CoarseEntry, Outside } from '../../contract/outside.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { Direction } from '../../contract/tiles.ts';
import { faultsIn } from '../../cook/prove.ts';
import { reachedFrom } from '../../cook/work/record.ts';
import { sharesOn, sharesToward } from '../oracles/coarse.ts';
import { randomWholes } from '../random.ts';
import {
  type Dated,
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  type OnSheet,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { type Cooked, cooked, fileOf } from './cooked.ts';
import { shareOf, withLength } from './on-cube.ts';

/* The coarse picture of a body, which its parent holds. */

const GLOBE = 'block:small/globe';
const SMALL = readFileSync(new URL('./small/world.yaml', import.meta.url), 'utf8');

/** Land all over the globe, which goes slowly from one colour to another on the way round it. */
const LAND = { shore: 1, river: 1, road: 1, lean: [0, 0] } as const;
const coloured: MadeUpGround = ([x, y, z]) => {
  return { ...LAND, colour: [130 + 90 * x, 120 + 60 * y * z, 100 - 70 * z] };
};

/** The same small world with a picture of its one globe. */
async function worldWith(
  ground: MadeUpGround,
  { sheets = FACES_WHOLE, dated }: { sheets?: readonly OnSheet[]; dated?: Dated } = {},
  before?: Cooked,
): Promise<Cooked> {
  const folder = ownFolder();
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, ground, sheets), dated);
  return cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]), undefined, before);
}

/** The page with what lies in the root of that world, as whoever loads it reads it. */
async function pageOfRoot({ directory, shelf }: Cooked) {
  const { value: said } = await directory.read({ holds: 'thing', of: GLOBE });
  const root = said?.[0]?.way[0] as Outside;
  const page = root.inside as string;
  const { value: opened } = await unpacked(fileOf(shelf, page));
  const { value: content } = await contentIn(page, opened as Uint8Array<ArrayBuffer>);
  if (!content || !('children' in content)) throw new Error('The root of the world has no page.');
  return { page, ...content };
}

/** A coarse picture with its grids. */
interface Told extends Omit<CoarseEntry, 'land'> {
  readonly numbers: Uint8Array;
  /** What it says of its land on each face: the numbers of a coarse look, or the word that stands in the place of them. */
  readonly land?: readonly (Uint8Array | 'whole' | 'nothing')[];
}

/** The coarse pictures of the globe, each with its grids. */
async function coarseIn(world: Cooked): Promise<readonly Told[]> {
  const { children, grids } = await pageOfRoot(world);
  const globe = children.find(({ outside }) => outside.id === GLOBE);
  return (globe?.pictures ?? []).map(({ land, ...entry }): Told => {
    const onFaces = land?.map((face) => {
      if ('grid' in face) return grids[face.grid] as Uint8Array;
      return 'whole' in face ? ('whole' as const) : ('nothing' as const);
    });
    return { ...entry, numbers: grids[entry.grid] as Uint8Array, ...(onFaces && { land: onFaces }) };
  });
}

/**
 * How far inside its land a place on a face lies, in pixels of a coarse look: between the four round it, as the chip reads
 * them. The place is told in shares of the face from its left and from its top.
 */
function inlandOn({ land }: Told, face: number, right: number, down: number): number {
  const told = land?.[face];
  if (!told) throw new Error('It says nothing of its land.');
  if (typeof told === 'string') return told === 'whole' ? Infinity : -Infinity;
  const [x, y] = [GUTTER + right * LOOK_PIXELS - 0.5, GUTTER + down * LOOK_PIXELS - 0.5];
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const at = (aside: number, below: number) => {
    return distanceOf(told[(row + below) * acrossGrid(LOOK_PIXELS) + column + aside] as number);
  };
  const along = (below: number) => at(0, below) + (x - column) * (at(1, below) - at(0, below));
  return along(0) + (y - row) * (along(1) - along(0));
}

/** The light that a screen gives for a number of a colour. */
const lightOf = (number: number) => {
  const share = number / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

/** Directions that lie evenly all round. */
const ROUND: readonly Direction[] = Array.from({ length: 2000 }, (_, at): Direction => {
  const z = 1 - (2 * at + 1) / 2000;
  const turn = at * Math.PI * (3 - Math.sqrt(5));
  const wide = Math.sqrt(1 - z * z);
  return [wide * Math.cos(turn), wide * Math.sin(turn), z];
});

describe('a globe whose picture shows land all over it', () => {
  let world: Cooked;
  let [picture]: readonly Told[] = [];
  beforeAll(async () => {
    world = await worldWith(coloured);
    [picture] = await coarseIn(world);
  });

  test('is told coarsely on the page of its parent, and that is all in order', async () => {
    expect(await coarseIn(world)).toHaveLength(1);
    expect(picture?.map).toBe('from above');
    expect(await faultsIn(world.world, world.shelf)).toEqual([]);
  });

  test('has the colour of its ground in every direction', () => {
    for (const way of ROUND) {
      const own = coloured(way).colour.map(lightOf);
      const told = sharesToward(picture?.numbers as Uint8Array, way);
      // An eye tells tones apart about as finely as their square roots lie.
      for (const part of [0, 1, 2] as const) {
        expect(Math.abs(Math.sqrt(told[part]) - Math.sqrt(own[part] as number))).toBeLessThan(0.02);
      }
    }
  });

  test('is the same on both sides of an edge of the cube', () => {
    const random = randomWholes(7n);
    /** Going round the middle of the globe, the right edge of a face is the left edge of the next. */
    for (let at = 0; at < 200; at += 1) {
      const [face, down] = [random(0, 4), random(0, 1001) / 1000];
      const one = sharesOn(picture?.numbers as Uint8Array, face, 1, down);
      const other = sharesOn(picture?.numbers as Uint8Array, (face + 1) % 4, 0, down);
      for (const part of [0, 1, 2] as const) {
        expect(Math.abs(Math.sqrt(one[part]) - Math.sqrt(other[part]))).toBeLessThan(0.01);
      }
    }
  });

  test('says what all of the globe throws back together', () => {
    const tone = [0, 1, 2].map((part) => {
      return (
        ROUND.reduce((sum, way) => sum + lightOf(coloured(way).colour[part] as number), 0) / ROUND.length
      );
    });
    for (const part of [0, 1, 2] as const) {
      expect(Math.abs((picture?.tone?.[part] ?? 0) - (tone[part] as number))).toBeLessThan(0.004);
    }
  });

  test('is told anew where its picture is another one, and so is the page of its parent', async () => {
    const after = await worldWith((way) => ({ ...coloured(way), colour: [60, 90, 120] }), {}, world);
    const [before, now] = [await pageOfRoot(world), await pageOfRoot(after)];
    expect(now.page).not.toBe(before.page);
    const { record } = after;
    const changed = Object.keys(record.pieces).filter((piece) => {
      return record.pieces[piece] !== world.record.pieces[piece];
    });
    expect(changed).toEqual([`part "from above" of ${GLOBE}: picture`]);
    expect(reachedFrom(record, changed)).toContain(now.page);
  });
});

describe('a globe whose picture has water in it', () => {
  /** Two round seas. The one lies round a pole, over the edges of four faces, and the other on a face of its own. */
  const SEAS = [
    { middle: [0, 0, 1] as Direction, reach: 1 },
    { middle: withLength([-1, 0.2, -0.15]), reach: 0.35 },
  ];
  /** How far a place lies from the nearest shore, in radians. Over water that is less than 0. */
  const inland = (way: Direction) => {
    return Math.min(
      ...SEAS.map(({ middle, reach }) => {
        const along = way[0] * middle[0] + way[1] * middle[1] + way[2] * middle[2];
        return Math.acos(Math.min(1, Math.max(-1, along))) - reach;
      }),
    );
  };
  /** Under water the ground is told as black, and no coast may look like that. */
  const seas: MadeUpGround = (way) => {
    const shore = inland(way);
    return { ...LAND, shore, colour: shore > 0 ? coloured(way).colour : [0, 0, 0] };
  };
  const PIXEL = Math.PI / 2 / LOOK_PIXELS;
  /** So far from a shore, in pixels, it is told how far off that is. */
  const TOLD = 1.9;

  let world: Cooked;
  let picture: Told;
  beforeAll(async () => {
    world = await worldWith(seas);
    [picture] = (await coarseIn(world)) as [Told];
  });

  test('is told on the page of its parent with where its land lies, and that is all in order', async () => {
    expect(picture.map).toBe('from above');
    expect(picture.land).toHaveLength(6);
    expect(await faultsIn(world.world, world.shelf)).toEqual([]);
  });

  test('has its shores where they are, on every face', () => {
    let near = 0;
    for (const way of ROUND) {
      const { face, across, up } = shareOf(way);
      const [own, told] = [inland(way) / PIXEL, inlandOn(picture, face, across, 1 - up)];
      if (Math.abs(own) > TOLD) {
        expect(Math.sign(told)).toBe(Math.sign(own));
        expect(Math.abs(told)).toBeGreaterThan(TOLD - 0.3);
        continue;
      }
      near += 1;
      expect(Math.abs(told - own)).toBeLessThan(0.2);
    }
    expect(near).toBeGreaterThan(100);
  });

  test('has the same shore on both sides of an edge of the cube', () => {
    const random = randomWholes(8n);
    let near = 0;
    for (let at = 0; at < 400; at += 1) {
      const [face, down] = [random(0, 4), random(0, 1001) / 1000];
      const one = inlandOn(picture, face, 1, down);
      const other = inlandOn(picture, (face + 1) % 4, 0, down);
      if (Math.abs(one) > TOLD) expect(Math.sign(other)).toBe(Math.sign(one));
      else {
        near += 1;
        expect(Math.abs(other - one)).toBeLessThan(0.2);
      }
    }
    expect(near).toBeGreaterThan(20);
  });

  test('says in a word what a face is that is all land, or all water', async () => {
    const lake: MadeUpGround = ([x, y, z]) => ({
      ...LAND,
      colour: [90, 90, 90],
      shore: Math.atan2(Math.hypot(x, y), z) - 0.3,
    });
    const isle: MadeUpGround = (way) => ({ ...lake(way), shore: -lake(way).shore });
    const wordsOf = async (ground: MadeUpGround) => {
      const [told] = await coarseIn(await worldWith(ground));
      return told?.land?.map((face) => (typeof face === 'string' ? face : 'a grid')).toSorted();
    };
    expect(await wordsOf(lake)).toEqual(['a grid', ...Array.from({ length: 5 }, () => 'whole')]);
    expect(await wordsOf(isle)).toEqual(['a grid', ...Array.from({ length: 5 }, () => 'nothing')]);
  }, 60_000);

  test('has the colour of its land up to the shore', () => {
    for (const way of ROUND) {
      if (inland(way) < 0) continue;
      const own = coloured(way).colour.map(lightOf);
      const told = sharesToward(picture.numbers, way);
      for (const part of [0, 1, 2] as const) {
        expect(Math.abs(Math.sqrt(told[part]) - Math.sqrt(own[part] as number))).toBeLessThan(0.05);
      }
    }
  });

  test('does not say what all of the globe throws back, because nobody knows that of its water', () => {
    expect(picture).not.toHaveProperty('tone');
  });
});

test('a globe is told coarsely as it usually looks, though its picture also says how each spot was before', async () => {
  const [folder, land, wild] = [ownFolder(), 'land', 'wild'];
  const drawnIn = (name: string, ground: MadeUpGround) => {
    return drawSheets(`${folder}/${name}`, ground, FACES_WHOLE).map((sheet) => {
      return { ...sheet, colour: `${name}/${sheet.colour}`, ground: `${name}/${sheet.ground}` };
    });
  };
  const before: MadeUpGround = (way) => {
    return {
      ...coloured(way),
      colour: [20, 60, 20],
      shore: -1,
      before: { shoreCame: 0.5, coloursCame: 0.5 },
    };
  };
  const sheets = [...drawnIn(land, coloured), ...drawnIn(wild, before)];
  const gone = { before: { start: 1000, end: 1500 } };
  const inTime = Object.fromEntries(FACES_WHOLE.map((_, at) => [FACES_WHOLE.length + at, gone]));
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const recipe = pictureRecipe(folder, map, sheets, { sheets: inTime });
  const world = await cooked(worldIn([{ path: `${folder}/world.yaml`, text: SMALL }, recipe]));
  const [told, ...others] = await coarseIn(world);
  expect(others).toEqual([]);
  const [usual] = await coarseIn(await worldWith(coloured));
  expect(told?.numbers).toEqual(usual?.numbers);
}, 60_000);

describe('a globe is not told coarsely', () => {
  test('where its picture shows nothing but water', async () => {
    expect(await coarseIn(await worldWith((way) => ({ ...coloured(way), shore: -1 })))).toEqual([]);
  });

  test('where its picture shows no more than a part of it', async () => {
    expect(await coarseIn(await worldWith(coloured, { sheets: FACES_WHOLE.slice(1) }))).toEqual([]);
  });

  test('where a part of it looks otherwise in some years', async () => {
    const [first] = FACES_WHOLE as [OnSheet];
    const sheets = [...FACES_WHOLE, first];
    const dated = { sheets: { [FACES_WHOLE.length]: { life: { start: 1300, end: 1500 } } } };
    expect(await coarseIn(await worldWith(coloured, { sheets, dated }))).toEqual([]);
  });
});
