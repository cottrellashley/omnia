import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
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

/** The coarse pictures of the globe, each with its grid. */
async function coarseIn(world: Cooked): Promise<readonly (CoarseEntry & { numbers: Uint8Array })[]> {
  const { children, grids } = await pageOfRoot(world);
  const globe = children.find(({ outside }) => outside.id === GLOBE);
  return (globe?.pictures ?? []).map((entry) => ({ ...entry, numbers: grids[entry.grid] as Uint8Array }));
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
  let [picture]: readonly (CoarseEntry & { numbers: Uint8Array })[] = [];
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
      expect(Math.abs((picture?.tone[part] ?? 0) - (tone[part] as number))).toBeLessThan(0.004);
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

describe('a globe is not told coarsely', () => {
  test('where any water shows in its picture, however little that is', async () => {
    const lake: MadeUpGround = ([x, y, z]) => {
      return { ...coloured([x, y, z]), shore: Math.atan2(Math.hypot(x, y), z) - 0.02 };
    };
    expect(await coarseIn(await worldWith(lake))).toEqual([]);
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
