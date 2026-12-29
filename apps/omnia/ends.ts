import type { Release } from '../../contract/release.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type ByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { isBackward } from './paces.ts';

/*
 * What becomes of the buttons where time ends. It goes no further on than the present, and no further back than the first
 * instant. A button that did nothing there would seem to be broken. So whoever lets time go on at the present is told the
 * life of what is in front again, from its beginning.
 */

/** The two dates at which time ends. */
export type Ends = Pick<Release, 'start' | 'present'>;

/** How the button that stops time finds it: it runs, it stands still, or it is over and can only begin again. */
export type Time = 'runs' | 'still' | 'over';

/** What that button is called then. */
export const PLAY_IN_WORDS: Readonly<Record<Time, string>> = {
  runs: 'Pause',
  still: 'Go on',
  over: 'Play again from the beginning',
};

/** Whether time can go no further at a pace, or the way that it ran before it stood still. */
export function isAtEnd(date: ExactDate, going: Pace | ByFlow, { start, present }: Ends): boolean {
  return compareDates(date, isBackward(going) ? start : present) === 0;
}

/** How time stands in a picture. `going` says how it runs, or how it ran before it stood still. */
export function timeIn({ view }: Pick<Shown, 'view'>, going: Pace | ByFlow, ends: Ends): Time {
  if (!isStill(view.pace)) return 'runs';
  return !isBackward(going) && isAtEnd(view.date, going, ends) ? 'over' : 'still';
}

/**
 * What the button does. Time begins again where the life of what is in front does, and runs by itself from there, because a
 * pace that somebody has set may be far too slow to tell a whole life. Who has gone back to the first instant can go
 * nowhere but on.
 */
export function stopOrGoOnFrom(
  shown: Pick<Shown, 'view' | 'time'>,
  going: Pace | ByFlow,
  ends: Ends,
): readonly Action[] {
  const { view, time } = shown;
  const found = timeIn(shown, going, ends);
  if (found === 'runs') return [{ glide: { pace: STILL } }];
  if (found === 'over') return time ? [{ date: time.from }, { glide: { pace: 'flow' } }] : [];
  return [{ glide: { pace: isAtEnd(view.date, going, ends) ? 'flow' : going } }];
}
