import { sineAndCosine, tangent } from '../../../contract/angles.ts';
import {
  type Building,
  type RoofStyle,
  type Style,
  USUAL_PITCH,
  USUAL_TOP,
} from '../../../contract/buildings.ts';
import { degreesOf, type Offset } from '../../../contract/plane.ts';
import { boxOn, boxRound, type Plan, planOf, type Ring, STEP, toStep } from './polygon.ts';
import { type Wings, wingsOf } from './slopes.ts';
import type { Solid } from './solid.ts';

/** A solid, and where it stands on its piece of ground. */
export interface Placed {
  /** The place that everything in the solid is told from, near the middle of the building. It lies on a whole step. */
  readonly place: Offset;
  /** How high the ground lies there. */
  readonly ground: number;
  readonly solid: Solid;
}

/** What of a recipe says how a building is shaped. Its colours do not. */
export interface Shaped extends Omit<Building, 'style' | 'wallColour' | 'roofColour' | 'life' | 'whole'> {
  /** Whether a gabled or a hipped roof goes round over its wings, if it stands round one yard. No recipe says this yet. */
  readonly roofGoesRound?: boolean;
}

/** What of a style does. */
export interface ShapedStyle extends Pick<Style, 'floor' | 'bay'> {
  readonly roof: ShapedRoof;
}

export type ShapedRoof = Omit<RoofStyle, 'look' | 'material' | 'state' | 'colour'>;

/** How many ways a roof can run in a page. */
export const WAYS = 65_536;

/** How far the foot of a building goes on into the ground at least, and in what steps it does. */
const FOOT = 1;
export const FOOT_STEP = 1 / 4;
const DEEPEST = 255 * FOOT_STEP;

/** The highest and the least number for chance, and for how likely something is, that one byte holds. */
export const MOST = 255;

/**
 * Makes the solid of a building out of its recipe. Every number in it is rounded to what a page can hold. So the cook and
 * whoever reads the page work with the same numbers, and come to the same faces.
 *
 * There is no solid for a building that is too small to see.
 */
export function solidOf(
  building: Shaped,
  style: ShapedStyle,
  groundAt: (place: Offset) => number,
): Placed | undefined {
  const { outline, yards = [] } = building;
  const place = middleOf(outline);
  const toldFrom = (ring: Ring) => ring.map(([x, y]): Offset => [x - place[0], y - place[1]]);
  const plan = planOf(toldFrom(outline), yards.map(toldFrom));
  if (!plan) return undefined;
  const ground = groundAt(place);
  const falls = ground - Math.min(...outline.map(groundAt));
  return { place, ground, solid: solidOn(plan, building, style, { falls, chance: chanceAt(place) }) };
}

/** What a solid takes from the place that it stands at. */
export interface Standing {
  /** How far the ground falls away from there under the lowest of its corners, in metres. */
  readonly falls: number;
  /** From 0 to 255. */
  readonly chance: number;
}

/** The solid of a building over a plan that is told from its place already. */
export function solidOn(
  plan: Plan,
  building: Shaped,
  style: ShapedStyle,
  { falls, chance }: Standing,
): Solid {
  const { from = 0 } = building;
  const foot = Math.ceil((Math.max(0, falls) + FOOT) / FOOT_STEP) * FOOT_STEP;
  const { roof } = style;
  const wings = wingsUnder(building, roof, plan);
  const { height, along } = lineOfRoof(building, roof, wings);
  const share = (likely = 0) => Math.round(likely * MOST) / MOST;
  const atLeastAStep = (length: number) => Math.max(STEP, toStep(length));
  const begins = from > 0 ? atLeastAStep(from) : 0;
  const upToAByte = (length = 0) => Math.min(MOST * STEP, toStep(length));
  const isCut = roof.shape === 'cut';
  const { roofTop = USUAL_TOP, leans = [0, 0] } = building;
  return {
    plan,
    from: begins,
    foot: begins > 0 ? 0 : Math.min(DEEPEST, foot),
    height: Math.max(begins + STEP, toStep(building.height)),
    roof: {
      shape: roof.shape,
      height: roof.shape === 'flat' ? 0 : atLeastAStep(height),
      along: roof.shape === 'flat' ? 0 : ((Math.round((along / 360) * WAYS) % WAYS) * 360) / WAYS,
      // A page tells neither all of the plan nor nothing of it as the top of a roof that is cut.
      top: isCut ? Math.min(MOST - 1, Math.max(1, Math.round(roofTop * MOST))) / MOST : 0,
      leans: isCut ? [toStep(leans[0]), toStep(leans[1])] : [0, 0],
      ...(wings && { goesRound: true }),
      rim: upToAByte(roof.rim),
      lifts: share(roof.lifts),
      plant: share(roof.plant),
      tanks: share(roof.tanks),
    },
    floor: upToAByte(style.floor),
    bay: upToAByte(style.bay),
    chance,
  };
}

/** The middle of the box round a line, on a whole step. */
export function middleOf(outline: Ring): Offset {
  const between = (all: readonly number[]) => toStep((Math.min(...all) + Math.max(...all)) / 2);
  return [between(outline.map(([east]) => east)), between(outline.map(([, north]) => north))];
}

/** Two buildings at two places differ in what stands on them, and one building is the same on every day. */
function chanceAt([east, north]: Offset): number {
  const [x, y] = [east / STEP, north / STEP].map((steps) => ((steps % 65_521) + 65_521) % 65_521);
  return ((((x as number) * 7919 + (y as number) * 104_729) % 65_521) * 31) % 256;
}

/** The wings that a roof goes round over, or nothing where one roof lies over the whole building. */
function wingsUnder(
  { roofGoesRound }: Shaped,
  { shape }: ShapedRoof,
  plan: Plan | undefined,
): Wings | undefined {
  return roofGoesRound && plan && (shape === 'gabled' || shape === 'hipped') ? wingsOf(plan) : undefined;
}

/**
 * How high the highest line of a roof lies over the walls, and the way that it runs, in degrees from north toward east.
 * Whoever has the wings of the building already may hand them in.
 */
export function lineOfRoof(
  building: Shaped,
  roof: ShapedRoof,
  wings = wingsUnder(
    building,
    roof,
    building.roofGoesRound ? planOf(building.outline, building.yards) : undefined,
  ),
): { height: number; along: number } {
  const { outline, roofHeight } = building;
  if (roof.shape === 'flat') return { height: 0, along: 0 };
  const along = building.along ?? longerWayOf(outline);
  if (roofHeight !== undefined) return { height: roofHeight, along };
  if (wings) return { height: wings.half * tangent(roof.pitch ?? USUAL_PITCH), along };
  const { wide } = boxOn(outline, sineAndCosine(along));
  if (roof.shape === 'dome') return { height: wide, along };
  const across = roof.shape === 'shed' ? 2 * wide : wide;
  // A slope that ends at a level top has only a part of the way to go.
  const share = roof.shape === 'cut' ? 1 - (building.roofTop ?? USUAL_TOP) : 1;
  return { height: share * across * tangent(roof.pitch ?? USUAL_PITCH), along };
}

/** The longer way of the least box round a line, in degrees from north toward east. */
function longerWayOf(outline: Ring): number {
  const [east, north] = boxRound(outline).along;
  const angle = degreesOf(east, north);
  return angle < 0 ? angle + 360 : angle;
}
