import { type ExactDate, inSeconds, SECONDS_A_DAY } from '../../../contract/time/dates.ts';
import { AXLE, type SortOfCrowd } from '../../looks/crowds.ts';
import { numberOfFile, SHIFTED } from './chip.ts';
import type { Stretch } from './packed.ts';
import { type Corner, crossed } from './shapes.ts';

/*
 * Who stands or goes where along a stretch of a line, by the clock. The chip finds them all for each picture, by
 * `engine/stages/ground/who.wgsl`. Here stands the same rule once more, for whoever has to know who is at one place without
 * asking the chip. A test holds it against the oracle that the chip is held against.
 *
 * Every place is told from that of the stay, in metres: to the right of the way that it faces, ahead, and up.
 */

/** One who is there. */
export interface GoerThere {
  /** A number of 32 bits that it has by chance. */
  readonly chance: number;
  /** Where it touches the ground. */
  readonly foot: Corner;
  /** Its own axes: to its right, ahead and up. Each is as long as a metre of it, so they are shorter while it comes out. */
  readonly axes: readonly [Corner, Corner, Corner];
  /** How far it has come on its line, in metres, and how fast it goes, in metres a second. Whoever stands has 0. */
  readonly behind: number;
  readonly speed: number;
}

/** How much of the day is gone at a date, in steps of 1/4294967296 of it. */
export function shareOfDay({ nanoseconds }: ExactDate): number {
  return Math.floor((inSeconds({ days: 0, nanoseconds }) / SECONDS_A_DAY) * 2 ** 32);
}

/** A piece of ground: from its left to its right, and from its back to its front. */
export type Ground = readonly [left: number, right: number, back: number, front: number];

/**
 * Everybody on a stretch who touches the ground on some piece of it, or hardly beside that. `day` is how much of the day is
 * gone, in steps of 1/4294967296 of it.
 */
export function goersOn(
  stretch: Stretch,
  measures: Exclude<SortOfCrowd['measures'], 'its own'>,
  day: number,
  ground: Ground,
): readonly GoerThere[] {
  const { long, begins, own, lead, rounds, isRound, chance, files } = stretch;
  const [size] = measures;
  const speed = (rounds * long) / SECONDS_A_DAY;
  const line = lineOf(stretch.corners);
  return files.flatMap(({ aside, many }, file) => {
    const part = partOn(line, ground, Math.abs(aside) + AXLE * size);
    if (!part) return [];
    const apart = long / many;
    const number = numberOfFile(chance, file, many);
    // How many of them come after the first one, by the clock, until this stretch begins.
    const first = (Math.floor((begins / long) * 2 ** 32) - Math.imul(rounds, day)) >>> 0;
    const passed = (first / 2 ** 32) * many;
    const [from, to] = [Math.max(0, part[0] - lead), Math.min(own, part[1] - lead)];
    const there: GoerThere[] = [];
    const last = Math.floor(passed + to / apart);
    for (let one = Math.ceil(passed + from / apart - SHIFTED); one <= last; one += 1) {
      const dice = mixed(number, ((one % many) + many) % many);
      const along = (one - passed + (SHIFTED * (dice % 256)) / 255) * apart;
      if (along < 0 || along >= own) continue;
      const behind = begins + along;
      // Where a line has two ends, they come out at the one and go in at the other.
      const much = speed === 0 || isRound ? 1 : Math.min(1, Math.min(behind, long - behind) / size);
      if (much <= 0) continue;
      const [front, back] = [
        placeOn(line, lead + along + AXLE * size),
        placeOn(line, lead + along - AXLE * size),
      ];
      const ahead = ofLength1([front[0] - back[0], front[1] - back[1], front[2] - back[2]]);
      const right = ofLength1([ahead[1], -ahead[0], 0]);
      // Whoever stands on the left side of a street faces the other way than those on its right.
      const faces = speed === 0 && aside < 0 ? -much : much;
      there.push({
        chance: dice,
        foot: [
          (front[0] + back[0]) / 2 + aside * right[0],
          (front[1] + back[1]) / 2 + aside * right[1],
          (front[2] + back[2]) / 2,
        ],
        axes: [times(faces, right), times(faces, ahead), times(much, crossed(right, ahead))],
        behind,
        speed,
      });
    }
    return there;
  });
}

