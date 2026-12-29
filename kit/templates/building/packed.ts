import { ROOFS } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import { FOOT_STEP, MOST, WAYS } from './from-recipe.ts';
import { linesOf, type Ring, STEP } from './polygon.ts';
import type { Solid } from './solid.ts';

/*
 * A solid as bytes, for a page. Most buildings take about 40.
 *
 * Every number that a solid holds is a whole number of something: steps of 1/32 m, quarters of a metre for how far it goes
 * on into the ground, parts of a whole turn, and parts of 255. So whoever reads the bytes gets the solid back as it was.
 * Numbers that may grow large take one byte for each seven bits, and the top bit says whether more follow. The corners
 * are told each from the one before it.
 *
 *   how many bytes follow
 *   1 byte    three bits for the shape of the roof, and then FLAGS
 *   1 byte    chance
 *   2 bytes   floor and bay
 *             height
 *             where its walls begin, or in 1 byte how far they go on into the ground
 *             the height of the roof and, in 2 bytes, the way it runs, if it is not flat
 *             for a cut roof 1 byte for how wide its top is, and how far that lies to the east and to the north
 *   4 bytes   rim, lifts, plant and tanks, if it has any
 *             the number of yards, if it has any. Of one yard that the roof goes round it is NONE_BUT_ONE
 *             for each line, the outline first: how many corners, and the corners
 *             two bits for each edge of the plan, counted as in `Face`: see LOOKS_OF_WALLS
 *   2 bytes   for each wall that is seen, how high what stands opposite rises, and how far off that is
 *   1 byte    how much sky the roof sees, if the roof is seen
 */

/** What the one angle sees of a solid, and how much sky falls on that. The cook finds it out. */
export interface Sight {
  /** One for each edge of the plan, counted through the outline and then through the yards. */
  readonly walls: readonly WallSight[];
  /** How much of the sky the roof sees, from 0 to 255. It is left out where the one angle never sees the roof. */
  readonly roof?: number;
}

/**
 * How a wall is seen: never, with its windows, or without any, because a neighbour stands against it and it only shows
 * where it rises over that one.
 */
export const LOOKS_OF_WALLS = ['unseen', 'seen', 'bare'] as const;

export interface WallSight {
  readonly look: (typeof LOOKS_OF_WALLS)[number];
  /** How high what stands opposite rises over the foot of this wall, and how far off that is, as `byteOf` gives them. */
  readonly rise: number;
  readonly gap: number;
}

export const UNSEEN: WallSight = { look: 'unseen', rise: 0, gap: 0 };

/** A length as one byte, for the sky that a wall sees. It is exact to a few centimetres close by, and reaches 508 m. */
export function byteOf(length: number): number {
  return Math.min(MOST, Math.round(Math.sqrt(Math.max(0, length) * 128)));
}

export function lengthOf(byte: number): number {
  return (byte * byte) / 128;
}

/** The top bit of this byte is not free. It tells a building from a piece of cover and from a crowd (`shapeAt`). */
const FLAGS = { beginsHigh: 8, yards: 16, onRoof: 32, roofSeen: 64 } as const;
/** A solid with yards never has 0 of them. So this stands for one yard, and says that the roof goes round it. */
const NONE_BUT_ONE = 0;

export function bytesOf(solid: Solid, sight: Sight): Uint8Array {
  const { plan, from, foot, height, roof, floor, bay, chance } = solid;
  const edges = linesOf(plan).reduce((sum, ring) => sum + ring.length, 0);
  if (sight.walls.length !== edges) {
    throw new Error(`This solid has ${edges} walls, and the sight of ${sight.walls.length} was given.`);
  }
  const bytes: number[] = [];
  const steps = (length: number) => Math.round(length / STEP);
  const parts = (share: number) => Math.round(share * MOST);
  const hasMore = roof.rim > 0 || roof.lifts > 0 || roof.plant > 0 || roof.tanks > 0;
  bytes.push(
    ROOFS.indexOf(roof.shape) +
      (from > 0 ? FLAGS.beginsHigh : 0) +
      (plan.yards.length > 0 ? FLAGS.yards : 0) +
      (hasMore ? FLAGS.onRoof : 0) +
      (sight.roof === undefined ? 0 : FLAGS.roofSeen),
    chance,
    steps(floor),
    steps(bay),
  );
  pushWhole(bytes, steps(height));
  if (from > 0) pushWhole(bytes, steps(from));
  else bytes.push(Math.round(foot / FOOT_STEP));
  if (roof.shape !== 'flat') {
    const way = Math.round((roof.along / 360) * WAYS);
    pushWhole(bytes, steps(roof.height));
    bytes.push(way % 256, Math.floor(way / 256));
  }
  if (roof.shape === 'cut') {
    bytes.push(parts(roof.top));
    for (const far of roof.leans) pushSigned(bytes, steps(far));
  }
  if (hasMore) bytes.push(steps(roof.rim), parts(roof.lifts), parts(roof.plant), parts(roof.tanks));
  if (plan.yards.length > 0) pushWhole(bytes, roof.goesRound ? NONE_BUT_ONE : plan.yards.length);
  for (const ring of linesOf(plan)) pushRing(bytes, ring);
  for (let at = 0; at < edges; at += 4) {
    const four = sight.walls.slice(at, at + 4).map(({ look }) => LOOKS_OF_WALLS.indexOf(look));
    bytes.push(four.reduceRight((sum, look) => 4 * sum + look, 0));
  }
  for (const { look, rise, gap } of sight.walls) if (look !== 'unseen') bytes.push(rise, gap);
  if (sight.roof !== undefined) bytes.push(sight.roof);
  const head: number[] = [];
  pushWhole(head, bytes.length);
  return Uint8Array.from([...head, ...bytes]);
}

