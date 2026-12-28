import { sineAndCosine } from '../../contract/angles.ts';
import { degreesOf, type Offset } from '../../contract/plane.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import { finderOf, outlasts, placeOf, type Reach, type Standing } from './standing.ts';

/*
 * How much of the sky a side of a building sees.
 *
 * In a narrow street the foot of a wall gets little light from the sky, and its upper end gets much. That is the same for
 * all of its time, so it is worked out beforehand. Two numbers say it for every height of a wall: how high what stands
 * opposite rises over the foot of the wall, and how far off it is, as if the street went on for ever. At z metres over its
 * foot the wall then sees this share of what it would see with nothing opposite:
 *
 *     over = max(0, rise - z)
 *     sky  = 1 - over / sqrt(over * over + gap * gap)
 */

/** How far off something may stand and still take sky away, in metres. */
export const FAR_OFF = 150;

/** A side takes two bytes. */
export const BYTES_A_SIDE = 2;

/** The ways in which a wall looks out, by their angle from straight ahead. Each counts by its cosine, as light does. */
const AHEAD = [-75, -50, -25, 0, 25, 50, 75].map(sineAndCosine);
/** The ways in which a roof looks round. */
const ROUND = Array.from({ length: 12 }, (_, at) => sineAndCosine(at * 30));

/** How far outside of a wall its sky is asked for. What stands closer than this stands against it. */
const OUTSIDE = 0.05;
/** A wall that is longer than this, in metres, is asked at three places and not at one. */
const LONG = 10;
/** Less than this share taken away is as good as nothing. */
const HARDLY = 0.01;

/** Something with upright sides that may take sky away. Its plan and its tops are told from the middle of the ground. */
interface Block {
  readonly of: number;
  readonly plan: readonly number[];
  readonly tops: readonly (readonly [height: number, eastward: number, northward: number])[];
  readonly highest: number;
  readonly middle: Offset;
  /** Nothing of its plan lies further from its middle, in metres. */
  readonly wide: number;
  readonly box: Reach;
}

/** What rises along a way: how far off it is, and up to which height, for one place of it after another. */
type Rises = number[];

/**
 * For each of some buildings two bytes for each of its sides, in their order. A side that is not seen has 0 and 0.
 *
 * - A wall has the rise and the gap, as `lengthOf` reads them. With a rise of 0 nothing takes sky away.
 * - Anything else has the share of the sky over it, from 0 to 255, and then 0.
 *
 * As with what hides a side, only what was there for as long as the building takes sky away from it.
 */
export function skyOver(
  all: readonly Standing[],
  seen: readonly Uint8Array[],
  own: readonly number[] = [...all.keys()],
): Uint8Array[] {
  const blocks = blocksOf(all);
  const { near } = finderOf(
    blocks.map(({ box }) => box),
    2 * LONG,
  );
  return own.map((of, place) => {
    const standing = all[of] as Standing;
    const [left, right, low, high] = placeOf(standing);
    const reach: Reach = [left - FAR_OFF, right + FAR_OFF, low - FAR_OFF, high + FAR_OFF];
    const others = near(reach)
      .map((at) => blocks[at] as Block)
      .filter((block) => block.of === of || outlasts(all[block.of] as Standing, standing));
    const bytes = new Uint8Array(standing.faces.length * BYTES_A_SIDE);
    for (const [at, face] of standing.faces.entries()) {
      if (seen[place]?.[at] !== 1) continue;
      const isWall = face.sort === 'wall' || face.sort === 'bare wall';
      bytes.set(isWall ? onWall(standing, face, others) : onRoof(standing, face, others), at * BYTES_A_SIDE);
    }
    return bytes;
  });
}

/** What a byte stands for, in metres. It is exact to a few centimetres close by, and reaches 508 m. */
export function lengthOf(byte: number): number {
  return (byte * byte) / 128;
}

/** The share of the sky that a wall sees at a height over its foot, by its two bytes. */
export function skyAt([rise, gap]: readonly [rise: number, gap: number], height: number): number {
  const [over, off] = [Math.max(0, lengthOf(rise) - height), lengthOf(gap)];
  return over === 0 ? 1 : 1 - over / Math.sqrt(over * over + off * off);
}

