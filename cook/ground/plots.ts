import { tangent } from '../../contract/angles.ts';
import { USUAL_PITCH } from '../../contract/buildings.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Facing } from '../../contract/tilt.ts';
import type { Shaped, ShapedRoof } from '../../kit/templates/building/from-recipe.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';
import type { Plot } from './squares.ts';
import { INTO_THE_GROUND, type Reach, sightOf } from './standing.ts';

/** A corner is rounded to a step in a page, so a building may reach a little further than its recipe says, in metres. */
const ROUNDED = 0.1;

/** The box round the foot of a building: how far it reaches to the west, the east, the south and the north. */
export function boxOf(outline: readonly Offset[]): Reach {
  let [west, east] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
  let [south, north] = [west, east];
  for (const [toEast, toNorth] of outline) {
    west = Math.min(west, toEast);
    east = Math.max(east, toEast);
    south = Math.min(south, toNorth);
    north = Math.max(north, toNorth);
  }
  return [west, east, south, north];
}

/**
 * The plot of a building, out of its recipe alone. It is never smaller than what the building takes up once it is made,
 * and that is all that the cut of the ground asks for.
 */
export function plotsUnder(facing: Facing) {
  const { right, ahead, slope } = sightOf(facing);
  return (building: Shaped, roof: ShapedRoof, at: Offset, ground: number): Plot => {
    const [west, east, south, north] = boxOf(building.outline);
    const onGround: Reach = [west - ROUNDED, east + ROUNDED, south - ROUNDED, north + ROUNDED];
    const { from = 0, height } = building;
    const lowest = ground + (from > 0 ? from : 0 - INTO_THE_GROUND) - ROUNDED;
    const highest = ground + Math.max(from, height) + highestRoof(building, roof, onGround) + ROUNDED;
    const [toRight, toAhead] = [right, ahead].map(([x, y]) => {
      const [a, b, c, d] = [x * onGround[0], x * onGround[1], y * onGround[2], y * onGround[3]];
      return [Math.min(a, b) + Math.min(c, d), Math.max(a, b) + Math.max(c, d)] as const;
    }) as [readonly [number, number], readonly [number, number]];
    return {
      at,
      onGround,
      onSheet: [toRight[0], toRight[1], toAhead[0] + slope * lowest, toAhead[1] + slope * highest],
    };
  };
}

/**
 * Nothing on a roof lies higher than this over the walls. A slope may rise over all of the building, but not further. What
 * stands on a flat roof rises as high as the rules for that allow.
 */
function highestRoof({ roofHeight }: Shaped, roof: ShapedRoof, [west, east, south, north]: Reach): number {
  if (roof.shape === 'flat') return mostStandingOn(roof);
  const wide = Math.sqrt((east - west) ** 2 + (north - south) ** 2);
  const steep = Math.max(1, tangent(roof.pitch ?? USUAL_PITCH));
  return Math.max(1, roofHeight ?? wide * steep);
}
