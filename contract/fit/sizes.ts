import { lengthInWords } from '../checked.ts';
import { reachAt } from '../growth.ts';
import type { Id } from '../names.ts';
import { lengthOf } from '../places.ts';
import type { Terms } from '../release.ts';
import { addSpan, type ExactDate, rightBefore, spanOf } from '../time/dates.ts';
import type { DateWithDoubt } from '../time/given.ts';
import { isThere, type Life } from '../time/life.ts';
import { distancesAt } from '../turns.ts';
import { type Faults, type Records, thingsById } from './records.ts';

/* How large things are, and that what lies in them lies within that. */

/** How large a ball is stands in one place, which is its phases. */
export function* ballsGiveNone(records: Records): Faults {
  const balls = ballsIn(records);
  for (const held of records.things) {
    const { id, reach } = held.value;
    if (!reach || !balls.has(id)) continue;
    yield held.wrong(['reach'], 'This is a ball, and its phases say how large it is. Leave "reach" out.');
  }
}

function ballsIn({ parts }: Records): ReadonlySet<Id> {
  return new Set(parts.flatMap(({ value: { kind, of } }) => (kind === 'body' ? [of] : [])));
}

/** A share is one of a size that stands in the recipe of the parent. Nothing else in the world can change that. */
export function* sharesOfReach(records: Records): Faults {
  const byId = thingsById(records);
  const balls = ballsIn(records);
  for (const held of records.things) {
    const { place, parent = '' } = held.value;
    if (!place || !('share' in place) || byId.get(parent)?.reach) continue;
    const said = balls.has(parent)
      ? `"${parent}" is a ball, and a place in it is no share of its size. Give a "point" in metres.`
      : `"${parent}" gives no "reach", so this place would depend on what else is in the world. Give "${parent}" a "reach", or give this a "point" in metres.`;
    yield held.wrong(['place', 'share'], said);
  }
}

const A_NANOSECOND_BACK = spanOf(-1n);

/** What is rounded off on the way to a length is no reason to refuse it. */
const HAIR = 1e-12;

/** Whatever lies in space in a thing that gives its reach lies within that, for as long as both are there. */
export function* withinSizes(records: Records, { calendar }: Terms): Faults {
  const byId = thingsById(records);
  for (const held of records.things) {
    const { place, parent = '', life } = held.value;
    const { reach, life: around } = byId.get(parent) ?? {};
    const isInMetres = place && ('point' in place || 'orbit' in place);
    if (!reach || !around || !isInMetres) continue;
    const sizeAt = (date: ExactDate) => reachAt(reach, around.start.date, date);
    const farAt = (date: ExactDate) =>
      'orbit' in place ? distancesAt(place.orbit, date).most : lengthOf(place.point);
    const changes = [...reach.sizes, ...('orbit' in place && 'keys' in place.orbit ? place.orbit.keys : [])];
    const date = turningPoints(changes, life).find((date) => farAt(date) > sizeAt(date) * (1 + HAIR));
    if (!date) continue;
    const [lies, reaches] = toldApart(farAt(date), sizeAt(date));
    const said = `This lies ${lies} from the middle of "${parent}", which reaches only ${reaches} on ${calendar.inWords(date)}. Correct one of the two.`;
    yield held.wrong(['place'], said);
  }
}

/**
 * The dates in a life on which something can be at its smallest, or furthest out: the first and the last one, and each on
 * which it comes to a size or to a key. Between two of them it goes one way.
 */
function turningPoints(
  changes: readonly { readonly date?: DateWithDoubt }[],
  life: Life,
): readonly ExactDate[] {
  const { start, end } = life;
  const during = changes.flatMap(({ date }) => (date && isThere(date.date, life) ? [date.date] : []));
  // Its last nanosecond is told in fewer digits than its last instant. What lasts for less than one has the instant alone.
  const last = end && [addSpan(end.date, A_NANOSECOND_BACK), rightBefore(end.date)];
  const there = last?.find((date) => isThere(date, life));
  return [start.date, ...during, ...(there ? [there] : [])];
}

/** Two lengths in as few digits as tell them apart, and in four at least. */
export function toldApart(one: number, other: number): readonly [string, string] {
  let digits = 4;
  while (digits < 17 && lengthInWords(one, digits) === lengthInWords(other, digits)) digits += 1;
  return [lengthInWords(one, digits), lengthInWords(other, digits)];
}
