import type { Offset } from '../../contract/plane.ts';
import { LINE_STEP } from '../../kit/templates/crowd/packed.ts';
import { lengthOf } from './lines.ts';
import type { Lying } from './lying.ts';
import { stretchesOf } from './patches.ts';

/*
 * A line along which things go, cut into stretches that lie on the ground.
 *
 * Whoever goes along it passes from one stretch to the next, and nobody may see that. So the stretches end where the next
 * one begins, to the last step that a page tells. And where the line bends, a stretch also tells how it runs on past both
 * ends. For the bow of a boat is on the next stretch before its middle is, and its foam lies on the one before for long.
 */

/** A stretch of a line. All lengths are in metres. */
export interface StretchOfLine {
  /** How far along the whole line it begins, and how long it is. */
  readonly begins: number;
  readonly own: number;
  /** How far along its corners it begins. */
  readonly lead: number;
  readonly corners: readonly Offset[];
}

/** A stretch has at most so many corners of its own, because the chip looks for the right one each time. */
const MOST_CORNERS = 24;
/** A line has a corner wherever the ground lies further from it than this, in metres. */
const OFF_THE_GROUND = 0.06;
/** But no two of them lie nearer to each other than this. */
const CLOSEST = 4;
/** Where a line runs on this close to straight, in metres, a stretch says nothing of it. */
const STRAIGHT = 0.05;

/**
 * The stretches of a line, none of them longer than `longest`. Something on it shows so far behind its middle, and so far
 * before it.
 */
export function stretchesAlong(
  lying: Lying,
  line: readonly Offset[],
  { longest, shows }: { readonly longest: number; readonly shows: readonly [behind: number, before: number] },
): readonly StretchOfLine[] {
  const pieces = stretchesOf(line, longest).flatMap((piece) => withFewCorners(onTheGround(lying, piece)));
  const whole = pieces.flatMap((corners, at) => (at === 0 ? corners : corners.slice(1)));
  let [first, gone] = [0, 0];
  return pieces.map((own): StretchOfLine => {
    const last = first + own.length - 1;
    const [behind, before] = shows;
    const back = runsOn(lying, { whole, at: first, step: -1, far: behind }).reverse();
    const on = runsOn(lying, { whole, at: last, step: 1, far: before });
    const begins = inSteps(gone);
    gone += lengthOf(own);
    first = last;
    return {
      begins,
      own: inSteps(gone) - begins,
      lead: inSteps(lengthOf([...back, own[0] as Offset])),
      corners: [...back, ...own, ...on],
    };
  });
}

/** A length as a page tells it. */
function inSteps(length: number): number {
  return Math.round(length / LINE_STEP) * LINE_STEP;
}

interface End {
  /** The corners of the whole line, and which of them the stretch ends in. */
  readonly whole: readonly Offset[];
  readonly at: number;
  /** Whether the line goes on from there to the next corner, or to the one before. */
  readonly step: 1 | -1;
  /** For how many metres somebody can tell. */
  readonly far: number;
}

/** The corners of a line past the end of a stretch, or none where it runs straight on or is over. */
function runsOn(lying: Lying, { whole, at, step, far }: End): Offset[] {
  const isRound = lengthOf([whole[0] as Offset, whole.at(-1) as Offset]) === 0;
  const corners: Offset[] = [];
  let [here, left] = [at, far];
  while (left > 0) {
    if (whole[here + step] === undefined) {
      if (!isRound) break;
      here = step > 0 ? 0 : whole.length - 1;
    }
    const [from, to] = [whole[here] as Offset, whole[here + step] as Offset];
    const long = lengthOf([from, to]);
    corners.push(long <= left ? to : between(from, to, left / long));
    left -= long;
    here += step;
  }
  const [end, inner] = [whole[at] as Offset, whole[at - step] as Offset];
  const [high, highInside] = [lying.heightAt(end), lying.heightAt(inner)];
  let way = 0;
  const isStraight = corners.every((corner, place) => {
    way += lengthOf([corners[place - 1] ?? end, corner]);
    const share = -way / lengthOf([end, inner]);
    const straight = high + share * (highInside - high);
    const isLevel = Math.abs(lying.heightAt(corner) - straight) < STRAIGHT;
    return isLevel && lengthOf([corner, between(end, inner, share)]) < STRAIGHT;
  });
  return isStraight ? [] : corners;
}

/** The same line with more corners, where the ground between two of them lies over it or under it. */
function onTheGround(lying: Lying, line: readonly Offset[]): Offset[] {
  const [first, ...others] = line as readonly [Offset, ...Offset[]];
  const corners = [first];
  const goTo = (to: Offset): void => {
    const from = corners.at(-1) as Offset;
    const [low, high] = [lying.heightAt(from), lying.heightAt(to)];
    const isOff = [1 / 4, 1 / 2, 3 / 4].some((share) => {
      const straight = low + share * (high - low);
      return Math.abs(lying.heightAt(between(from, to, share)) - straight) > OFF_THE_GROUND;
    });
    if (!isOff || lengthOf([from, to]) < 2 * CLOSEST) corners.push(to);
    else for (const next of [between(from, to, 1 / 2), to]) goTo(next);
  };
  for (const corner of others) goTo(corner);
  return corners;
}

function between(from: Offset, to: Offset, share: number): Offset {
  return [from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])];
}

/** Cuts a stretch with many corners into several with fewer. */
function withFewCorners(line: readonly Offset[]): (readonly Offset[])[] {
  const cut: (readonly Offset[])[] = [];
  for (let from = 0; from < line.length - 1; from += MOST_CORNERS - 1) {
    cut.push(line.slice(from, from + MOST_CORNERS));
  }
  return cut;
}
