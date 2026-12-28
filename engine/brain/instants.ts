import type { ThingEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { comeTo } from '../../contract/parts.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import type { Known } from '../plan/known.ts';
import { wayTo } from './tree.ts';

/*
 * The instants at which another frame may come in front though the width stays: those at which something on the way to a
 * thing, or something that can stand in for it, starts or ends, at which its ball does, or at which that begins or ends a
 * change.
 */

const INSTANTS = new WeakMap<ThingEntry, readonly ExactDate[]>();

function instantsFor(known: Known, id: Id): readonly ExactDate[] {
  const entry = known.thing(id);
  if (entry === undefined || entry === 'none') return instantsAmong(wayTo(known, id) ?? []);
  const found = INSTANTS.get(entry) ?? instantsAmong([...entry.way, ...entry.standIns]);
  INSTANTS.set(entry, found);
  return found;
}

/** All of them, each once and in order. */
function instantsAmong(things: readonly Outside[]): readonly ExactDate[] {
  const sorted = things.flatMap(instantsOf).sort(compareDates);
  return sorted.filter((date, at) => at === 0 || compareDates(sorted[at - 1] ?? date, date) < 0);
}

function instantsOf({ life, body }: Outside): ExactDate[] {
  const changes = (body?.phases ?? []).flatMap((phase) => [phase.date?.date, comeTo(phase)]);
  return [...endsOf(life), ...endsOf(body?.life), ...changes.filter((date) => date !== undefined)];
}

function endsOf(life: Life | undefined): ExactDate[] {
  return life ? [life.start.date, ...(life.end ? [life.end.date] : [])] : [];
}

/** Those that lie between two dates, in the order in which time passes them. */
export function instantsBetween(known: Known, id: Id, from: ExactDate, to: ExactDate): readonly ExactDate[] {
  const isLater = compareDates(from, to) < 0;
  const [first, last] = isLater ? [from, to] : [to, from];
  const between = instantsFor(known, id).filter((instant) => {
    return compareDates(instant, first) > 0 && compareDates(instant, last) <= 0;
  });
  return isLater ? between : between.reverse();
}
