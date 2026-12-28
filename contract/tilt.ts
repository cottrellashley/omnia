import { sineAndCosine } from './angles.ts';
import type { Pair } from './places.ts';
import { compassAt, type Offset } from './plane.ts';
import type { Direction } from './tiles.ts';

/*
 * The one angle that everything near the ground is seen from.
 *
 * From far away the eye looks straight down. On the way in it leans back, until it looks down at 45 degrees, and from
 * there on it never leans any further. Which way on the ground is up in the picture is the heading. It holds for a whole
 * piece of ground, and nobody can turn it by hand.
 *
 * So what stands on the ground shows one side for ever. The cook leaves out whatever that side hides, and the engine
 * draws what is left. Both take the angle from here.
 */

/** How far the eye leans back close to the ground, in degrees from straight above. */
export const TILT = 45;

/** From which side the eye looks at a place on the ground. */
export interface Facing {
  /** The way on the ground that is up in the picture, in degrees from north toward east. */
  readonly heading: number;
  /** How far the eye leans back: 0 from afar, and `TILT` close in. */
  readonly tilt: number;
}

/** The axes of a picture: to the right, up, and toward the eye. Each is 1 long, and they lie at right angles. */
export interface PictureAxes {
  readonly right: Direction;
  readonly up: Direction;
  readonly toward: Direction;
}

/** The axes of the picture over a place on a ball, along the axes of the ball. */
export function axesOver(place: Pair, facing: Facing): PictureAxes {
  const { east, north, up } = compassAt(place);
  const along = ([e, n, u]: Direction): Direction => {
    const sum = (axis: 0 | 1 | 2) => e * east[axis] + n * north[axis] + u * up[axis];
    return [sum(0), sum(1), sum(2)];
  };
  const axes = axesOnGround(facing);
  return { right: along(axes.right), up: along(axes.up), toward: along(axes.toward) };
}

/** The same axes over a flat piece of ground, each as how far it goes to the east, to the north and up from the ground. */
export function axesOnGround({ heading, tilt }: Facing): PictureAxes {
  const [east, north] = awayFromEye(heading);
  const [lean, over] = sineAndCosine(tilt);
  return {
    right: [north, 0 - east, 0],
    up: [over * east, over * north, lean],
    toward: [0 - lean * east, 0 - lean * north, over],
  };
}

/** The way on the ground that goes up in the picture, and away from the eye. It is 1 long. */
export function awayFromEye(heading: number): Offset {
  const [east, north] = sineAndCosine(heading);
  return [east, north];
}

/** The two widths between which the eye leans back: at the first it still looks straight down, and at the second it is done. */
export interface Tilting {
  readonly from: number;
  readonly to: number;
}

/** The widest view, in radii of the body, in which the eye may lean. In any wider one the picture still has perspective. */
export const WIDEST_LEAN = 0.1;

/**
 * Where a recipe gives no widths, they follow from the radius of the body. Once the eye has leaned back, a width of more
 * than about 0.29 of the radius would bring the edge of the globe into the picture.
 */
export function tiltingOf(radius: number): Tilting {
  return { from: WIDEST_LEAN * radius, to: 0.004 * radius };
}