/** Seven bits a byte, the lowest first. The top bit of a byte says that more follow. */
function pushWhole(bytes: number[], number: number): void {
  let left = number;
  while (left > 127) {
    bytes.push(128 + (left % 128));
    left = Math.floor(left / 128);
  }
  bytes.push(left);
}

/** Numbers under 0 lie between the others: 0, -1, 1, -2, 2 and so on. So one close to 0 stays short. */
function pushRing(bytes: number[], ring: Ring): void {
  pushWhole(bytes, ring.length);
  let before: Offset = [0, 0];
  for (const corner of ring) {
    for (const axis of [0, 1] as const) {
      pushSigned(bytes, Math.round((corner[axis] - before[axis]) / STEP));
    }
    before = corner;
  }
}

function pushSigned(bytes: number[], steps: number): void {
  pushWhole(bytes, steps < 0 ? -2 * steps - 1 : 2 * steps);
}

/** The solid that begins at a place in some bytes, and where the next one begins. */
export function solidAt(
  bytes: Uint8Array,
  at: number,
): { readonly solid: Solid; readonly sight: Sight; readonly next: number } {
  let here = at;
  const byte = () => {
    const one = bytes[here];
    if (one === undefined) throw new Error('A building goes on beyond the end of its page.');
    here += 1;
    return one;
  };
  const whole = () => {
    let [sum, worth] = [0, 1];
    for (;;) {
      const next = byte();
      if (next < 128) return sum + next * worth;
      sum += (next - 128) * worth;
      worth *= 128;
    }
  };
  const signed = () => {
    const number = whole();
    return (number % 2 === 1 ? 0 - (number + 1) / 2 : number / 2) * STEP;
  };
  const ring = (): Offset[] => {
    let [x, y] = [0, 0];
    return Array.from({ length: whole() }, (): Offset => {
      x += signed();
      y += signed();
      return [x, y];
    });
  };
  const length = whole();
  const next = here + length;
  const flags = byte();
  const has = (flag: number) => Math.floor(flags / flag) % 2 === 1;
  const shape = ROOFS[flags % 8] as Solid['roof']['shape'];
  const [chance, floor, bay] = [byte(), byte() * STEP, byte() * STEP];
  const height = whole() * STEP;
  const beginsHigh = has(FLAGS.beginsHigh);
  const from = beginsHigh ? whole() * STEP : 0;
  const foot = beginsHigh ? 0 : byte() * FOOT_STEP;
  const isFlat = shape === 'flat';
  const roofHeight = isFlat ? 0 : whole() * STEP;
  const along = isFlat ? 0 : ((byte() + 256 * byte()) * 360) / WAYS;
  const isCut = shape === 'cut';
  const top = isCut ? byte() / MOST : 0;
  const leans: Offset = isCut ? [signed(), signed()] : [0, 0];
  const hasMore = has(FLAGS.onRoof);
  const [rim, lifts, plant, tanks] = hasMore
    ? [byte() * STEP, byte() / MOST, byte() / MOST, byte() / MOST]
    : [0, 0, 0, 0];
  const yardsTold = has(FLAGS.yards) ? whole() : undefined;
  const goesRound = yardsTold === NONE_BUT_ONE;
  const outline = ring();
  const plan = { outline, yards: Array.from({ length: goesRound ? 1 : (yardsTold ?? 0) }, ring) };
  const roof = {
    ...{ shape, height: roofHeight, along, top, leans, rim, lifts, plant, tanks },
    ...(goesRound && { goesRound: true as const }),
  };
  const edges = linesOf(plan).reduce((sum, { length }) => sum + length, 0);
  const looks: WallSight['look'][] = [];
  for (let left = edges; left > 0; left -= 4) {
    let four = byte();
    for (let one = 0; one < Math.min(4, left); one += 1) {
      looks.push(LOOKS_OF_WALLS[four % 4] ?? 'unseen');
      four = Math.floor(four / 4);
    }
  }
  const walls = looks.map((look): WallSight => {
    return look === 'unseen' ? UNSEEN : { look, rise: byte(), gap: byte() };
  });
  return {
    solid: { plan, from, foot, height, roof, floor, bay, chance },
    sight: { walls, ...(has(FLAGS.roofSeen) && { roof: byte() }) },
    next,
  };
}