function blocksOf(all: readonly Standing[]): Block[] {
  return all.flatMap(({ at, bodies }, of) =>
    bodies.map((body): Block => {
      const plan = body.plan.flatMap(([east, north]) => [at[0] + east, at[1] + north]);
      const tops = body.tops.map(([height, eastward, northward]) => {
        return [at[2] + height - eastward * at[0] - northward * at[1], eastward, northward] as const;
      });
      const box: [number, number, number, number] = [plan[0], plan[0], plan[1], plan[1]] as never;
      for (let corner = 0; corner < plan.length; corner += 2) {
        const [east, north] = [plan[corner] as number, plan[corner + 1] as number];
        [box[0], box[1]] = [Math.min(box[0], east), Math.max(box[1], east)];
        [box[2], box[3]] = [Math.min(box[2], north), Math.max(box[3], north)];
      }
      const [wide, deep] = [box[1] - box[0], box[3] - box[2]];
      // No top lies higher than its highest place over the box, and the lowest of them is the one that counts.
      const highest = Math.min(
        ...tops.map(([height, eastward, northward]) => {
          const [east, north] = [eastward > 0 ? box[1] : box[0], northward > 0 ? box[3] : box[2]];
          return height + eastward * east + northward * north;
        }),
      );
      return {
        of,
        plan,
        tops,
        highest,
        middle: [box[0] + wide / 2, box[2] + deep / 2],
        wide: Math.sqrt(wide * wide + deep * deep) / 2,
        box,
      };
    }),
  );
}

function onWall({ at }: Standing, { corners }: Face, blocks: readonly Block[]): [rise: number, gap: number] {
  const [[fromE, fromN], [toE, toN]] = [corners[0], corners[1]] as readonly [Corner, Corner];
  const [east, north] = [toE - fromE, toN - fromN];
  const long = Math.sqrt(east * east + north * north);
  if (long === 0) return [0, 0];
  // A wall runs leftward as seen from outside, so outside lies to the right of its foot. What lies in the ground is no wall.
  const [outE, outN] = [north / long, (0 - east) / long];
  const [foot, top] = [
    Math.max(0, Math.min(...corners.map(([, , up]) => up))),
    Math.max(...corners.map(([, , up]) => up)),
  ];
  const low = at[2] + foot + Math.min(1, (top - foot) / 4);
  const opposite = blocks.filter(({ highest, middle, wide }) => {
    const [e, n] = [middle[0] - at[0] - fromE, middle[1] - at[1] - fromN];
    return highest > low && e * outE + n * outN > 0 - wide;
  });
  const ways = (long > LONG ? [1 / 6, 1 / 2, 5 / 6] : [1 / 2]).flatMap((share) => {
    const from: Offset = [
      at[0] + fromE + share * east + OUTSIDE * outE,
      at[1] + fromN + share * north + OUTSIDE * outN,
    ];
    return AHEAD.map(([sine, cosine]) => ({
      share: cosine,
      rises: risesAlong(
        opposite,
        from,
        [cosine * outE - sine * outN, cosine * outN + sine * outE],
        low,
        true,
      ),
    }));
  });
  const highest = ways.reduce((most, { rises }) => Math.max(most, highestIn(rises)), low);
  if (highest <= low) return [0, 0];
  // The two numbers are right at the foot, and halfway up to where the wall ends or comes out over all that is opposite.
  const middle = (low + Math.min(at[2] + top, highest)) / 2;
  const [below, above] = [skyOf(ways, low), skyOf(ways, middle)];
  if (1 - below < HARDLY) return [0, 0];
  const steep = steepnessOf(below);
  const gap = Math.min(2 * FAR_OFF, (middle - low) / Math.max(1e-6, steep - steepnessOf(above)));
  return [byteOf(low - at[2] - foot + steep * gap), byteOf(gap)];
}

/** How steeply one looks up over a long street to the upper edge of what is opposite, where this share of the sky is left. */
function steepnessOf(sky: number): number {
  const taken = Math.min(0.999, 1 - sky);
  return taken / Math.sqrt(1 - taken * taken);
}

function byteOf(metres: number): number {
  return Math.min(255, Math.max(1, Math.round(Math.sqrt(metres * 128))));
}

