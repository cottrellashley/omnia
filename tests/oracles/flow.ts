import type { Id } from '../../contract/names.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { Thing } from '../../contract/things.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Flow, FlowStep } from '../../contract/time/flow.ts';
import { isByFlow, type Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from './about.ts';
import { isDuring } from './exists.ts';
import { isStable, placeOnGround, thingIn } from './ground.ts';
import { furthestOut } from './growth.ts';
import { dateInFinest, FINEST, inFinest, toldIn } from './time.ts';

/*
 * How a date runs by a flow, worked out the slow way. The pace at a date comes straight from the rule. The date then goes
 * on in many small steps, each at the pace that holds in its middle. Which flow counts in a view comes from the recipes.
 */

const JOIN = limits.pictures.groundJoin.atRadii;

/*
 * Every date and every pace here is a whole number of the finest steps of time. In the slowest flow of any world, a
 * second of watching has a billion of those and more.
 */

/** The pace at a date. Between two steps it changes evenly with the date. */
function paceBy(flow: Flow, date: bigint): bigint {
  const steps = flow.map((step) => ({ date: inFinest(step.date), pace: inFinest(step.pace) }));
  const [first, last] = [steps[0], steps.at(-1)];
  if (!first || !last) throw new RangeError('A flow has at least one step.');
  if (date <= first.date) return first.pace;
  if (date >= last.date) return last.pace;
  const after = steps.findIndex((step) => step.date > date);
  const [from, to] = [steps[after - 1] ?? first, steps[after] ?? last];
  // Both products and what they are divided by are more than 0, so the one division rounds down.
  const [gone, left] = [date - from.date, to.date - date];
  return (from.pace * left + to.pace * gone) / (gone + left);
}

/** How far a pace comes in some seconds of watching. */
function covered(pace: bigint, seconds: number): bigint {
  return (pace * BigInt(Math.round(seconds * 2 ** 50))) >> 50n;
}

/**
 * The date after so many seconds of watching. Fewer than 0 of them run it back. `flowAt` says which flow counts at a date,
 * and `inASecond` how many steps make up one second. At some dates another flow may begin to count, and no step goes over
 * one of those.
 */
export function walked(
  flowAt: (date: ExactDate) => Flow,
  from: ExactDate,
  seconds: number,
  inASecond: number,
  changes: readonly bigint[] = [],
): ExactDate {
  const way = seconds < 0 ? -1n : 1n;
  let date = inFinest(from);
  const ahead = changes
    .filter((change) => (change - date) * way > 0n)
    .toSorted((a, b) => ((a - b) * way < 0n ? -1 : 1));
  // What starts at an instant is there on it. On the way back it has not been there yet right before that.
  const flowNext = () => flowAt(dateInFinest(way < 0n ? date - 1n : date));
  let flow = flowNext();
  for (let left = Math.abs(seconds); left > 0; ) {
    const step = Math.min(left, 1 / inASecond);
    const half = date + way * covered(paceBy(flow, date), step / 2);
    const next = date + way * covered(paceBy(flow, half), step);
    const [change] = ahead;
    if (change === undefined || (change - next) * way > 0n) {
      [date, left] = [next, left - step];
      continue;
    }
    left -= Number((change - date) * way) / Number(paceBy(flow, (date + change) / 2n));
    date = change;
    ahead.shift();
    flow = flowNext();
  }
  return dateInFinest(date);
}

/** The pace of a flow at a date, in the finest steps, rounded as the contract rounds a span. */
export function paceOn(flow: Flow, date: ExactDate): bigint {
  return toldIn(paceBy(flow, inFinest(date)));
}

/** How much of the block's time passes in a second of watching, as a view stands. */
export function paceIn(world: World, view: View): Pace {
  if (!isByFlow(view.pace)) return view.pace;
  const pace = paceOn(flowOver(world, view), view.date);
  const { day: days, ...rest } = dateInFinest(view.pace === 'flow' ? pace : -pace);
  return { days, ...rest };
}

/** What counts of a view for how fast its date runs. */
type Seen = Pick<View, 'chosen' | 'date' | 'width'>;

/**
 * The date of a view after so many seconds of watching by the flow, and fewer than 0 of them run it back. It goes no
 * further than the release does. `changes` are the instants at which anything in the world starts, ends or changes.
 */
export function flowed(world: World, view: Seen, seconds: number, changes: readonly bigint[]): ExactDate {
  const { start, present } = world.release;
  const inRelease = (date: ExactDate) => {
    if (inFinest(date) < inFinest(start)) return start;
    return inFinest(date) > inFinest(present) ? present : date;
  };
  const flowAt = (date: ExactDate) => flowOver(world, { ...view, date: inRelease(date) });
  return inRelease(walked(flowAt, view.date, seconds, 600, changes));
}

/**
 * Whose flow counts in a view: that of the narrowest thing on the way to what the view is about that is there, that the
 * picture has begun to go into, and that has one. The root counts always. Where none of them has a flow, it is nobody's.
 */
export function whoseFlow(world: World, { chosen, date, width }: Seen): Thing | undefined {
  for (let id: Id | undefined = aboutAt(world, chosen, date).about; id !== undefined; ) {
    const thing: Thing = thingIn(world, id);
    const { flow, life, parent } = thing;
    if (flow && (parent === undefined || (isDuring(life, date) && hasBegun(world, id, width)))) return thing;
    id = parent;
  }
  return undefined;
}

/** The flow that counts in a view, as it is at that width. Where it is nobody's, the whole of the release passes in a minute. */
export function flowOver(world: World, view: Seen): Flow {
  const { flow } = whoseFlow(world, view) ?? {};
  if (flow) return flow.map((step) => ({ date: step.date, pace: paceFrom(step, view.width) }));
  const { start, present } = world.release;
  const { day: days, ...rest } = dateInFinest(toldIn(inFinest(present) - inFinest(start), 60n));
  return [{ date: start, pace: { days, ...rest } }];
}

/**
 * The pace of a step in a picture so wide. From twice the width that counts as close on it goes evenly, by doublings of
 * the width and of the pace, to the one that holds there. From there on each halving of the width halves it, as long as
 * time does not run slower than the clock on the wall by that.
 */
function paceFrom({ pace, close }: FlowStep, width: number): Pace {
  if (!close || width >= CLOSE_FROM * close.within) return pace;
  const near = secondsOf(close.pace);
  const [doublings, all] = [width / close.within, CLOSE_FROM].map(Math.log2) as [number, number];
  const seconds =
    doublings > 0
      ? near * 2 ** ((doublings / all) * Math.log2(secondsOf(pace) / near))
      : Math.max((near * width) / close.within, Math.min(near, 1));
  const { day: days, ...rest } = dateInFinest(
    toldIn(BigInt(Math.round(seconds * 2 ** 60)) * A_SECOND, 2n ** 60n),
  );
  return { days, ...rest };
}

const CLOSE_FROM = limits.pictures.closeBy.fromTimes;
/** A second in the finest steps. */
const A_SECOND = 10n ** 9n * FINEST;

function secondsOf(pace: Pace): number {
  return Number(inFinest(pace)) / Number(A_SECOND);
}

/**
 * Whether a picture has begun to go into a thing. It does so where the ground of a body comes in front. What no recipe
 * gives a size, such as a town, it goes into once it is wholly in what that lies in.
 */
function hasBegun(world: World, id: Id, width: number): boolean {
  const size = sizeOf(world, id);
  return size > 0 ? width < JOIN * size : isWhollyIn(world, id, width);
}

/** Whether a picture is wholly in a thing. It is from an eighth of the width on at which it began to go into it. */
function isWhollyIn(world: World, id: Id, width: number): boolean {
  const { parent } = thingIn(world, id);
  const size = sizeOf(world, id);
  if (size > 0) return width <= (JOIN * size) / 8;
  return parent === undefined || isWhollyIn(world, parent, width);
}

/** How large a thing is: its ground at its largest, its ball where it never has a ground, or else what lies in it. */
function sizeOf(world: World, id: Id): number {
  const phases = phasesOf(world, id);
  const grounds = phases.filter(isStable);
  const radii = (grounds.length > 0 ? grounds : phases).map(({ radius }) => radius);
  return radii.length > 0 ? Math.max(...radii) : reachOf(world, id);
}

/**
 * How far a thing in space reaches from its middle, with all that lies in it or is strewn round it. What lies on a ground
 * adds nothing.
 */
function reachOf(world: World, id: Id): number {
  const inIt = world.things.filter((thing) => thing.parent === id && !placeOnGround(world, thing.id));
  const reaches = inIt.map(({ id }) => furthestOut(world, id) + reachOf(world, id));
  const strewn = world.parts.flatMap((part) => {
    return (part.kind === 'swarm' || part.kind === 'cloud') && part.of === id ? [radiusOf(part.spread)] : [];
  });
  return Math.max(0, ...phasesOf(world, id).map(({ radius }) => radius), ...reaches, ...strewn);
}

function phasesOf({ parts }: World, id: Id) {
  return parts.flatMap((part) => (part.kind === 'body' && part.of === id ? part.phases : []));
}
