import { sineAndCosine } from '../../contract/angles.ts';
import { degreesOf, type Offset } from '../../contract/plane.ts';
import { byteOf, lengthOf } from '../../kit/templates/building/packed.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import { type Block, type Look, type Skyline, skylinesOf } from './skyline.ts';
import { outlasts, type Standing } from './standing.ts';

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
  const blocks = all.map(blocksOf);
  const whose = blocks.flatMap((its, of) => its.map(() => of));
  // What a square of ground has to know ends at `FAR_OFF` from its buildings, and a wall is asked from just beside it.
  const skylineOver = skylinesOf(blocks.flat(), OUTSIDE, FAR_OFF - 2 * OUTSIDE);
  const sky: Uint8Array[] = [];
  // Those that were there for the same years have the same round them.
  for (const places of Map.groupBy(own.keys(), (place) => yearsOf(all[own[place] as number])).values()) {
    const years = all[own[places[0] as number] as number] as Standing;
    const lasts = all.map((other) => outlasts(other, years));
    const skyline = skylineOver([...whose.keys()].filter((block) => lasts[whose[block] as number]));
    for (const place of places) {
      const standing = all[own[place] as number] as Standing;
      const bytes = new Uint8Array(standing.faces.length * BYTES_A_SIDE);
      for (const [at, face] of standing.faces.entries()) {
        if (seen[place]?.[at] !== 1) continue;
        const isWall = face.sort === 'wall' || face.sort === 'bare wall';
        bytes.set((isWall ? onWall : onRoof)(standing, face, skyline), at * BYTES_A_SIDE);
      }
      sky[place] = bytes;
    }
  }
  return sky;
}

/** Two that were there from the same moment until the same moment have the same word. */
function yearsOf(standing: Standing | undefined): string {
  const { from, to } = standing as Standing;
  return `${from.day} ${from.nanoseconds} ${to.day} ${to.nanoseconds}`;
}

/** The share of the sky that a wall sees at a height over its foot, by its two bytes. */
export function skyAt([rise, gap]: readonly [rise: number, gap: number], height: number): number {
  const [over, off] = [Math.max(0, lengthOf(rise) - height), lengthOf(gap)];
  return over === 0 ? 1 : 1 - over / Math.sqrt(over * over + off * off);
}

/** The bodies of a building as blocks, told from the middle of the ground. */
function blocksOf({ at, bodies }: Standing): Block[] {
  return bodies.map((body): Block => {
    const plan = body.plan.flatMap(([east, north]) => [at[0] + east, at[1] + north]);
    const tops = body.tops.map(([height, eastward, northward]) => {
      return [at[2] + height - eastward * at[0] - northward * at[1], eastward, northward] as const;
    });
    return { plan, tops };
  });
}

function onWall({ at }: Standing, { corners }: Face, skyline: Skyline): [rise: number, gap: number] {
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
  const places = (long > LONG ? [1 / 6, 1 / 2, 5 / 6] : [1 / 2]).map((share): Offset => {
    return [at[0] + fromE + share * east + OUTSIDE * outE, at[1] + fromN + share * north + OUTSIDE * outN];
  });
  const looks = places.map((from) => {
    return AHEAD.map(([sine, cosine]): Look => {
      const way = [cosine * outE - sine * outN, cosine * outN + sine * outE] as const;
      return { from, way, isAgainst: true };
    });
  });
  const atFoot = looks.map((ways) => ways.map((look) => skyline.steepest(look, low)));
  if (!atFoot.some((steepest) => steepest.some((steep) => steep > 0))) return [0, 0];
  const highest = looks.flat().reduce((highest, look) => skyline.highest(look, highest), low);
  // The two numbers are right at the foot, and halfway up to where the wall ends or comes out over all that is opposite.
  const middle = (low + Math.min(at[2] + top, highest)) / 2;
  const below = skyOf(atFoot);
  if (1 - below < HARDLY) return [0, 0];
  const above = skyOf(looks.map((ways) => ways.map((look) => skyline.steepest(look, middle))));
  const steep = steepnessOf(below);
  const gap = Math.min(2 * FAR_OFF, (middle - low) / Math.max(1e-6, steep - steepnessOf(above)));
  // What stands closer than the least length that a byte holds is not at no distance at all.
  return [byteOf(low - at[2] - foot + steep * gap), byteOf(gap)].map((byte) => Math.max(1, byte)) as [
    number,
    number,
  ];
}

/** How steeply one looks up over a long street to the upper edge of what is opposite, where this share of the sky is left. */
function steepnessOf(sky: number): number {
  const taken = Math.min(0.999, 1 - sky);
  return taken / Math.sqrt(1 - taken * taken);
}

/** The share of the sky that a wall sees, by how steeply one looks up from each of its places along each of the ways ahead. */
function skyOf(places: readonly (readonly number[])[]): number {
  let [free, whole] = [0, 0];
  for (const steepest of places) {
    for (const [way, steep] of steepest.entries()) {
      const share = (AHEAD[way] as (typeof AHEAD)[number])[1];
      // The light of a slice of sky over an upright wall, from an angle up to straight overhead.
      const taken = degreesOf(steep, 1) / 90 + (2 * steep) / (1 + steep * steep) / Math.PI;
      free += share * (1 - taken);
      whole += share;
    }
  }
  return free / whole;
}

function onRoof({ at }: Standing, { corners }: Face, skyline: Skyline): [sky: number, nothing: number] {
  const [east, north, up] = [0, 1, 2].map((axis) => {
    return (
      (at[axis] as number) +
      corners.reduce((sum, corner) => sum + (corner[axis] as number), 0) / corners.length
    );
  }) as [number, number, number];
  let free = 0;
  for (const way of ROUND) {
    const steep = skyline.steepest({ from: [east, north], way, isAgainst: false }, up);
    // Over a flat place a slice of sky counts by the square of the cosine of the angle at which it begins.
    free += 1 / (1 + steep * steep);
  }
  return [Math.round((255 * free) / ROUND.length), 0];
}
