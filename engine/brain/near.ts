import { compareDates, type ExactDate, type Span, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { byOne } from './clock.ts';
import type { PlaceOnBody } from './over.ts';
import { landing } from './racing.ts';
import { goTo, type Moved } from './time.ts';

const { toRounds } = limits.fastTime.standsStill;

/**
 * Another date that is only meant to within a doubt, by decision note D-0234. On a line of time one pixel can be a million
 * years wide. Each instant in it is as good as any other then, and in most of them it is night or dusk under the eye.
 *
 * So the view goes to the one near by that looks as time at speed does there. It is the same afternoon on each of them, on
 * the same day of the year, and a hand that draws along the line sees no light flicker. Whatever goes round in more than
 * twice the doubt stays where it is on that date. So the view comes hardly further from it than the doubt, and where
 * somebody can pick an hour, that hour is shown.
 *
 * Whoever is about to fly to a place on a ground wants the light to be so over that place, wherever the eye stands now.
 */
export function goNear(
  known: Known,
  view: View,
  date: ExactDate,
  doubt: Span,
  over?: PlaceOnBody,
): Moved | undefined {
  const there = goTo(known, view, date);
  if (!there || (over && !known.outside(over.on))) return undefined;
  // At this pace all stands still that goes round in twice the doubt or less, and so is half a round away at the most.
  const pace = spanOf(BigInt(Math.round(2 * toRounds * Number(toNanoseconds(doubt)))));
  const seen = over ? rightOver(there.view, over) : there.view;
  const near = landing(known, { ...seen, pace: STILL, roundsBy: byOne(pace, there.view.date) });
  return compareDates(near, there.view.date) === 0 ? there : goTo(known, view, near);
}

/** The view that looks straight down at a place on the ground of a body, at the date of another view. */
function rightOver(
  { release, date, pace, angles, layers, marks }: View,
  { on, at, width }: PlaceOnBody,
): View {
  const { stars } = angles;
  const pin = { follows: 'body' } as const;
  return { release, chosen: on, pin, angles: { stars, ground: at }, width, date, pace, layers, marks };
}
