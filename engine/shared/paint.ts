import { ACROSS_WIND, COMES_AGAIN, PATTERNS, type PatternOfPaint } from '../../kit/looks/paint.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import type { Sight } from '../plan/eye.ts';
import type { Plan, Spot } from '../plan/plan.ts';

/*
 * Where the paint of ink and colour lies in a picture. Its patterns lie on the ground, so they move with it, and they are
 * a few pixels large on a globe that is thousands of kilometres across. So where the middle of the picture lies on them is
 * worked out here, in 64 bits. A shader adds only the little way from there to its own point.
 */

/** The words of 4 bytes that a pattern takes. */
const WORDS = 20;
const ALL = Object.values(PATTERNS);

export interface PaintOnChip {
  readonly numbers: GPUBufferBinding;
  /** Lays the paint on the ground of a plan. */
  take(plan: Plan, sight: Sight): void;
}

export function holdPaint(chip: Chip): PaintOnChip {
  const bytes = 4 * WORDS * ALL.length;
  const pool = makeBufferPool(chip, 'paint', { slots: 1, bytes, usage: GPUBufferUsage.UNIFORM });
  return {
    numbers: pool.at(0),
    take(plan, sight) {
      if (sight.drawn > 0) pool.write(0, paintOn(plan, sight));
    },
  };
}

/** The numbers of all patterns, as `Paint` of the kit holds them. */
export function paintOn({ centre, things, width }: Plan, { pixels }: Sight): Float32Array<ArrayBuffer> {
  const numbers = new Float32Array(WORDS * ALL.length);
  const under = things.find(({ thing, ball }) => thing === centre?.thing && ball);
  if (!under?.ball) return numbers;
  const { at, ball } = under;
  const middle = ball.axes.map((axis) => -dot(axis, at) * width) as unknown as Spot;
  for (const [which, pattern] of ALL.entries()) {
    const { step, begins }: PatternOfPaint = pattern;
    const octave = Math.log2(step * width);
    const smaller = 2 ** Math.floor(octave);
    /** Where the middle lies on it, for steps of so many metres. */
    const lies = (metres: number) => {
      return drawnOut(pattern, middle).map((along) => round(along / metres + begins));
    };
    const pixel = width / Math.min(...pixels) / smaller;
    // A row of the table says how far a step to the right, up, or toward the eye goes along the three axes.
    const turned = [0, 1, 2].flatMap((way) => {
      const along = ball.axes.map((axis) => axis[way]) as unknown as Spot;
      return [...drawnOut(pattern, along).map((part) => (part * width) / smaller), 0];
    });
    const gone = octave - Math.floor(octave);
    numbers.set([...turned, ...lies(smaller), gone, ...lies(2 * smaller), pixel], which * WORDS);
  }
  return numbers;
}

/** A way along the axes of the ground, pressed together as the pattern is there. */
function drawnOut({ drawnOut: by = [1, 1] }: PatternOfPaint, way: Spot): Spot {
  const over = (by[1] - by[0]) * dot(way, ACROSS_WIND);
  return [0, 1, 2].map((axis) => by[0] * at(way, axis) + over * at(ACROSS_WIND, axis)) as unknown as Spot;
}

/** The place on a brick that begins again: 0 or more, and less than its length. */
function round(steps: number): number {
  return ((steps % COMES_AGAIN) + COMES_AGAIN) % COMES_AGAIN;
}

function at(way: Spot, axis: number): number {
  return way[axis as 0 | 1 | 2];
}

function dot(a: Spot, b: Spot): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
