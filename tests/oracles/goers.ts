import type { FileOnStretch, Stretch } from '../../kit/templates/crowd/packed.ts';

/*
 * Who stands or goes along a stretch of a line, found by asking everybody of a file in turn.
 *
 * On the whole line all of a file are as far from one another, and chance shifts each of them a little toward the next.
 * Whoever goes there goes a whole number of rounds a day. So how much of the day is gone says how far each has come.
 */

/** Metres to the right, ahead and up. */
type Way = readonly [right: number, ahead: number, up: number];

export interface OnStretch {
  /** A number of 32 bits that it has by chance. It is the same on every stretch and at every moment. */
  readonly chance: number;
  /** How far it has come on the whole line. */
  readonly behind: number;
  /** How far that is from the nearer end of the stretch. It is less than 0 where it is past one. */
  readonly inside: number;
  /** Where it touches the ground, and the way that it faces, with a length of 1. */
  readonly at: Way;
  readonly faces: Way;
  /** Whether it is just going round a corner. The sharper that is, the less its place and its way are told by numbers. */
  readonly isTurning: boolean;
  /** How much of it has come out: 1 is all. On an open line it comes out at the start and goes in at the end. */
  readonly much: number;
}

/** Chance shifts nobody by more than this share of the way to the next one. */
const SHIFTED = 0.35;
/** One of them turns as something does that has an axle so far before its middle and one as far behind it, in lengths. */
const AXLE = 0.3;

/** A file of a stretch, with its number by chance, and who of every four in it is not there. */
export interface FileThere extends FileOnStretch {
  readonly file: number;
  /** Four bits. The lowest of them is for the first of the four, as this file counts them. */
  readonly out?: number;
}

/**
 * All of a file that are on a stretch, or past an end of it by no more than `past` metres. Each of its things is so many
 * metres `size` long, and so much of the `day` is gone, from 0 to 1.
 */
export function whoIsOn(
  { long, begins, own, lead, rounds, isRound, corners }: Stretch,
  { aside, many, file, out = 0 }: FileThere,
  { size, day, past = 0 }: { readonly size: number; readonly day: number; readonly past?: number },
): readonly OnStretch[] {
  const line = corners.map(({ at, up }): Way => [...at, up]);
  const numbers = Array.from({ length: many }, (_, one) => one);
  const those = numbers.filter((one) => Math.floor(out / 2 ** ((one + file) % 4)) % 2 === 0);
  return those
    .map((one): OnStretch => {
      const chance = chanceOf(file, one);
      const share = (one + SHIFTED * ((chance % 256) / 255)) / many + rounds * day;
      const behind = (share - Math.floor(share)) * long;
      const along = behind - begins;
      const axles = [AXLE * size, 0, -AXLE * size].map((axle) => placeOn(line, lead + along + axle));
      const [front, middle, back] = axles as [Way, Way, Way];
      const between: Way = [(front[0] + back[0]) / 2, (front[1] + back[1]) / 2, (front[2] + back[2]) / 2];
      const faces = ofLength1([front[0] - back[0], front[1] - back[1], front[2] - back[2]]);
      const [right, ahead] = ofLength1([faces[1], -faces[0], 0]);
      const isOther = rounds === 0 && aside < 0;
      return {
        chance,
        behind,
        inside: Math.min(along, own - along),
        at: [between[0] + aside * right, between[1] + aside * ahead, between[2]],
        faces: isOther ? [-faces[0], -faces[1], -faces[2]] : faces,
        isTurning: Math.hypot(middle[0] - between[0], middle[1] - between[1]) > 0.02 * AXLE * size,
        much: rounds === 0 || isRound ? 1 : Math.min(1, Math.min(behind, long - behind) / size),
      };
    })
    .filter(({ inside }) => inside >= -past);
}

/** How far along a line each of its corners lies, as somebody goes on a map. */
export function waysAlong(line: readonly Way[]): readonly number[] {
  let gone = 0;
  return line.map(([right, ahead], at) => {
    const [x, y] = line[at - 1] ?? [right, ahead];
    gone += Math.hypot(right - x, ahead - y);
    return gone;
  });
}

/** A place on a line. Before its start and past its end the line runs straight on. */
function placeOn(line: readonly Way[], along: number): Way {
  const ways = waysAlong(line);
  const last = ways.slice(0, -1).findLastIndex((way) => way <= along);
  const at = Math.max(0, last);
  const [one, next] = [line[at], line[at + 1]] as [Way, Way];
  const [from, to] = [ways[at], ways[at + 1]] as [number, number];
  const share = (along - from) / (to - from);
  return [
    one[0] + share * (next[0] - one[0]),
    one[1] + share * (next[1] - one[1]),
    one[2] + share * (next[2] - one[2]),
  ];
}

function ofLength1(way: Way): Way {
  const long = Math.hypot(...way);
  return [way[0] / long, way[1] / long, way[2] / long];
}

/** The number that one of a file has by chance. The recipe is PCG, with 32 bits in and 32 bits out. */
function chanceOf(file: number, one: number): number {
  const state = (Math.imul(file * 65_536 + one, 747_796_405) + 2_891_336_453) >>> 0;
  const word = Math.imul((state >>> ((state >>> 28) + 4)) ^ state, 277_803_737) >>> 0;
  return ((word >>> 22) ^ word) >>> 0;
}
