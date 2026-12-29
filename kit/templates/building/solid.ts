import type { RoofShape } from '../../../contract/buildings.ts';
import type { Offset } from '../../../contract/plane.ts';
import type { Plan } from './polygon.ts';

/*
 * A building between its recipe and its picture.
 *
 * A page holds a solid in a few dozen bytes. The faces are made out of it twice, by one program: in the cook, which finds
 * out what the one angle never sees, and on the visitor's machine, which hands them to the chip. So both have to come to
 * the same faces, in the same order.
 *
 * Every length is in metres. A place in a solid is told to the east and to the north of the place of the building, and
 * up from the ground there.
 */
export interface Solid {
  readonly plan: Plan;
  /** Where its walls begin. One that stands on the ground begins at 0. */
  readonly from: number;
  /** How far the walls of one that stands on the ground go on into it, so that no gap opens where it falls away. */
  readonly foot: number;
  /** Where its walls end: at the foot of a roof that slopes, and at the top of the rim of a flat one. */
  readonly height: number;
  readonly roof: Roof;
  /** How high a floor is and how wide a window with the wall beside it. With 0 in one of them it has no windows. */
  readonly floor: number;
  readonly bay: number;
  /** A number from 0 to 255 that nothing else follows from. Whatever is set down by rule on this building goes by it. */
  readonly chance: number;
}

export interface Roof {
  readonly shape: RoofShape;
  /** How far its highest line lies over the walls. */
  readonly height: number;
  /**
   * The way that this line runs, in degrees from north toward east. A shed roof falls away to the right of whoever walks
   * along it that way.
   */
  readonly along: number;
  /** For a cut roof, how wide its level top is as a share of the plan, and how far that lies from the middle. Else 0. */
  readonly top: number;
  readonly leans: Offset;
  /**
   * Whether a gabled or a hipped roof goes round over the wings of a house that stands round one yard, with a ridge over
   * each of them. Else one roof lies over the whole house, and a yard is a hole in it.
   */
  readonly goesRound?: true;
  /** How high the rim round a flat roof stands over the roof, or 0. */
  readonly rim: number;
  /** How likely each of these stands on a flat roof that has room for it, from 0 to 1. */
  readonly lifts: number;
  readonly plant: number;
  readonly tanks: number;
}

/** A place on a solid: to the east, to the north, and up. */
export type Corner = readonly [east: number, north: number, up: number];

/** What a face of a building is, which says how it is drawn. */
const SORTS_ON_BUILDINGS = [
  /** A wall with windows, and one without any: a wall that a neighbour stands against, or one that is too short. */
  'wall',
  'bare wall',
  /** A flat roof, the rim round it, and a roof that slopes. */
  'deck',
  'rim',
  'slope',
  /** What stands on a roof. */
  'unit',
  'tank',
] as const;
export type SortOfFace = (typeof SORTS_ON_BUILDINGS)[number];

/** All sorts that the chip draws. The number of each is its place in this list. */
export const SORTS_OF_FACE = [
  ...SORTS_ON_BUILDINGS,
  /** A piece of steel or concrete in the frame of a bridge, painted in one colour. */
  'beam',
  /** Something long and thin, such as a cable. It is told by its two ends, and always shows the eye its full width. */
  'rod',
] as const;

/** A flat piece of the outside of a solid. */
export interface Face {
  readonly sort: SortOfFace;
  /**
   * Three corners or four, leftward as somebody sees them who stands outside. A wall begins at its foot on the left, so
   * the first and the second corner are its foot, and the third and the fourth its top.
   */
  readonly corners: readonly Corner[];
  /** For a wall: which edge of the plan it stands on, counted through the outline and then through the yards. */
  readonly edge?: number;
  /** For a flat roof as high as the top of its rim, on which the chip paints that rim. */
  readonly rim?: PaintedRim;
}

/** A low rim that has no faces of its own. */
export interface PaintedRim {
  /** How deep the roof lies inside it, in metres. */
  readonly high: number;
  /** Along which sides of the face it stands: 1 for the side that begins at the first corner, then 2, 4 and 8. */
  readonly sides: number;
}
