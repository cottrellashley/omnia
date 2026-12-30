import { type Sight, sightOf } from '../plan/eye.ts';
import { fillsPicture, isNear } from '../plan/near.ts';
import type { Plan } from '../plan/plan.ts';
import { seenIn } from '../shared/theme.ts';
import { areWallsClose } from '../stages/ground/buildings.ts';
import { isBallInCover, withCover } from '../stages/ground/cover.ts';
import { hasLaterLook } from '../stages/surface/surface.ts';

/*
 * What a plan asks for beside what draws a globe from space. Each of these has shaders of its own, which are built behind
 * the pictures. A picture waits for all that its plan asks for, so nothing is asked for here that it can do without.
 */

/** A ground close by, and what stands on it. */
export function asksForGround({ lands, stays }: Plan): boolean {
  return lands.length + stays.length > 0;
}

/** Trees, and all else that is there many times. */
export function asksForCrowds({ stays }: Plan): boolean {
  return stays.length > 0;
}

/** Walls so near that they show what stands out of them. */
export function asksForWalls({ stays, window: { quality } }: Plan): boolean {
  return areWallsClose(stays, [quality.across, quality.down]);
}

/** Stars, galaxies and all else that is strewn about in space. */
export function asksForSpace({ strewn, points, catalogue }: Plan): boolean {
  return strewn.length + points.length > 0 || catalogue !== undefined;
}

// A spray without knots draws nothing, including exactly at its endpoints.
export function asksForEjecta({ ejecta }: Plan): boolean {
  return ejecta?.some(({ knots }) => knots.length > 0) ?? false;
}

/** Rings round a planet. */
export function asksForRings({ rings = [] }: Plan): boolean {
  return rings.length > 0;
}

/** A body, or a layer on one, with a look that the first picture does without. */
export function asksForAllLooks(plan: Plan): boolean {
  return hasLaterLook(plan);
}

/**
 * A ball that the eye is so near to that its places are counted from the middle of the picture. One that lies under a
 * ground close by is drawn in another way.
 */
export function asksForNear(plan: Plan): boolean {
  const sight = sightIn(plan);
  return plan.things.some((seen) => {
    const isUnder = plan.lands.some(({ on }) => on === seen.thing);
    return seen.ball && isNear(seen, sight) && !(isUnder && fillsPicture(seen, sight));
  });
}

/** A ball that shows through what covers its ground. */
export function asksForThrough(plan: Plan): boolean {
  if (!asksForGround(plan)) return false;
  return isBallInCover(plan, withCover(plan, sightIn(plan)));
}

/** Something that is drawn in ink and colour. From space every theme shows the same. */
export function asksForPaint(plan: Plan): boolean {
  return seenIn('ink', sightIn(plan), plan).drawn > 0;
}

/** How the inner picture of a plan sees. */
function sightIn(plan: Plan): Sight {
  const { across, down } = plan.window.quality;
  return sightOf(plan, [across, down]);
}
