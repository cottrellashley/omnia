import { firstStepFrom, middleOf, STEPS_ACROSS, secondsBetween } from '../../contract/lives.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { directionIn, type Tile } from '../../contract/tiles.ts';
import { type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { Known, StaysHeld } from '../plan/known.ts';
import type { Near, Need, RestsOn, Spot, StaysPageSeen, StaysSeen } from '../plan/plan.ts';
import type { Asked, PageAsked } from './standing.ts';
import { placeIn, type Sight } from './tiles.ts';
import { into, outOf, plain, plus, times } from './vectors.ts';

/* What a plan says of all that stands on the ground and comes and goes. `standing.ts` finds the pages that hold it. */

/** What stands on the ground in a picture, with what it is read from. */
export interface StaysRead {
  readonly stays: readonly StaysSeen[];
  readonly restsOn: RestsOn;
  /** What is not held of all that the picture asks for. */
  readonly needs: readonly Need[];
  /** Whether anything of it is still rising out of the ground because it came late, or sinking for such a one. */
  readonly isComingOut: boolean;
}

/** `asked` is what the picture asks for of all that stands on its balls. */
export function staysRead(known: Known, date: ExactDate, asked: readonly Asked[]): StaysRead {
  const pages = asked.flatMap((one) => one.pages);
  return {
    stays: asked.flatMap((one) => staysSeen(known, date, one)),
    restsOn: {
      directory: asked.flatMap(({ read }) => read),
      pages: pages.filter(({ page }) => known.stays(page)).map(({ page }) => page),
    },
    needs: [
      ...asked.flatMap(({ missing }) => missing.map((directory) => ({ directory }))),
      ...pages.filter(({ page }) => !known.stays(page)).map(({ page, bytes }) => ({ stays: page, bytes })),
    ],
    isComingOut: pages.some(({ isMoving }) => isMoving),
  };
}

/** What stands on one plate, out of the pages that are held. Where none of them is, there is nothing to draw. */
function staysSeen(known: Known, date: ExactDate, asked: Asked): readonly StaysSeen[] {
  const { ball, lives, sight, metre, risen, shortest } = asked;
  const hasBoth =
    asked.beside !== undefined &&
    asked.missing.length === 0 &&
    asked.pages.every((page) => known.stays(page.page) !== undefined);
  const pages = asked.pages.flatMap((page) => {
    const held = known.stays(page.page);
    return held ? [pageSeen(page, held, asked, date, hasBoth)] : [];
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
      shortest,
      pages,
    },
  ];
}

/** How a page lies in the picture, and which of its dates have passed. */
function pageSeen(
  { page, tile, seenFrom, sunk, standsFor, gone, instead, isBeneath, dates: serves }: PageAsked,
  { header, stays: { dates } }: StaysHeld,
  { sight, metre, risen, beside }: Asked,
  date: ExactDate,
  hasBoth: boolean,
): StaysPageSeen {
  const radius = sight.radius + header.base * metre * risen;
  // Even a borrowed page knows the exact starts and ends. Keep the same date for presence and for construction.
  return {
    page,
    many: header.entries,
    tile,
    radius,
    comesOut: seenFrom * metre,
    least: firstStepFrom(seenFrom),
    reached: beside && !instead && !isDuring(date, serves) ? -1 : notchAt(dates, date),
    ...(hasBoth &&
      beside &&
      !instead && {
        beside: {
          reached: isDuring(beside.date, serves) ? notchAt(dates, beside.date) : -1,
          share: beside.earlier ? -beside.share : beside.share,
        },
      }),
    now: secondsBetween(middleOf(dates), date),
    sunk,
    ...(standsFor !== undefined && { standsFor }),
    ...(gone !== undefined && { gone }),
    ...(instead && { instead }),
    ...(isBeneath && { isBeneath }),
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

/** Where in a tile the ground under the middle of the picture lies. There is none where the ball lies beside the middle. */
function underMiddle(
  tile: Tile,
  { axes, at: [right, up], radius }: Sight,
): readonly [across: number, up: number] | undefined {
  const rest = radius * radius - right * right - up * up;
  if (rest < 0) return undefined;
  return placeIn(tile, into(axes, [-right, -up, Math.sqrt(rest)]));
}
