import type { Ground } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';

/* How high a piece of ground lies, worked out at one place at a time from what its recipe says. */

/** The outer part of a ground, on every side, over which it goes over to the ball: a tenth of its width. */
const EDGE = 0.1;

/**
 * How high the ground lies at a place on its flat sheet, in metres over the ball. `flat` is the height of its thing, at
 * which it lies where the recipe gives no heights.
 */
export function heightOf({ across, heights }: Ground, flat: number, [east, north]: Offset): number {
  const inward = (across / 2 - Math.hypot(east, north)) / (across * EDGE);
  const share = Math.min(1, Math.max(0, inward));
  // It leaves the ball level, and comes level to where the ground lies as the recipe says.
  const risen = (1 - Math.cos(Math.PI * share)) / 2;
  const smooth = 3 * share ** 2 - 2 * share ** 3;
  // Any curve that does so will do. That of the engine is a cubic, and lies this near to a turn of a wheel.
  if (Math.abs(risen - smooth) > 0.02) throw new Error('This is not how a ground goes over to the ball.');
  return smooth * (heights ? between(heights, [east, north]) : flat);
}

/**
 * The height between those of the recipe. Along each row and then across the rows it runs from one height to the next,
 * and passes each with the slope that lies between its two neighbours.
 */
function between({ apart, rows }: NonNullable<Ground['heights']>, [east, north]: Offset): number {
  const down = (rows.length - 1) / 2 - north / apart;
  return along(down, rows.length, (row) => {
    const held = rows[row] as readonly number[];
    return along((held.length - 1) / 2 + east / apart, held.length, (column) => held[column] as number);
  });
}

function along(place: number, count: number, read: (at: number) => number): number {
  const at = (number: number) => read(Math.min(count - 1, Math.max(0, number)));
  const [one, share] = [Math.floor(place), place - Math.floor(place)];
  const slope = (number: number) => (at(number + 1) - at(number - 1)) / 2;
  const rise = at(one + 1) - at(one);
  // The cubic that has these two heights and these two slopes.
  const [a, b] = [slope(one) + slope(one + 1) - 2 * rise, 3 * rise - 2 * slope(one) - slope(one + 1)];
  return ((a * share + b) * share + slope(one)) * share + at(one);
}

/**
 * The mean of the ground round a place, as far as a reach each way. What lies near counts for more: it falls off evenly,
 * from all in the middle to nothing at the reach.
 */
export function meanOf(ground: Ground, flat: number, [east, north]: Offset, reach: number): number {
  const steps = 24;
  let [sum, weights] = [0, 0];
  for (let i = 0.5 - steps; i < steps; i += 1) {
    for (let j = 0.5 - steps; j < steps; j += 1) {
      const weight = (1 - Math.abs(i) / steps) * (1 - Math.abs(j) / steps);
      const at: Offset = [east + (i / steps) * reach, north + (j / steps) * reach];
      sum += weight * heightOf(ground, flat, at);
      weights += weight;
    }
  }
  return sum / weights;
}
