import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { asideAt, carrying, drawnFor, groundToSlide, type Hand, wayAt } from './hand.ts';
import { goOver, zoomTo } from './moves.ts';
import { carriedBy } from './over.ts';
import { sceneOf } from './scene.ts';
import { halvesOf } from './shares.ts';
import { standOf } from './stand.ts';
import { turned, type Vector } from './vectors.ts';
import { waysThrough } from './ways.ts';
import { goneFrom, softly } from './widths.ts';
import { leadsInto, overAnother } from './within.ts';

/*
 * A zoom at a spot of the picture, by decision note D-0217. In space it goes into the middle, as every zoom does. Over a
 * ground, what lies at that spot stays there. Close to a wall it comes to the middle on the way in, because what lies in the
 * middle is what opens.
 */

/** What a zoom is for. */
export interface Aim {
  /** The spot of the picture at which somebody zooms. */
  readonly at: Hand;
  /** What lay there once the zoom was all for that spot. It stays the same one until somebody points elsewhere. */
  readonly on?: PlaceOn;
  /** Whether the pointer has rested there since the ground was too far off to point at. Then it points at nothing. */
  readonly rests?: true;
}

/** A place on the ground of a body: the way there from the middle of its ball, along its own axes. */
interface PlaceOn {
  readonly of: Id;
  /** While the pin keeps its plate, the aim moves with it. A released pin keeps the original geographic point. */
  readonly sheet?: { readonly rides: string; readonly date: ExactDate; readonly rest: Vector };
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

/**
 * What a zoom in at a spot is for, from where a view stands. While the ground is too far off to point at a place on it, the
 * zoom is for nothing there. A pointer that then rests still points at nothing, however close the ground comes in front of
 * it. So the zoom goes on into the middle, until somebody points elsewhere.
 */
export function aimedFrom(known: Known, view: View, aim: Aim): Aim {
  const picture = standOf(known, view);
  if (!picture || aim.rests) return aim;
  const { frame, ground } = picture;
  const isNear = frame === 'ground' && ground && view.width < inFromRadii * ground.ball.radius;
  return isNear ? aim : { at: aim.at, rests: true };
}

const { inFromRadii, inToRadii, edgeDegrees, outFromRadii, outToRadii } = limits.pictures.pointer;
const { middleFromMetres, middleToMetres, halvingLeaves } = limits.pictures.pointer;

/**
 * A view after a zoom to another width at a spot of the picture, where that slides the ground under the eye. Nothing, where
 * the zoom goes into the middle like every other one: in space, beside a globe, and where a sample of matter opens.
 *
 * From then on the view is about the ground itself, as after a flight to a spot. What was chosen may lie far from there.
 *
 * Each share is the mean of those at both ends of the zoom. So close to the ground, who goes in and out again by the same
 * steps comes back to where they were, but for what has come to the middle.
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
  const leads = over((wide) => ledAt(wide / ball.radius, width < view.width));
  if (leads === 0) return undefined;

  const rides = view.chosen === body.id ? view.pin.rides : undefined;
  const carrier = carriedBy(rides, body, view.date);
  const held = on?.of === body.id && (!rides || on.sheet?.rides === rides) ? on : undefined;
  const rest = held?.sheet && held.sheet.rides === rides ? held.sheet.rest : undefined;
  const now = rest ? (carrier ? turned(rest, carrier.pole, carrier.degrees) : rest) : held?.way;
  const still = now && asideAt(picture, now) < 90 ? drawnFor(picture, now) : undefined;
  const isStill = still !== undefined && isInside(still, window);
  const [spot, way] = isStill ? [still, now] : [at, wayAt(picture, at)];
  if (!way) return undefined;
  const holds = leads * softly(goneFrom(90, edgeDegrees, asideAt(picture, way)));
  const ways = waysThrough(known, view, picture);
  const under = () => sceneOf(known, view, window)?.under();
  const slides = holds * (1 - leadsInto(known, view, window, { ways, under }));
  if (slides === 0) return undefined;
  const about = goOver(known, overAnother(view, ways), body.id);
  const wide = about && zoomTo(known, about, width);
  if (!wide) return undefined;
  const comes = over((width) => softly(goneFrom(middleFromMetres, middleToMetres, width)));
  const left = halvingLeaves ** (comes * Math.max(0, Math.log2(view.width / width)));
  const from: Hand = [slides * spot[0], slides * spot[1]];
  const target = isStill
    ? on
    : {
        of: body.id,
        way,
        ...(rides && {
          sheet: {
            rides,
            date: view.date,
            rest: carrier ? turned(way, carrier.pole, -carrier.degrees) : way,
          },
        }),
      };
  return {
    view: carrying(known, view, wide, [from, [left * from[0], left * from[1]]]),
    aim: { at, ...(target && (isStill || holds === 1) && { on: target }) },
  };
}

/**
 * How much of a zoom is for the spot, by how wide the view is in radii of the ball.
 *
 * On the way in it is all for that as soon as somebody can point at a place on the globe. On the way out it is so close to the
 * ground alone. Else the globe would turn away under the eye, and what somebody comes from would end at its edge.
 */
function ledAt(radii: number, isInward: boolean): number {
  return softly(
    isInward ? goneFrom(inFromRadii, inToRadii, radii) : goneFrom(outToRadii, outFromRadii, radii),
  );
}

/** Whether a spot lies in the picture. */
function isInside([right, up]: Hand, window: Window): boolean {
  const [aside, above] = halvesOf(window);
  return Math.abs(right) <= aside && Math.abs(up) <= above;
}
