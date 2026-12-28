import type { Life } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, type Place, times, way, within } from '../draw/places.ts';
import type { Scene } from '../draw/solids.ts';
import { BREAKS, buildHouse, type House, type ROOFS, type WALLS } from './houses.ts';
import { ALONG, heightAt, INLAND, riverAt, riverHalf } from './land.ts';

/** Where the bridge comes down on the side of the town. The town is laid out from there. */
export const BRIDGEHEAD: Place = times(INLAND, 18);

/**
 * A place in the town: so far along the river, and so far from it, in metres. Where the river turns, the town turns
 * too.
 */
export function inTown(u: number, v: number): Place {
  return beside(u, v + turnedAt(u));
}

/** A place on the quay: so far along the river, and so far from the edge of the quay, in metres. */
export function onQuay(u: number, off: number): Place {
  return beside(u, bankAt(u) + off);
}

/** The way that the river runs past a place in the town. */
export function alongAt(u: number): Place {
  return way(add(ALONG, times(INLAND, turnedAt(u + 0.5) - turnedAt(u - 0.5))));
}

/** A place beside the straight line through the bridgehead that runs with the river at the bridge. */
function beside(u: number, off: number): Place {
  const [x, y] = add(BRIDGEHEAD, add(times(ALONG, u), times(INLAND, off)));
  return [x, y, heightAt(x, y)];
}

/** How far from that line the edge of the quay lies. Each step comes some six times closer to it. */
function bankAt(u: number): number {
  let off = -3;
  for (let step = 0; step < 6; step += 1) {
    const [x, y] = add(BRIDGEHEAD, add(times(ALONG, u), times(INLAND, off)));
    off -= y - riverAt(x) - riverHalf(x);
  }
  return off;
}

/** How far the town gives way to the river, so that its quay is never narrower than some eight metres. */
function turnedAt(u: number): number {
  return Math.log1p(Math.exp(bankAt(u) - 0.5));
}

/** The way that the fronts of a row look: to the river, away from it, or along it to either side. */
type Look = 'river' | 'inland' | 'east' | 'west';

/** Lots side by side. They start at a place, and run along a street for some metres. */
export interface Row {
  readonly u: number;
  readonly v: number;
  readonly long: number;
  readonly look: Look;
  /** How rich the street is, from 0 to 1. */
  readonly rich: number;
  /** The year in which the first of its lots was built on, near the bridge. */
  readonly since: number;
  readonly merchants?: boolean;
}

export const ROWS: readonly Row[] = [
  { u: -7, v: 9, long: 112, look: 'river', rich: 1, since: 1165, merchants: true },
  { u: 7, v: 9, long: 106, look: 'river', rich: 0.95, since: 1180, merchants: true },
  { u: -7, v: 44, long: 98, look: 'inland', rich: 0.55, since: 1205 },
  { u: 7, v: 44, long: 92, look: 'inland', rich: 0.6, since: 1215 },
  { u: -27, v: 51, long: 78, look: 'river', rich: 0.6, since: 1230 },
  { u: 60, v: 51, long: 42, look: 'river', rich: 0.55, since: 1290 },
  { u: -14, v: 52, long: 40, look: 'east', rich: 0.9, since: 1190 },
  { u: 47.5, v: 52, long: 38, look: 'west', rich: 0.8, since: 1240 },
  { u: -30, v: 88, long: 62, look: 'inland', rich: 0.3, since: 1330 },
  { u: -20, v: 95, long: 66, look: 'river', rich: 0.35, since: 1400 },
  { u: 62, v: 87, long: 34, look: 'inland', rich: 0.35, since: 1380 },
  { u: 62, v: 94, long: 40, look: 'river', rich: 0.3, since: 1450 },
  { u: -122, v: 12, long: 44, look: 'river', rich: 0.3, since: 1610 },
  { u: 116, v: 12, long: 58, look: 'river', rich: 0.35, since: 1580 },
  { u: 108, v: 50, long: 40, look: 'river', rich: 0.25, since: 1640 },
];