/** The corners of a line, each with how far along it that lies, as somebody goes on a map. */
type Line = readonly { readonly at: Corner; readonly along: number }[];

const lines = new WeakMap<Stretch['corners'], Line>();

function lineOf(corners: Stretch['corners']): Line {
  const known = lines.get(corners);
  if (known) return known;
  let along = 0;
  const line = corners.map(({ at: [right, ahead], up }, place) => {
    const [x, y] = corners[place - 1]?.at ?? [right, ahead];
    along += Math.hypot(right - x, ahead - y);
    return { at: [right, ahead, up] as const, along };
  });
  lines.set(corners, line);
  return line;
}

/** A place on a line. Before its first corner and past its last one the line runs straight on. */
function placeOn(line: Line, along: number): Corner {
  const next = line.findIndex((corner, at) => at > 0 && corner.along > along);
  const [one, other] = (next < 0 ? line.slice(-2) : [line[next - 1], line[next]]) as [Line[0], Line[0]];
  const share = (along - one.along) / Math.max(other.along - one.along, 0.01);
  const on = (axis: 0 | 1 | 2) => one.at[axis] + share * (other.at[axis] - one.at[axis]);
  return [on(0), on(1), on(2)];
}

/** From where to where a line comes as near to a piece of ground as so many metres, if it does. */
function partOn(
  line: Line,
  [left, right, back, front]: Ground,
  beside: number,
): readonly [from: number, to: number] | undefined {
  let part: readonly [number, number] | undefined;
  for (let at = 1; at < line.length; at += 1) {
    const [one, other] = [line[at - 1], line[at]] as [Line[0], Line[0]];
    const across = shareIn(one.at[0], other.at[0], left - beside, right + beside);
    const along = shareIn(one.at[1], other.at[1], back - beside, front + beside);
    // Before the first corner and past the last one the line runs on, so there it counts for as long as it may show.
    const [from, to] = [Math.max(across[0], along[0]), Math.min(across[1], along[1])];
    const [first, last] = [at === 1 ? NOTHING : 0, at === line.length - 1 ? -NOTHING : 1];
    if (from > to || to < first || from > last) continue;
    const long = other.along - one.along;
    const [begins, ends] = [one.along + Math.max(from, first) * long, one.along + Math.min(to, last) * long];
    part = [Math.min(part?.[0] ?? begins, begins), Math.max(part?.[1] ?? ends, ends)];
  }
  return part;
}

const NOTHING = Number.NEGATIVE_INFINITY;

/** Between which two shares of the way from one number to another it lies within two bounds. */
function shareIn(from: number, to: number, low: number, high: number): readonly [number, number] {
  if (from === to) return from >= low && from <= high ? [NOTHING, -NOTHING] : [1, 0];
  const [one, other] = [(low - from) / (to - from), (high - from) / (to - from)];
  return one < other ? [one, other] : [other, one];
}

/** A number of 32 bits by chance, for one of a file. */
function mixed(file: number, one: number): number {
  const state = (Math.imul(file * 65_536 + one, 747_796_405) + 2_891_336_453) >>> 0;
  const word = Math.imul((state >>> ((state >>> 28) + 4)) ^ state, 277_803_737) >>> 0;
  return ((word >>> 22) ^ word) >>> 0;
}

function times(by: number, [x, y, z]: Corner): Corner {
  return [by * x, by * y, by * z];
}

/** Where a line turns right back, both axles are at one place for an instant, and nobody can say which way that faces. */
function ofLength1([x, y, z]: Corner): Corner {
  const long = Math.max(Math.hypot(x, y, z), 1e-6);
  return [x / long, y / long, z / long];
}
