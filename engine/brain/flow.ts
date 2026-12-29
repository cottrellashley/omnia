import type { Id } from '../../contract/names.ts';
import {
  compareDates,
  type ExactDate,
  reversed,
  rightBefore,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Flow, paceAt } from '../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../contract/time/flowing.ts';
import { isThere } from '../../contract/time/life.ts';
import { isByFlow, type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { instantsBetween } from './instants.ts';
import { subjectAt, type Way } from './tree.ts';
import { crossedInto, sizeOf } from './widths.ts';

/*
 * How fast time runs while nobody has set a pace, by decision note D-0027. Each thing says it for the dates of its own
 * life. So the first moments of everything pass slowly, and an age in which little happens passes fast.
 */

/** Where no recipe on the way says how fast time runs, the whole of it passes in so many seconds of watching. */
const SECONDS_FOR_ALL = 60n;

/** A flow with the thing that has it, and the dates between which that is there, as far as the release goes. */
export interface LineOfTime {
  readonly of: Id;
  /** What it lies in, from the root of the tree down. */
  readonly within: readonly Id[];
  readonly from: ExactDate;
  readonly to: ExactDate;
  readonly flow: Flow;
}

/**
 * The flow by which the date of a view runs, and whose it is. It is that of the narrowest thing on the way to what the
 * view is about that is there, that the picture has begun to go into, and that has one. So over a planet it is that of the
 * planet, with the whole system in the picture that of the system, and so on up to the root of the tree. While no page says
 * what is on the way, nobody knows how fast the date runs.
 */
export function lineOfTime(known: Known, { chosen, date, width }: View): LineOfTime | undefined {
  const { start, present } = known.release;
  const { way } = subjectAt(known, chosen, date) ?? { way: [] };
  const [root] = way;
  if (!root) return undefined;
  const at = way.findLastIndex((thing, depth) => {
    return thing.flow && (depth === 0 || (isThere(date, thing.life) && hasBegun(way, depth, width)));
  });
  const thing = way[at];
  if (!thing?.flow) return { of: root.id, within: [], from: start, to: present, flow: flowOfAll(known) };
  const { id, life, flow } = thing;
  const within = way.slice(0, at).map(({ id }) => id);
  const from = compareDates(life.start.date, start) > 0 ? life.start.date : start;
  const to = life.end && compareDates(life.end.date, present) < 0 ? life.end.date : present;
  return { of: id, within, from, to, flow };
}

/** The flow by which the date of a view runs. */
export function flowIn(known: Known, view: View): Flow | undefined {
  return lineOfTime(known, view)?.flow;
}

/**
 * Whether the picture has begun to go into a thing on a way. Where no recipe says how large something on a ground is, the
 * picture goes into it once it is wholly in what that lies in.
 */
function hasBegun(way: Way, depth: number, width: number): boolean {
  const sized = way.slice(0, depth + 1).findLast((thing) => sizeOf(thing) > 0);
  if (!sized) return true;
  const gone = crossedInto(sized, width);
  return sized === way[depth] ? gone > 0 : gone === 1;
}

function flowOfAll({ release: { start, present } }: Known): Flow {
  return [{ date: start, pace: spanOf(toNanoseconds(spanBetween(start, present)), SECONDS_FOR_ALL) }];
}

/** How much of the block's time passes in a second of watching, as a view stands, whoever says so. */
export function paceOf(known: Known, view: View): Pace {
  const { pace, date } = view;
  if (!isByFlow(pace)) return pace;
  const flow = flowIn(known, view);
  if (!flow) return STILL;
  const flowing = paceAt(flow, date);
  return pace === 'flow' ? flowing : reversed(flowing);
}

/**
 * The date that the flow brings a view to in so many seconds of watching, and at most to the end of the release. Fewer
 * than 0 of them run it back. Where something on the way starts or ends, another flow may count from there on. Where nobody
 * knows which one does, the date waits.
 */
export function flownTo(known: Known, view: View, seconds: number): ExactDate {
  const { start, present } = known.release;
  const isBack = seconds < 0;
  const end = isBack ? start : present;
  let [now, from, left] = [view, view.date, Math.abs(seconds)];
  for (const instant of [...instantsBetween(known, view.chosen, view.date, end), end]) {
    const flow = flowIn(known, now);
    if (!flow) return now.date;
    const takes = secondsBetween(flow, from, instant);
    if (left < takes) {
      const date = dateAfter(flow, from, isBack ? -left : left);
      // What is rounded off may lead a moment past the instant, and then the next flow would bring the date back to it.
      return compareDates(date, instant) < 0 === isBack ? instant : date;
    }
    [from, left] = [instant, left - takes];
    // Right before an instant, what starts at it is not there yet.
    now = { ...now, date: isBack ? rightBefore(instant) : instant };
  }
  return end;
}
