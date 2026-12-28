import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { thingIn } from './ground.ts';
import {
  divide,
  exactly,
  type Fraction,
  logarithm,
  minus,
  multiply,
  type Precise,
  plus,
  precise,
  raised,
  times,
} from './precise.ts';
import { inOne } from './time.ts';

/* How large a thing is that is no ball, where its recipe says so, and how far out that takes what lies in it. */

/** How far a thing reaches at a date. The recipe has to give its reach. */
export function sizeAt(world: World, id: Id, date: ExactDate): Precise {
  const { life } = thingIn(world, id);
  const { grows, sizes } = growthOf(world, id);
  const [born, now] = [inOne(life.start.date), inOne(date)];
  const all = sizes.map(({ date, metres }) => {
    return { from: date ? inOne(date.date) : born, metres: exactly(metres) };
  });
  const last = all.findLast(({ from }) => from <= now);
  const next = all.find(({ from }) => from > now);
  // Nothing comes before the first size or after the last, so there it stays as it is.
  if (!last || !next || grows === 'in steps') return precise((last ?? next ?? NOWHERE).metres);
  if (grows === 'evenly') {
    const gone = { over: now - last.from, under: next.from - last.from };
    return precise(plus(last.metres, times(gone, minus(next.metres, last.metres))));
  }
  // How often the age has doubled since the last size, against how often it does until the next one.
  const doublings = (until: bigint) => logarithm(precise({ over: until - born, under: last.from - born }));
  const larger = logarithm(precise(dividedBy(next.metres, last.metres)));
  return multiply(
    precise(last.metres),
    raised(divide(multiply(doublings(now), larger), doublings(next.from))),
  );
}

const NOWHERE = { metres: exactly(0) };

function dividedBy(a: Fraction, b: Fraction): Fraction {
  return { over: a.over * b.under, under: a.under * b.over };
}

function growthOf(world: World, id: Id) {
  const { reach } = thingIn(world, id);
  if (!reach) throw new Error(`The recipe of "${id}" gives no reach.`);
  return reach;
}

/** The largest size that a recipe gives, in metres. */
export function largestSize(world: World, id: Id): number {
  return Math.max(...growthOf(world, id).sizes.map(({ metres }) => metres));
}

/** How far a thing that is placed by a share ever lies from what it lies in, in metres. For all others this is 0. */
export function furthestByShare(world: World, id: Id): number {
  const { place, parent = '' } = thingIn(world, id);
  return place && 'share' in place ? Math.hypot(...place.share) * largestSize(world, parent) : 0;
}
