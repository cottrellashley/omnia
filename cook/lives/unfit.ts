import { withCommas } from '../../contract/checked.ts';
import { FACES_A_PAGE, MODELS_A_PAGE, SHAPES_A_PAGE, STAYS_A_PAGE } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Release } from '../../contract/release.ts';
import { directionIn } from '../../contract/tiles.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { CannotCook } from '../cannot.ts';
import { inShort, placeInWords } from '../words.ts';
import { type Crowd, type Cuttable, loadOf, stretchRound } from './cut.ts';
import type { Standing } from './standing.ts';

/* What the cook says of things on the ground that no page can hold. An author has to find them among 100,000 others. */

/** When a release starts, what it calls now, and the calendar that its dates are written in. */
export type Times = Pick<Release, 'start' | 'present' | 'calendar'>;

/** Refuses all that stands on a body from before the release starts. */
export function refuseTooEarly(of: Id, standing: readonly Standing[], { start, calendar }: Times): void {
  const early = standing
    .filter(({ life }) => compareDates(life.start.date, start) < 0)
    .toSorted((a, b) => compareDates(a.life.start.date, b.life.start.date));
  if (early.length === 0) return;
  const { value: words } = calendarOf(calendar);
  throw new CannotCook(
    inShort(
      early.map(({ way, life }) => {
        return `Something stands on "${of}" from ${words?.inWords(life.start.date)}, at ${placeInWords(way)}. The release starts later than that, on ${words?.inWords(start)}. Give it a later start.`;
      }),
    ),
  );
}

/** Refuses what stands so close together that no page has room for it. Each spot is told once, at its fullest. */
export function refuseCrowds(
  of: Id,
  crowds: readonly Crowd<Cuttable>[],
  { start, present, calendar }: Times,
): void {
  if (crowds.length === 0) return;
  const { value: words } = calendarOf(calendar);
  // What is there still ends just after the present, as far as the cutting knows.
  const inWords = (instant: bigint) => {
    return words?.inWords([addSpan(start, spanOf(instant)), present].sort(compareDates)[0] as ExactDate);
  };
  const spots = Map.groupBy(crowds, ({ tile }) => `${tile.face} ${tile.x} ${tile.y}`);
  const faults = [...spots.values()].map((onSpot) => {
    const [fullest, ...others] = onSpot.toSorted((a, b) => b.stays.length - a.stays.length);
    const { tile, stays } = fullest as Crowd<Cuttable>;
    const { from, to } = stretchRound(stays);
    const { bytes, faces, models } = loadOf(stays);
    const told = new Set(stays);
    const more = new Set(others.flatMap((crowd) => crowd.stays.filter((stay) => !told.has(stay)))).size;
    return [
      `On one spot of "${of}", at ${placeInWords(directionIn(tile, 0.5, 0.5))}, ${withCommas(stays.length)} things stand at some time from ${inWords(from)} until ${inWords(to)}.`,
      `They have ${withCommas(bytes)} bytes of shapes, ${withCommas(faces)} faces and ${withCommas(models)} ${models === 1 ? 'model' : 'models'}.`,
      `One page has to hold them all, and it has room for ${STAYS_A_PAGE} things, ${withCommas(SHAPES_A_PAGE)} bytes, ${withCommas(FACES_A_PAGE)} faces and ${MODELS_A_PAGE} models. Give them places of their own.`,
      ...(more > 0 ? [`At other times ${withCommas(more)} more are too many on that spot.`] : []),
    ].join(' ');
  });
  throw new CannotCook(inShort(faults));
}
