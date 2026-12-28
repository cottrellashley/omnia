import type { Pair } from '../../contract/places.ts';
import type { StepDown } from '../../contract/way-down.ts';
import { divide, exactly, type Precise, precise, toNumber } from './precise.ts';
import { add, dot, scaled, subtract, turned, type Vector } from './vectors.ts';

/*
 * Where the samples of a way down lie in a picture, worked out in metres from the middle of the first one, with 80 digits.
 * So a sample that is as small as the smallest length is placed as surely as one that a hand can hold.
 */

const exact = (number: number): Precise => precise(exactly(number));
const place = ([x, y, z]: readonly [number, number, number]): Vector => [exact(x), exact(y), exact(z)];

/** Where the middle of each step lies. */
export function middlesOf(steps: readonly StepDown[]): Vector[] {
  let middle: Vector = [0n, 0n, 0n];
  return steps.map(({ next = [0, 0, 0] }) => {
    const own = middle;
    middle = add(middle, place(next));
    return own;
  });
}

/** How far the middle of the picture has gone from the middle of a step to where the next one lies. */
function gone({ reach, next }: StepDown, width: number, [from, to]: Pair): number {
  if (!next) return 0;
  const share = (Math.log(from * reach) - Math.log(width)) / Math.log(from / to);
  const within = Math.min(1, Math.max(0, share));
  return within * within * (3 - 2 * within);
}

/**
 * What lies in the middle of the picture. From far off that is the middle of the face of the first step. On the way in to
 * each step it goes from there, or from the middle of the step, to where the next one lies.
 */
export function lookedAt(steps: readonly StepDown[], width: number, slides: Pair): Vector {
  const [first] = steps;
  let at: Vector = [0n, 0n, 0n];
  for (const step of steps)
    at = add(at, scaled(place(step.next ?? [0, 0, 0]), exact(gone(step, width, slides))));
  if (!first?.top) return at;
  return add(at, scaled(place([0, 0, first.top]), exact(1 - gone(first, width, slides))));
}

/** The way to an eye that looks from some side, and its right and its up, along the axes that the side is told in. */
export function eyeFrom([longitude, latitude]: Pair): { right: Vector; up: Vector; toEye: Vector } {
  const turns = (degrees: number) => {
    const { over, under } = exactly(degrees);
    return { over, under: under * 360n };
  };
  // An eye over longitude 0 looks along x. Its right is y, and its up is z.
  const [x, y, z]: Vector[] = [place([1, 0, 0]), place([0, 1, 0]), place([0, 0, 1])];
  const raised = (way: Vector) => turned(way, y as Vector, turns(-latitude));
  const round = (way: Vector) => turned(way, z as Vector, turns(longitude));
  return { right: round(y as Vector), up: round(raised(z as Vector)), toEye: round(raised(x as Vector)) };
}

/** Where a place is seen, in widths to the right of the middle of the picture, above it, and toward the eye. */
export function seenAt(
  at: Vector,
  middle: Vector,
  { right, up, toEye }: ReturnType<typeof eyeFrom>,
  width: number,
): [number, number, number] {
  const way = subtract(at, middle);
  const inWidths = (along: Vector) => toNumber(divide(dot(way, along), exact(width)));
  return [inWidths(right), inWidths(up), inWidths(toEye)];
}
