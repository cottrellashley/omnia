import type { Style } from '../../contract/buildings.ts';
import type { Ground } from '../../contract/ground.ts';
import { apartAt } from '../../contract/heights.ts';
import type { Offset } from '../../contract/plane.ts';
import { pixelAt } from '../../contract/tiles.ts';
import { lineOfRoof } from '../../kit/templates/building/from-recipe.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';

/* How high a piece of ground lies, worked out at one place at a time from what its recipe says. */

/** The outer part of a ground, on every side, over which it goes over to the ball: a tenth of its width. */
const EDGE = 0.1;

/** The finest tiles of a ground hold at least so many heights over that part. */
const OVER_THE_EDGE = 6;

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

/**
 * Nothing on a piece of ground reaches higher than this, in metres over the ball, on any date: the ground itself, and on
 * top of that the tallest building. How far a roof rises, and how far what may stand on one, is for the template to say.
 */
export function highestOn(ground: Ground, flat: number, radius: number): number {
  const tops = ground.buildings.map((building) => {
    const { roof } = ground.styles.find(({ name }) => name === building.style) as Style;
    return building.height + lineOfRoof(building, roof).height + mostStandingOn(roof);
  });
  return highestDrawn(ground, flat, radius) + Math.max(0, ...tops);
}

/**
 * How high the ground itself can lie as its finest tiles draw it. They hold its height at even steps, in whole millimetres.
 * The steps are no longer than those of the recipe, and halve from one level to the next.
 */
function highestDrawn(ground: Ground, flat: number, radius: number): number {
  const { across, heights } = ground;
  const longest = Math.min(heights?.apart ?? across, (across * EDGE) / OVER_THE_EDGE);
  let level = 0;
  while (apartAt(radius, level) > longest) level += 1;
  // What is nowhere half a pixel high is drawn as level as the ball.
  const all = heights?.rows.flat() ?? [flat];
  const most = all.reduce((most, one) => Math.max(most, Math.abs(one)), 0);
  if (most < pixelAt(radius, level) / 2) return 0;
  const apart = apartAt(radius, level);
  // A few steps past the edge, so that every height lies among sixteen.
  const reach = Math.ceil(across / 2 / apart) + 4;
  const steps = Array.from({ length: 2 * reach + 1 }, (_, at) => (at - reach) * apart);
  const rows = steps.map((north) => {
    return steps.map((east) => Math.round(heightOf(ground, flat, [east, north]) * 1000) / 1000);
  });
  let highest = 0;
  for (let row = 0; row + 4 <= steps.length; row += 1) {
    for (let column = 0; column + 4 <= steps.length; column += 1) {
      const sixteen = rows.slice(row, row + 4).flatMap((held) => held.slice(column, column + 4));
      const [least, most] = [Math.min(...sixteen), Math.max(...sixteen)];
      highest = Math.max(highest, most + RISES * (most - least));
    }
  }
  return highest;
}

/**
 * How far the ground can rise over the highest of sixteen heights, as a share of how far that lies over the least of them.
 * The curve between the middle four goes up with those and with the four in the corners, and down with the other eight. So
 * it rises most half-way between the four, where the first eight are the highest and the others the least.
 */
const RISES =
  between(
    {
      apart: 1,
      rows: [
        [1, 0, 0, 1],
        [0, 1, 1, 0],
        [0, 1, 1, 0],
        [1, 0, 0, 1],
      ],
    },
    [0, 0],
  ) - 1;