const FOREVER = 1e6;

/** Builds every lot of some rows through its generations: a cottage, then a timbered house, then one of stone. */
export function buildLots(scene: Scene, thing: number, rows: readonly Row[] = ROWS): void {
  const next = chances(71);
  let number = thing;
  for (const row of rows) {
    // The rows on the left run away from the bridge as well, so that the oldest houses stand near it.
    const sign = row.u < 0 && (row.look === 'river' || row.look === 'inland') ? -1 : 1;
    let gapBefore = false;
    for (let at = 0; at < row.long; ) {
      const wide = 5.8 + 3.6 * next() + (row.merchants ? 0.7 : 0);
      const gap = next() < (row.rich > 0.5 ? 0.09 : 0.4) ? 1.6 + 3.4 * next() : 0.03;
      const far = at;
      const houses = generations(row, sign, at, wide, far, next);
      const ends = [at === 0 || gapBefore, gap > 1 || at + wide + gap >= row.long] as const;
      const [endsLeft, endsRight] = isCountedToLeft(row, sign) ? [ends[1], ends[0]] : ends;
      for (const house of houses) {
        // The first houses are narrower than their lots, so nothing stands against them.
        const isNarrow = house.wide < wide;
        const against = [!endsLeft && !isNarrow, !endsRight && !isNarrow] as const;
        buildHouse(scene, { ...house, against, thing: number, row: roofLine(row) });
        number += 1;
      }
      const [first] = houses;
      if (first) inkRow(scene, first, wide, [endsLeft, endsRight], roofLine(row), number);
      gapBefore = gap > 1;
      at += wide + gap;
    }
  }
}

function roofLine({ rich }: Row): number {
  return 8.5 + 3.5 * rich;
}

/** Whether the lots of a row are counted from the right to the left, for one who stands before their fronts. */
function isCountedToLeft({ look }: Row, sign: number): boolean {
  return look === 'west' || (look === 'river' && sign < 0) || (look === 'inland' && sign > 0);
}

/** One lot of the long shape that a row is from afar. Its lines join those of the lots beside it. */
function inkRow(
  scene: Scene,
  house: Omit<House, 'thing'>,
  wide: number,
  [endsLeft, endsRight]: readonly [boolean, boolean],
  high: number,
  thing: number,
): void {
  const inside = (wide - house.wide) / 2;
  const at = within(add(house.corner, times(house.along, -inside)), house.along);
  const life: Life = [house.life[0], FOREVER];
  const standing = { life, thing, rise: [house.corner[2] - 1, high + 2] } as const;
  const base = { ...standing, level: 0, retires: BREAKS, over: 2, sort: 'plain' } as const;
  const joined = [!endsLeft, !endsRight] as const;
  scene.strokes.add({ ...base, from: at(0, 4.5, high), to: at(wide, 4.5, high), width: 2.6, joined });
  scene.strokes.add({
    ...base,
    from: at(0, -0.3, high * 0.55),
    to: at(wide, -0.3, high * 0.55),
    width: 1.5,
    joined,
  });
  scene.strokes.add({ ...base, from: at(0, 0, 0), to: at(wide, 0, 0), width: 1.7, joined });
  for (const [isEnd, a, width] of [
    [endsLeft, 0, 1.9],
    [endsRight, wide, 2.6],
  ] as const) {
    if (!isEnd) continue;
    scene.strokes.add({ ...base, from: at(a, 4.5, high), to: at(a, 0, high * 0.55), width });
    scene.strokes.add({ ...base, from: at(a, 0, high * 0.55), to: at(a, 0, 0), width });
  }
}

function pick<Value>(next: () => number, from: readonly Value[]): Value {
  return from[Math.floor(next() * from.length)] as Value;
}

