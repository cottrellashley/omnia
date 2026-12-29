import type { Id } from '../../contract/names.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  inSeconds,
  inSteps,
  reversed,
  rightBefore,
  spanBetween,
  spanOf,
  spanOfSteps,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Flow, type FlowStep, paceAt } from '../../contract/time/flow.ts';
import { dateAfter, secondsBetween } from '../../contract/time/flowing.ts';
import { isThere } from '../../contract/time/life.ts';
import { isByFlow, type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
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

/** Time begins to run slower in a picture that is less than so many times as wide as one that counts as close. */
const { fromTimes: FROM } = limits.pictures.closeBy;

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

/** The flow by which the date of a view runs, with the paces that it has in a picture so wide. */
export function flowIn(known: Known, view: View): Flow | undefined {
  const flow = lineOfTime(known, view)?.flow;
  return flow && asCloseAs(flow, view.width);
}

/**
 * A flow as it counts in a picture so many metres wide. Where a step says how time runs from close by, that comes in evenly
 * as the picture gets narrower (D-0231).
 */
function asCloseAs(flow: Flow, width: number): Flow {
  const isNear = flow.some(({ close }) => close && width < FROM * close.within);
  return isNear ? flow.map((step) => ({ date: step.date, pace: paceFrom(step, width) })) : flow;
}

/**
 * The pace of a step in a picture so wide. Whatever goes by takes as long to cross a narrow picture as a wide one, until
 * time runs no faster than the clock on the wall.
 */
function paceFrom({ pace, close }: FlowStep, width: number): Pace {
  if (!close || width >= FROM * close.within) return pace;
  const [far, near] = [inSeconds(pace), inSeconds(close.pace)];
  const wide = width / close.within;
  const times =
    wide > 1 ? (far / near) ** (Math.log(wide) / Math.log(FROM)) : Math.max(wide, Math.min(1, 1 / near));
  return spanOfSteps(inSteps(close.pace) * BigInt(Math.round(times * PARTS)), BigInt(PARTS));
}

/** A number is taken in parts as small as this, so that it keeps all its digits as a whole one. */
const PARTS = 2 ** 100;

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

/** While time runs, whatever takes a moment to make is made anew no more than once in so many seconds of watching. */
const MADE_ANEW_AFTER = 2n;

/** How long one of the steps lasts in which such things are made anew, in nanoseconds of the block's time. At rest it is 0. */
export function stepToMakeFor(known: Known, view: View): bigint {
  const pace = toNanoseconds(paceOf(known, view));
  const lasts = MADE_ANEW_AFTER * (pace < 0n ? -pace : pace);
  return lasts === 0n ? 0n : 2n ** BigInt((lasts - 1n).toString(2).length);
}

/**
 * The date that such a thing is made for. At rest it is that of the view. While time runs it goes on in even steps, and it
 * lies in the middle of each. They are counted back from the present and are a power of two long, so views of about one pace
 * share them.
 */
export function dateToMakeFor(known: Known, view: View): ExactDate {
  const { present } = known.release;
  const step = stepToMakeFor(known, view);
  if (step === 0n) return view.date;
  const back = toNanoseconds(spanBetween(view.date, present));
  return addSpan(present, spanOf(-(step * (back / step) + step / 2n)));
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
