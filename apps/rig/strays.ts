import limits from '../../limits/limits.json' with { type: 'json' };
import { type Spread, spreadOf } from './spread.ts';

/** A spot in a picture, in pixels. */
type Spot = readonly [number, number];

/** One point of one stroke in one picture. */
export interface Point {
  /** Where it was drawn. */
  readonly drawn: Spot;
  /** Where the place on its thing is that it belongs to. */
  readonly place: Spot;
  /** Which way its line runs there, as a step of any length. */
  readonly way: Spot;
  /** Why it may lie elsewhere for a moment, such as that its stroke still grows. Without a cause it has to be there. */
  readonly cause?: string;
}

/**
 * How strokes held to their things through a run of pictures. A case is one point in one picture. All is told in pixels
 * of a picture 720 pixels high, in which every mark of the limits counts.
 */
export interface Strays {
  /** How far a point was drawn from where it belongs. */
  readonly stray: Spread;
  /** How much that changed from one picture to the next. */
  readonly jump: Spread;
}

export interface Follower {
  /**
   * Takes in one picture. Its points come in the same order every time, and one that is not in the picture is missing.
   */
  picture(points: readonly (Point | undefined)[]): void;
  /** What all pictures up to now have shown. */
  strays(): Strays;
}

/**
 * A hand runs a little past a corner, or stops a little short of it. That is no straying, up to so many such pixels.
 */
const PAST = 1.4;

/**
 * Follows points of strokes from picture to picture. Beside its line a point strays by all that it lies off. Along its
 * line it strays by as much as it has slid since it was first seen, because there a stroke may begin where it likes,
 * and then has to stay. The points come in pixels of a picture whose short side is so many of them long.
 */
export function followStrokes(shortSide: number): Follower {
  const counted = limits.pictures.size.highPixels / shortSide;
  const [strays, jumps]: [number[], number[]] = [[], []];
  /** How far along its line each point lay off its place when it was first seen. */
  const first = new Map<number, number>();
  /** How far off its place each point was in the last picture. */
  let last: readonly (Spot | undefined)[] = [];
  return {
    picture(points) {
      last = points.map((point, nth) => {
        if (point === undefined || point.cause !== undefined) return undefined;
        const off: Spot = [
          (point.drawn[0] - point.place[0]) * counted,
          (point.drawn[1] - point.place[1]) * counted,
        ];
        const [along, beside] = turned(off, point.way);
        const start = first.get(nth) ?? Math.max(-PAST, Math.min(PAST, along));
        first.set(nth, start);
        strays.push(Math.hypot(along - start, beside));
        const before = last[nth];
        if (before) jumps.push(Math.hypot(off[0] - before[0], off[1] - before[1]));
        return off;
      });
    },
    strays: () => ({ stray: spreadOf(strays), jump: spreadOf(jumps) }),
  };
}

/** So many pictures wait for the chip at once, so that following a film takes seconds and not minutes. */
const AT_ONCE = 16;

/** Follows the strokes of a film through the pictures at some seconds of it. `trace` tells of one picture. */
export async function followFilm(
  trace: (seconds: number) => Promise<readonly (Point | undefined)[]>,
  seconds: readonly number[],
  shortSide: number,
): Promise<Strays> {
  const follower = followStrokes(shortSide);
  for (let at = 0; at < seconds.length; at += AT_ONCE) {
    const pictures = await Promise.all(seconds.slice(at, at + AT_ONCE).map((one) => trace(one)));
    for (const points of pictures) follower.picture(points);
  }
  return follower.strays();
}

/** A step as so much along a way, and so much beside it. */
function turned([x, y]: Spot, [a, b]: Spot): Spot {
  const length = Math.hypot(a, b) || 1;
  return [(x * a + y * b) / length, (y * a - x * b) / length];
}
