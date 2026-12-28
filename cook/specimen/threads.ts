import type { Tangle, Thread } from '../../contract/forms.ts';
import type { Point } from '../../contract/places.ts';
import { chanceOf } from './chance.ts';
import { dot, lengthOf, minus, plus, times, wayOf } from './turns.ts';

/** One straight piece of a thread, with how far along the thread it starts and ends, in metres. */
export interface Stretch {
  readonly from: Point;
  readonly to: Point;
  readonly radius: number;
  readonly end: number;
  readonly along: readonly [start: number, end: number];
}

/** How many straight pieces a thread has between two of its places. */
const PIECES = 6;

/** A thread that runs smoothly through its places, cut into straight pieces. */
export function stretchesOf({ thread }: Thread): Stretch[] {
  const { through, radius, end = radius, closed } = thread;
  const all = closed ? [...through, through[0] as Point] : through;
  if (all.length === 2) return asStretches(all, radius, end);
  const last = all.length - 1;
  const at = (nth: number): Point => {
    if (closed) return through[(nth + through.length) % through.length] as Point;
    // Beyond its two ends a thread goes on as it came.
    if (nth < 0) return minus(times(all[0] as Point, 2), all[1] as Point);
    if (nth > last) return minus(times(all[last] as Point, 2), all[last - 1] as Point);
    return all[nth] as Point;
  };
  const places: Point[] = [all[0] as Point];
  for (let nth = 0; nth < last; nth += 1) {
    const [before, start, stop, after] = [at(nth - 1), at(nth), at(nth + 1), at(nth + 2)];
    for (let piece = 1; piece <= PIECES; piece += 1) {
      places.push(between(before, start, stop, after, piece / PIECES));
    }
  }
  return asStretches(places, radius, end);
}

/** A place on the smooth way from one place to the next. It leaves each as it goes from its neighbour to the other. */
function between(before: Point, start: Point, stop: Point, after: Point, gone: number): Point {
  const [square, cube] = [gone * gone, gone * gone * gone];
  const leaving = times(minus(stop, before), 0.5);
  const coming = times(minus(after, start), 0.5);
  return plus(
    plus(times(start, 2 * cube - 3 * square + 1), times(leaving, cube - 2 * square + gone)),
    plus(times(stop, 3 * square - 2 * cube), times(coming, cube - square)),
  );
}

function asStretches(places: readonly Point[], radius: number, end: number): Stretch[] {
  const steps = places.slice(1).map((to, nth) => lengthOf(minus(to, places[nth] as Point)));
  const whole = steps.reduce((sum, step) => sum + step, 0);
  let along = 0;
  return steps.map((step, nth) => {
    const [start, stop] = [along, along + step];
    along = stop;
    const thick = (gone: number) => radius + (end - radius) * (gone / whole);
    return {
      from: places[nth] as Point,
      to: places[nth + 1] as Point,
      radius: thick(start),
      end: thick(stop),
      along: [start, stop],
    };
  });
}

/** How many steps a tangle takes before it has turned away. */
const STEPS_A_BEND = 4;
/** The most straight pieces that a tangle is cut into. */
export const MOST_STEPS = 1_500;

/** A thread that wanders about in an egg. It turns a little at each step, and back inward where it comes to the side. */
export function tangled({ tangle }: Tangle): Stretch[] {
  const { within, long = within, length, bend, radius, seed } = tangle;
  const chance = chanceOf(seed);
  const step = Math.max(bend / STEPS_A_BEND, length / MOST_STEPS);
  const [level, up] = [within - radius, long - radius];
  /** How far out a place lies, where 1 is the side of the egg. */
  const outward = ([x, y, z]: Point): Point => [x / level, y / level, z / up];
  let place: Point = times(chance.inBall(), 0.7);
  place = [place[0] * level, place[1] * level, place[2] * up];
  let way = wayOf(plus(chance.inBall(), [0, 0, 1e-3]));
  let turning = chance.inBall();
  const places: Point[] = [place];
  for (let nth = 0; nth * step < length; nth += 1) {
    turning = plus(times(turning, 0.7), times(chance.inBall(), 0.9));
    let next = wayOf(plus(way, times(turning, (0.9 * step) / bend)));
    const out = outward(plus(place, times(next, step)));
    const far = lengthOf(out);
    if (far > 0.8) {
      // The nearer the side, the more of what leads outward is taken from the way.
      const side = wayOf([out[0] / level, out[1] / level, out[2] / up]);
      const pushed = Math.min(1, (far - 0.8) / 0.2);
      const outgoing = Math.max(0, dot(next, side));
      next = wayOf(plus(next, times(side, -(1 + 0.6 * pushed) * outgoing * pushed - 0.05 * pushed)));
    }
    place = plus(place, times(next, step));
    const over = lengthOf(outward(place));
    if (over > 1) place = times(place, 1 / over);
    way = next;
    places.push(place);
  }
  return asStretches(places, radius, radius);
}