function generations(
  row: Row,
  sign: number,
  at: number,
  wide: number,
  far: number,
  next: () => number,
): Omit<House, 'thing'>[] {
  const born = row.since + 1.5 * far + 55 * next();
  const timbered = Math.max(born, 1340 + 130 * next() + 0.5 * far);
  const stone = Math.max(timbered + 70, 1560 + 190 * next() + 0.4 * far);
  const lasts = next() < 0.3;
  const place = (deep: number, width: number) => {
    const inside = (wide - width) / 2;
    const [left, right] = [at + inside, at + inside + width];
    const along = alongAt(row.u + (sign * (left + right)) / 2);
    if (row.look === 'river')
      return { corner: inTown(sign < 0 ? row.u - right : row.u + left, row.v), along };
    if (row.look === 'inland') {
      return { corner: inTown(sign < 0 ? row.u - left : row.u + right, row.v), along: times(along, -1) };
    }
    if (row.look === 'east') return { corner: inTown(row.u, row.v + left), along: INLAND };
    return { corner: inTown(row.u, row.v + right), along: times(INLAND, -1), deep };
  };
  const houses: Omit<House, 'thing'>[] = [];
  const add = (
    life: Life,
    age: number,
    house: Omit<House, 'thing' | 'life' | 'corner' | 'along' | 'age'>,
  ) => {
    if (life[1] - life[0] < 12) return;
    houses.push({ ...house, ...place(house.deep, house.wide), life, age });
  };
  add([born, timbered], 1, {
    ...{
      wide: Math.min(wide, 6.4) * (0.8 + 0.1 * next()),
      deep: 6.5 + 1.5 * next(),
      walls: 2.3,
      roof: 3.6 + 0.6 * next(),
    },
    ...{
      shape: pick(next, ['eaves', 'eaves', 'gable', 'hipped'] as const),
      roofed: 'thatch',
      storeys: 1,
      chimneys: 0,
    },
    painted: pick(next, ['board', 'cream', 'board'] satisfies (keyof typeof WALLS)[]),
  });
  const storeys = row.rich > 0.5 ? 2 + (next() < 0.35 ? 1 : 0) : 2;
  const isGabled = next() < 0.66;
  const deep = 8.5 + 2.5 * next();
  add([timbered, lasts ? FOREVER : stone], 2, {
    ...{ wide, deep, walls: 2.6 * storeys, storeys, shape: isGabled ? 'gable' : 'eaves', timbered: true },
    roof: (isGabled ? wide : deep) * (0.56 + 0.1 * next()),
    roofed: pick(next, ['rust', 'tile', 'rust', 'rose'] satisfies (keyof typeof ROOFS)[]),
    painted: pick(next, ['white', 'white', 'cream', 'rose'] satisfies (keyof typeof WALLS)[]),
    ...{
      hoist: row.merchants === true && isGabled && next() < 0.5,
      dormers: isGabled ? 0 : pick(next, [0, 1]),
    },
  });
  if (lasts) return houses;
  const tall = row.rich > 0.8 ? pick(next, [3, 3, 4]) : row.rich > 0.5 ? pick(next, [2, 3]) : 2;
  const shape = row.merchants
    ? pick(next, ['stepped', 'gable', 'stepped', 'eaves'] as const)
    : pick(next, ['eaves', 'eaves', 'gable', 'hipped'] as const);
  const isAcross = shape === 'stepped' || shape === 'gable';
  add([stone, FOREVER], 3, {
    ...{ wide, deep: deep + 1, walls: 2.75 * tall, storeys: tall, shape },
    roof: (isAcross ? wide : deep + 1) * (0.46 + 0.12 * next()),
    roofed: pick(next, ['tile', 'tile', 'rose', 'slate', 'rust'] satisfies (keyof typeof ROOFS)[]),
    painted: pick(next, [
      'white',
      'cream',
      'ochre',
      'rose',
      'white',
      'brick',
    ] satisfies (keyof typeof WALLS)[]),
    ...{
      dormers: isAcross ? 0 : pick(next, [0, 1, 2]),
      shuttered: next() < 0.35,
      chimneys: pick(next, [1, 1, 2]),
    },
    hoist: row.merchants === true && isAcross && next() < 0.4,
  });
  return houses;
}
