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
 *
 * There is one north for a whole piece of ground. It is that of its middle, as it lies when its plate has turned by 0, and
 * the heading counts from there. The picture keeps to it anywhere over the piece, and on every date: it goes with the
 * plate. The north of the place under the eye is another one. A few metres from a pole it can lie any way at all, and on a
 * plate that has turned by 28 degrees it is 28 degrees off. Whoever counted from that would look at walls that the cook
 * has left out.
 */

/** How far the eye leans back close to the ground, in degrees from straight above. */
export const TILT = 45;

/** From which side the eye looks at a place on the ground. */
export interface Facing {
  /** The way on the ground that is up in the picture, in degrees from the north of the middle of the piece toward east. */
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

/** Where a piece of ground lies: the place of its thing, as a recipe gives it. */
export interface MiddleOfPiece {
  readonly middle: Pair;
}

/**
 * The axes of the picture anywhere over a piece of ground on a ball, along the axes of the ball. They are the same over
 * the whole piece, so this asks for its middle, and never for the place under the eye. They are told as they lie when the
 * plate of the piece has turned by 0. At any date the plate carries them along with the ground.
 */
export function axesOver({ middle }: MiddleOfPiece, facing: Facing): PictureAxes {
  const { east, north, up } = compassAt(middle);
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

/**
 * How near a piece of ground has to be for its heading to be up in the picture, in widths of the picture from its edge.
 * Up to the first it holds in full, because the picture can still show what stands there. From the second on north is up.
 */
export const HEADING_HOLDS = { to: 1.5, goneAt: 6 } as const;

/** Between two pieces of ground, up goes over from one heading to the other while they are as near to within so many widths. */
export const HEADINGS_MEET = 0.5;

/** The widest view, in radii of the body, in which the eye may lean. In any wider one the picture still has perspective. */
export const WIDEST_LEAN = 0.1;

/**
 * Where a recipe gives no widths, they follow from the radius of the body, where its ground is smallest. Once the eye has
 * leaned back, a width of more than about 0.29 of the radius would bring the edge of the globe into the picture.
 */
export function tiltingOf(radius: number): Tilting {
  return { from: WIDEST_LEAN * radius, to: 0.004 * radius };
}
