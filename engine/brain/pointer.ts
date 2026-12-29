import type { Id } from '../../contract/names.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { carrying, drawnFor, groundToSlide, type Hand, wayAt } from './hand.ts';
import { goOver, zoomTo } from './moves.ts';
import { sceneOf } from './scene.ts';
import { halvesOf } from './shares.ts';
import { standOf } from './stand.ts';
import type { Vector } from './vectors.ts';
import { waysThrough } from './ways.ts';
import { goneFrom, softly } from './widths.ts';
import { leadsInto, overAnother } from './within.ts';

/*
 * A zoom at a spot of the picture, by decision note D-0217. In space it goes into the middle, as every zoom does. Over a
 * ground, what lies at that spot stays there. Close to a wall it comes to the middle on the way in, because what lies there
 * is what opens.
 */

/** What a zoom is for. */
export interface Aim {
  /** The spot of the picture at which somebody zooms. */
  readonly at: Hand;
  /** What lay there once the zoom was all for that spot. It stays the same one until somebody points elsewhere. */
  readonly on?: PlaceOn;
}

/** A place on the ground of a body: the way there from the middle of its ball, along its own axes. */
interface PlaceOn {
  readonly of: Id;
  readonly way: Vector;
}

/** A view after a zoom at a spot, and what the next one there is for. */
export interface Aimed {
  readonly view: View;
  readonly aim: Aim;
}

/** What a zoom at a spot is for. While somebody goes on at the same spot, it is what the last one was for. */
export function aimAt(at: Hand, before?: Aim): Aim {
  return before && before.at[0] === at[0] && before.at[1] === at[1] ? before : { at };
}

const { fromRadii, toRadii, middleFromMetres, middleToMetres, halvingLeaves } = limits.pictures.pointer;

/**
 * A view after a zoom to another width at a spot of the picture, where that slides the ground under the eye. Nothing, where
 * the zoom goes into the middle like every other one: in space, beside the globe, and where a sample of matter opens.
 *
 * From then on the view is about the ground itself, as after a flight to a spot. What was chosen may lie far from there.
 *
 * Each share is the mean of those at both ends of the zoom. So who goes in and out again by the same steps comes back to where
 * they were, but for what has come to the middle.
 */
export function zoomedAt(
  known: Known,
  view: View,
  width: number,
  window: Window,
  { at, on }: Aim,
): Aimed | undefined {
  const picture = standOf(known, view);
  const ground = picture && groundToSlide(view, picture);
  if (!picture || !ground || width === view.width) return undefined;
  const { ball, body } = ground;
  const over = (share: (width: number) => number) => (share(view.width) + share(width)) / 2;
  const leads = over((width) => softly(goneFrom(fromRadii * ball.radius, toRadii * ball.radius, width)));
  if (leads === 0) return undefined;
  const ways = waysThrough(known, view, picture);
  const under = () => sceneOf(known, view, window)?.under();
  const slides = leads * (1 - leadsInto(known, view, window, { ways, under }));
  if (slides === 0) return undefined;

  const still = on?.of === body.id ? drawnFor(picture, on.way) : undefined;
  const isStill = still !== undefined && isInside(still, window);
  const [spot, way] = isStill ? [still, on?.way] : [at, wayAt(picture, at)];
  const about = way && goOver(known, overAnother(view, ways), body.id);
  const wide = about && zoomTo(known, about, width);
  if (!wide) return undefined;
  const comes = over((width) => softly(goneFrom(middleFromMetres, middleToMetres, width)));
  const left = halvingLeaves ** (comes * Math.max(0, Math.log2(view.width / width)));
  const from: Hand = [slides * spot[0], slides * spot[1]];
  return {
    view: carrying(known, view, wide, [from, [left * from[0], left * from[1]]]),
    aim: { at, ...((isStill || leads === 1) && { on: { of: body.id, way } }) },
  };
}

/** Whether a spot lies in the picture. */
function isInside([right, up]: Hand, window: Window): boolean {
  const [aside, above] = halvesOf(window);
  return Math.abs(right) <= aside && Math.abs(up) <= above;
}
