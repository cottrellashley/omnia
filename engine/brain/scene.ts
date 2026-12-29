import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { RestsOn } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { type GroundOnBall, groundsOn } from './land.ts';
import { type LooksAsked, looksAsked } from './looks.ts';
import { landThere } from './on-land.ts';
import { atItsHour } from './racing.ts';
import { type Here, type PageInside, roundOf } from './round.ts';
import { halvesOf } from './shares.ts';
import { nearerBy, type Stand, standOf } from './stand.ts';
import { type Asked, staysAsked } from './standing.ts';
import { ballsCloseBy, ballsWithLooks } from './things.ts';
import { type Under, underMiddle } from './under.ts';
import { type Along, waysThrough, waysUnder } from './ways.ts';
import { GROUND_JOIN, sizeOf } from './widths.ts';

/** What lies in a picture, before it is said how any of it is drawn. */
export interface Scene {
  /** How the picture stands. Where land lies in its middle, everything is counted from there. */
  readonly stand: Stand;
  /** The ways to what the picture is about, and to what was chosen before. */
  readonly ways: readonly [Along, ...Along[]];
  /** The ways to the places on the ground that have the middle of the picture in them. */
  readonly places: readonly Along[];
  /** What says how high the land lies in the middle of the picture. */
  readonly restsOn: RestsOn;
  readonly here: readonly Here[];
  /** The balls in space with how far their light has come out. */
  readonly lights: readonly Here[];
  /** The pages with outsides that the picture asks for. */
  readonly pages: readonly PageInside[];
  /** On each of the ways, the narrowest thing that the view is close to. */
  readonly closest: readonly (Here | undefined)[];
  /** The balls whose maps are drawn from tiles, from the middle of the picture outward. */
  readonly balls: readonly BallSeen[];
  /** The pieces of their ground that are seen from close by. */
  readonly grounds: readonly GroundOnBall[];
  /** The pages with coarse looks on dates that the pages with outsides do not tell. */
  readonly looks: LooksAsked;
  /** What the picture asks for of all that stands on its balls. It is worked out when somebody first asks. */
  readonly standing: () => readonly Asked[];
  /** What lies under the middle of the picture, in the same way. */
  readonly under: () => Under;
}

/** What lies in a picture, or nothing while it is not known where the chosen thing is. */
export function sceneOf(known: Known, view: View, window: Window): Scene | undefined {
  const found = standOf(known, view);
  if (!found) return undefined;
  const told = waysIn(known, view, atItsHour(found));
  const land = landThere(known, [...told.ways, ...told.places], view.date);
  const isTold = land.nearer === 0;
  const { stand, ways, places } = isTold ? told : waysIn(known, view, nearerBy(told.stand, land.nearer));
  const { things: here, lights, pages } = roundOf(known, [...ways, ...places], view);
  const closest = ways.map((along) => closestOn(along, here));
  const halves = halvesOf(window);
  const balls = ballsCloseBy(here, stand, view.date, halves);
  const grounds = groundsOn(known, here, balls, stand.rounds);
  const looks = looksAsked(known, ballsWithLooks(here, stand, halves), view);
  const standing = once(() => staysAsked(known, view, window, balls));
  const under = once(() => underMiddle(known, view.date, grounds, standing));
  const { restsOn } = land;
  return {
    stand,
    ways,
    places,
    restsOn,
    here,
    lights,
    pages,
    closest,
    balls,
    grounds,
    looks,
    standing,
    under,
  };
}

/** A picture with the ways that it is told along. */
function waysIn(known: Known, view: View, stand: Stand): Pick<Scene, 'stand' | 'ways' | 'places'> {
  const ways = waysThrough(known, view, stand);
  return { stand, ways, places: waysUnder(known, ways, view.date) };
}

/** Works something out when it is first asked for, and then never again. */
function once<Answer>(find: () => Answer): () => Answer {
  let found: { readonly answer: Answer } | undefined;
  return () => {
    found ??= { answer: find() };
    return found.answer;
  };
}

/** The narrowest thing on a way that the view is close to. What lies in it fills the picture, or goes beyond that. */
function closestOn(along: Along, here: readonly Here[]): Here | undefined {
  return here.findLast((thing) => {
    return thing.along === along && thing.width < GROUND_JOIN * sizeOf(thing.outside);
  });
}
