import { dot } from '../../contract/directions.ts';
import {
  firstStepFrom,
  middleOf,
  STEPS_ACROSS,
  type StaysPage,
  secondsBetween,
  sunkAt,
} from '../../contract/lives.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { type Direction, directionIn, FACES, type Face, type Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Known, StaysHeld } from '../plan/known.ts';
import type { Near, Need, RestsOn, Spot, StaysPageSeen, StaysSeen } from '../plan/plan.ts';
import type { BallSeen } from './globe.ts';
import { type Asked, staysAsked } from './standing.ts';
import type { Sight } from './tiles.ts';
import { into, outOf, plain, plus, times } from './vectors.ts';

/* What a plan says of all that stands on the ground and comes and goes. `standing.ts` finds the pages that hold it. */

/** What stands on the ground in a picture, with what it is read from. */
export interface StaysRead {
  readonly stays: readonly StaysSeen[];
  readonly restsOn: RestsOn;
  /** What is not held of all that the picture asks for. */
  readonly needs: readonly Need[];
}

export function staysRead(known: Known, view: View, window: Window, balls: readonly BallSeen[]): StaysRead {
  const asked = staysAsked(known, view, window, balls);
  const pages = asked.flatMap((one) => one.pages);
  return {
    stays: asked.flatMap((one) => staysSeen(known, view.date, one)),
    restsOn: {
      directory: asked.flatMap(({ read }) => read),
      pages: pages.filter(({ page }) => known.stays(page)).map(({ page }) => page),
    },
    needs: [
      ...asked.flatMap(({ missing }) => missing.map((directory) => ({ directory }))),
      ...pages.filter(({ page }) => !known.stays(page)).map(({ page, bytes }) => ({ stays: page, bytes })),
    ],
  };
}

/** What stands on one plate, out of the pages that are held. Where none of them is, there is nothing to draw. */
function staysSeen(known: Known, date: ExactDate, asked: Asked): readonly StaysSeen[] {
  const { ball, lives, sight, metre, risen, seenFrom, shortest } = asked;
  const pages = asked.pages.flatMap((page) => {
    const held = known.stays(page.page);
    return held ? [pageSeen(page, held, asked, date)] : [];
  });
  if (pages.length === 0) return [];
  return [
    {
      of: ball.outside.id,
      ...(lives.plate !== NO_PLATE && { plate: lives.plate }),
      gone: ball.gone,
      axes: sight.axes,
      metre,
      risen,
      comesOut: seenFrom * metre,
      least: firstStepFrom(seenFrom),
      shortest,
      pages,
    },
  ];
}

/** How a page lies in the picture, and which of its dates have passed. */
function pageSeen(
  { page, tile, standsFor }: StaysPage,
  { header, stays: { dates } }: StaysHeld,
  { sight, metre, risen, seenFrom }: Asked,
  date: ExactDate,
): StaysPageSeen {
  const radius = sight.radius + header.base * metre * risen;
  return {
    page,
    many: header.entries,
    tile,
    radius,
    reached: notchAt(dates, date),
    now: secondsBetween(middleOf(dates), date),
    sunk: standsFor === undefined ? 0 : sunkAt(standsFor, seenFrom),
    near: nearest(tile, sight, radius, STEPS_ACROSS, STEPS_ACROSS - 1),
  };
}

/**
 * The place in a tile that lies nearest to the middle of the picture, on the ball at some height. It is told in steps, of
 * which the tile has so many both ways, and `last` is the last that counts.
 */
export function nearest(tile: Tile, sight: Sight, height: number, steps: number, last = steps): Near {
  const [across, up] = (underMiddle(tile, sight) ?? [0.5, 0.5]).map((share) => {
    return Math.round(Math.min(1, Math.max(0, share)) * last);
  }) as [number, number];
  const way = directionIn(tile, across / steps, up / steps);
  return { across, up, at: plain(plus(sight.at, times(height, outOf(sight.axes, way)))) as Spot };
}

/**
 * Where in a tile the ground under the middle of the picture lies, in shares of the tile from its left and its bottom.
 * They are less than 0 or more than 1 where it lies beside the tile. There is no such place where the ball lies beside
 * the middle, or where the face of the tile looks the other way.
 */
function underMiddle(
  { face, level, x, y }: Tile,
  { axes, at: [right, up], radius }: Sight,
): readonly [across: number, up: number] | undefined {
  const rest = radius * radius - right * right - up * up;
  if (rest < 0) return undefined;
  const way = into(axes, [-right, -up, Math.sqrt(rest)]);
  const { middle, right: aside, up: above } = FACES[face] as Face;
  const toward = dot(way, middle);
  if (toward <= 0) return undefined;
  const share = (side: Direction) => (Math.atan2(dot(way, side), toward) / (Math.PI / 2) + 0.5) * 2 ** level;
  return [share(aside) - x, share(above) - y];
}
