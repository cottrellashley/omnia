import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { RestsOn, WinterSeen, YearSeen } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { type GroundOnBall, groundsOn } from './land.ts';
import { type LooksAsked, looksAsked } from './looks.ts';
import { type MadeGrounds, madeGroundsOn } from './made-ground.ts';
import { landThere } from './on-land.ts';
import { atItsHour } from './racing.ts';
import { type Here, type PageInside, roundOf } from './round.ts';
import { halvesOf } from './shares.ts';
import { type Stand, standOf, toldNearer } from './stand.ts';
import { type Asked, staysAsked } from './standing.ts';
import { ballsCloseBy, ballsThatShow, ballsWithLooks, climatesAsked } from './things.ts';
import { type Under, underMiddle } from './under.ts';
import { type Along, waysThrough, waysUnder } from './ways.ts';
import { GROUND_JOIN, sizeOf } from './widths.ts';
import { iceOn, winterAt } from './winter.ts';
import { yearAt, yearsIn } from './year.ts';

/** What lies in a picture, before it is said how any of it is drawn. */
export interface Scene {
  /** How the picture stands. Where land lies in its middle, everything is counted from there. */
  readonly stand: Stand;
  /** The ways to what the picture is about, and to what was chosen before. */
  readonly ways: readonly [Along, ...Along[]];
  /** The ways to the places on the ground that have the middle of the picture in them. */
  readonly places: readonly Along[];
  /** What says where the line of sight comes to the land. The picture is told from there. */
  readonly toldBy: RestsOn;
  readonly here: readonly Here[];
  /** The balls in space with how far their light has come out. */
  readonly lights: readonly Here[];
  /** The pages with outsides that the picture asks for. */
  readonly pages: readonly PageInside[];
  /** On each of the ways, the narrowest thing that the view is close to. */
  readonly closest: readonly (Here | undefined)[];
  /** The balls whose maps are drawn from tiles, from the middle of the picture outward. */
  readonly balls: readonly BallSeen[];
  /** The pieces of their ground that are seen from close by, with those that are made by rules. */
  readonly grounds: readonly GroundOnBall[];
  /** What the made ones were worked out from. */
  readonly made: Omit<MadeGrounds, 'grounds'>;
  /** The pages with coarse looks on dates that the pages with outsides do not tell. */
  readonly looks: LooksAsked;
  /** The pages with the climates that the land on its balls shows. */
  readonly climates: readonly PageName[];
  /** What the picture asks for of all that stands on its balls. It is worked out when somebody first asks. */
  readonly standing: () => readonly Asked[];
  /** What lies under the middle of the picture, in the same way. */
  readonly under: () => Under;
  /** What the year does on the ground of one of its balls. */
  readonly yearOn: (ball: Id) => YearSeen | undefined;
  /** What the winter lays over the made ground of a ball. Nothing, where nothing is white. */
  readonly winterOn: (ball: Id) => WinterSeen | undefined;
}

/**
 * What lies in a picture, or nothing while it is not known where the chosen thing is.
 *
 * A view says how high its middle lies, and may not know of the hill that has come under it. Close by, the hill then stands
 * many widths before that middle. So the picture is told from where its line of sight comes to the ground. Nothing in it
 * moves by that, because a picture of the ground from close by has no depth. Decision note D-0227 gives the reasons.
 */
export function sceneOf(known: Known, view: View, window: Window): Scene | undefined {
  const found = standOf(known, view);
  if (!found) return undefined;
  const told = waysIn(known, view, atItsHour(found));
  const { nearer, restsOn: toldBy } = landThere(known, view, window, [...told.ways, ...told.places]);
  const { stand, ways, places } = nearer === 0 ? told : waysIn(known, view, toldNearer(told.stand, nearer));
  const { things: here, lights, pages } = roundOf(known, [...ways, ...places], view);
  const closest = ways.map((along) => closestOn(along, here));
  const halves = halvesOf(window);
  const balls = ballsCloseBy(here, stand, view.date, halves);
  const described = groundsOn(known, here, balls, stand.rounds);
  const made = madeGroundsOn(known, view, window, balls, described);
  const grounds = [...described, ...made.grounds];
  const showing = ballsThatShow(here, stand, halves);
  const looks = looksAsked(known, ballsWithLooks(showing), view);
  const climates = climatesAsked(showing, view);
  const standing = once(() => staysAsked(known, view, window, balls, grounds));
  const years = once(() => yearsIn(here, stand));
  const yearOn = (ball: Id) => {
    const year = years()(ball);
    return year && yearAt(year.north, year.season);
  };
  const winterOn = (ball: Id) => {
    const on = made.grounds.find((one) => one.ball.outside.id === ball);
    const [number, year] = [on?.made?.snow(), years()(ball)];
    return on && year && number !== undefined
      ? winterAt(year, number, iceOn(on.ball.outside, view.date))
      : undefined;
  };
  const under = once(() => underMiddle(known, view.date, { balls, grounds, asked: standing, yearOn }));
  return {
    stand,
    ways,
    places,
    toldBy,
    here,
    lights,
    pages,
    closest,
    balls,
    grounds,
    made,
    looks,
    climates,
    standing,
    under,
    yearOn,
    winterOn,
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
