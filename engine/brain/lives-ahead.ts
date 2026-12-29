import { type StaysPage, secondsBetween } from '../../contract/lives.ts';
import { compareDates, type ExactDate, isDuring, rightBefore } from '../../contract/time/dates.ts';
import { isStill } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import type { Need, Stop } from '../plan/plan.ts';
import { paceOf } from './flow.ts';
import type { BallSeen } from './globe.ts';
import type { GroundOnBall } from './land.ts';
import { STEP } from './order.ts';
import { sunkFrom } from './rising.ts';
import { type Asked, standingOn, staysAsked } from './standing.ts';
import { pagesOn } from './stay-pages.ts';

/*
 * What to ask for next of all that stands on the ground, first things first.
 *
 * The pictures that come next are asked about before all else, whichever way the view goes, and with them one that lies a
 * second further on. Then come the pages for a drag, for the way out and for the way in. The last are those that lie beside the date. The pages of long lives serve
 * for long. So once those before and after them are here too, whoever moves the date asks for those of short lives alone.
 */

/** A picture that lies ahead, the balls in it, and the pieces of their ground that are seen from close by. */
export interface PictureAhead {
  readonly view: View;
  readonly balls: readonly BallSeen[];
  readonly grounds: readonly GroundOnBall[];
}

/** The pictures that lie ahead: after so many ms, and with a view that is so many times as wide. */
export interface PicturesAhead {
  after(ms: number): PictureAhead;
  wider(times: number): PictureAhead;
}

/**
 * How far ahead the pages of a zoom are asked for, in ms. On the way in all that stands on a ground comes out within one
 * second, and it lies in many small pages. So they are asked for while the eye is still high above it, in turn with the
 * tiles. The tiles of each picture then come a little later, and one that is late has a coarser one to stand in for it.
 * Nothing stands in for a house.
 */
const LONG_BEFORE = 8 * STEP;

/** While time runs, pages are asked for so many ms ahead as well. A new page of the directory leads on to others. */
const FURTHER_ON = [1_000, 2_000];

/** The pages to ask for next. As with the tiles of a map, the order may stop at a `pause` until the next picture. */
export function* nextStays(
  known: Known,
  window: Window,
  { after, wider }: PicturesAhead,
  isComing: (page: Need) => boolean,
): Generator<Need | Stop, void> {
  const met = new Set<PictureAhead>();
  const now = after(0);
  yield* missingFor(now);
  yield* missingFor(after(STEP));
  yield* missingFor(after(LONG_BEFORE));
  yield 'pause';
  yield* missingFor(after(2 * STEP));
  yield* missingFor(wider(2));
  yield 'breath';
  yield* missingOf(directoryOf(askedIn(wider(1 / 2))));
  yield 'pause';
  if (!isStill(paceOf(known, now.view))) for (const ms of FURTHER_ON) yield* missingFor(after(ms));
  else for (const standing of askedIn(now)) yield* missingOf(besideInTime(known, window, now.view, standing));

  function askedIn({ view, balls, grounds }: PictureAhead): readonly Asked[] {
    return staysAsked(known, view, window, balls, grounds);
  }

  /** What is not coming yet for a picture. In a view that stands still, more than one picture is the same. */
  function* missingFor(picture: PictureAhead): Generator<Need | 'breath', void> {
    if (met.has(picture)) return;
    met.add(picture);
    yield 'breath';
    const asked = askedIn(picture);
    yield* missingOf([...directoryOf(asked), ...asked.flatMap(({ pages }) => pages.map(needOf))]);
  }

  function* missingOf(needs: readonly Need[]): Generator<Need, void> {
    for (const need of needs) if (!isComing(need)) yield need;
  }
}

/** Every page of the directory that a picture asks for, whether it is held or not. */
function directoryOf(asked: readonly Pick<Asked, 'read' | 'missing'>[]): readonly Need[] {
  return asked.flatMap(({ read, missing }) => [...read, ...missing].map((directory) => ({ directory })));
}

function needOf({ page, bytes }: StaysPage): Need {
  return { stays: page, bytes };
}

/**
 * The pages that come after those of a date, and those that came before them, from the nearest on. Each of them lies no
 * further from the date than it serves. With them come the pages of the directory for the pieces of the dates before this
 * one and after it.
 */
function besideInTime(known: Known, window: Window, view: View, standing: Asked): readonly Need[] {
  const { date } = view;
  const { ball, lives, piece, made } = standing;
  // On a made ground every page serves all dates, and nobody knows yet what the next one is.
  if (made) return [];
  const isNear = (page: StaysPage) => {
    if (isDuring(date, page.dates) || sunkFrom(page, standing.seenFrom) === 1) return false;
    return gapTo(page, date) <= lengthOf(page);
  };
  const near = pagesOn(standing, ({ pages }) => pages.filter(isNear)).map(({ page }) => page);
  const pages = near.toSorted((a, b) => gapTo(a, date) - gapTo(b, date));
  const [here, next] = [lives.pieces.starts[piece], lives.pieces.starts[piece + 1]];
  const dates = [...(here && piece > 0 ? [rightBefore(here)] : []), ...(next ? [next] : [])];
  const beside = dates.flatMap((date) => {
    const all = standingOn(known, { ...view, date }, window, [ball]);
    return all.filter((one) => one.lives === lives);
  });
  return [...pages.map(needOf), ...directoryOf(beside)];
}

/** How many seconds lie between a date and the dates that a page serves. */
function gapTo({ dates: { from, to } }: StaysPage, date: ExactDate): number {
  return compareDates(date, from) < 0 ? secondsBetween(date, from) : secondsBetween(to, date);
}

function lengthOf({ dates: { from, to } }: StaysPage): number {
  return secondsBetween(from, to);
}