/** The share of the sky that a wall sees from a height, by what rises along each of the ways ahead. */
function skyOf(ways: readonly { readonly share: number; readonly rises: Rises }[], height: number): number {
  let [free, whole] = [0, 0];
  for (const { share, rises } of ways) {
    const steep = steepestIn(rises, height);
    // The light of a slice of sky over an upright wall, from an angle up to straight overhead.
    const taken = degreesOf(steep, 1) / 90 + (2 * steep) / (1 + steep * steep) / Math.PI;
    free += share * (1 - taken);
    whole += share;
  }
  return free / whole;
}

function onRoof(
  { at }: Standing,
  { corners }: Face,
  blocks: readonly Block[],
): [sky: number, nothing: number] {
  const [east, north, up] = [0, 1, 2].map((axis) => {
    return (
      (at[axis] as number) +
      corners.reduce((sum, corner) => sum + (corner[axis] as number), 0) / corners.length
    );
  }) as [number, number, number];
  const higher = blocks.filter(({ highest }) => highest > up);
  let free = 0;
  for (const [sine, cosine] of ROUND) {
    const steep = steepestIn(risesAlong(higher, [east, north], [sine, cosine], up, false), up);
    // Over a flat place a slice of sky counts by the square of the cosine of the angle at which it begins.
    free += 1 / (1 + steep * steep);
  }
  return [Math.round((255 * free) / ROUND.length), 0];
}

/** All that rises over a height along a way. `isAgainst` says whether what stands on the place itself counts. */
function risesAlong(
  blocks: readonly Block[],
  [east, north]: Offset,
  [toEast, toNorth]: Offset,
  height: number,
  isAgainst: boolean,
): Rises {
  const rises: Rises = [];
  for (const { plan, tops, highest, middle, wide } of blocks) {
    if (highest <= height) continue;
    const [e, n] = [middle[0] - east, middle[1] - north];
    const [along, aside] = [e * toEast + n * toNorth, e * toNorth - n * toEast];
    if (along < 0 - wide || along > FAR_OFF + wide || aside > wide || aside < 0 - wide) continue;
    let [enters, leaves] = [Number.NEGATIVE_INFINITY, FAR_OFF];
    let [fromE, fromN] = [plan.at(-2) as number, plan.at(-1) as number];
    for (let at = 0; at < plan.length && enters < leaves; at += 2) {
      const [toE, toN] = [plan[at] as number, plan[at + 1] as number];
      const inside = (fromN - toN) * (east - fromE) + (toE - fromE) * (north - fromN);
      const change = (fromN - toN) * toEast + (toE - fromE) * toNorth;
      if (change > 0) enters = Math.max(enters, (0 - inside) / change);
      else if (change < 0) leaves = Math.min(leaves, (0 - inside) / change);
      else if (inside < 0) enters = Number.POSITIVE_INFINITY;
      [fromE, fromN] = [toE, toN];
    }
    if (enters >= leaves || leaves <= OUTSIDE || (enters < 0 && !isAgainst)) continue;
    const first = Math.max(OUTSIDE, enters);
    const heights = tops.map(([up, eastward, northward]) => {
      return [up + eastward * east + northward * north, eastward * toEast + northward * toNorth] as const;
    });
    const rise = (far: number) => {
      rises.push(far, Math.min(...heights.map(([here, change]) => here + change * far)));
    };
    rise(first);
    if (tops.length === 1) continue;
    // Under a roof that slopes, what one looks up to may lie further in: at the far side, or where two slopes meet.
    rise(leaves);
    for (const [one, [here, change]] of heights.entries()) {
      for (const [otherHere, otherChange] of heights.slice(one + 1)) {
        const far = (otherHere - here) / (change - otherChange);
        if (far > first && far < leaves) rise(far);
      }
    }
  }
  return rises;
}

function steepestIn(rises: Rises, height: number): number {
  let steepest = 0;
  for (let at = 0; at < rises.length; at += 2) {
    steepest = Math.max(steepest, ((rises[at + 1] as number) - height) / (rises[at] as number));
  }
  return steepest;
}

function highestIn(rises: Rises): number {
  let highest = Number.NEGATIVE_INFINITY;
  for (let at = 1; at < rises.length; at += 2) highest = Math.max(highest, rises[at] as number);
  return highest;
}
