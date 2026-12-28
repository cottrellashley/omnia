import type { Path } from '../reading.ts';
import type { Terms } from '../release.ts';
import { compareDates } from '../time/dates.ts';
import { isThere, type Life } from '../time/life.ts';
import { type Faults, type Held, type Records, thingsById } from './records.ts';

/** A life keeps within the one that it rests on, which a message calls by what it is. */
export function* keepsWithin(
  around: Life | undefined,
  called: string,
  held: Held<unknown>,
  path: Path,
  { start, end }: Life,
  { calendar }: Terms,
): Faults {
  if (around && compareDates(start.date, around.start.date) < 0) {
    const from = calendar.inWords(around.start.date);
    const said = `This starts before ${called}, which starts on ${from}. Correct one of the two dates.`;
    yield held.wrong([...path, 'start'], said);
  }
  if (around?.end && (!end || compareDates(end.date, around.end.date) > 0)) {
    const to = calendar.inWords(around.end.date);
    const said = `This goes on after ${called}, which ends on ${to}. Correct one of the two dates.`;
    yield held.wrong([...path, 'end'], said);
  }
}

/** A thing is there only while its parent is, and a part of a thing only while that thing is. */
export function* withParents(records: Records, terms: Terms): Faults {
  const byId = thingsById(records);
  for (const held of records.things) {
    const { life, parent = '' } = held.value;
    yield* keepsWithin(byId.get(parent)?.life, 'its parent', held, ['life'], life, terms);
  }
  for (const held of records.parts) {
    const { life, of } = held.value;
    if (life) yield* keepsWithin(byId.get(of)?.life, 'what it shows', held, ['life'], life, terms);
  }
}

/** What a happening begins and what it ends, it begins and ends while it lasts. */
export function* withHappenings(records: Records, { calendar }: Terms): Faults {
  const byId = thingsById(records);
  for (const held of records.happenings) {
    const { start, end } = held.value.life;
    for (const [field, edge] of [['begins', 'start'] as const, ['ends', 'end'] as const]) {
      for (const [at, id] of held.value[field].entries()) {
        const date = byId.get(id)?.life[edge]?.date;
        const isDuring =
          date && compareDates(start.date, date) <= 0 && (!end || compareDates(date, end.date) <= 0);
        if (isDuring) continue;
        const said = date
          ? `"${id}" ${edge}s on ${calendar.inWords(date)}, and not while this lasts. Correct one of the two dates.`
          : `"${id}" never ends. Give its life an "end", or take it out of this list.`;
        yield held.wrong([field, at], said);
      }
    }
  }
}

/** Nothing came from what was not yet there. */
export function* withOrigins(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of records.descents) {
    const result = byId.get(held.value.of);
    for (const [at, { thing }] of held.value.from.entries()) {
      const origin = byId.get(thing);
      if (!result || !origin) continue;
      if (origin === result) {
        yield held.wrong(['from', at], 'Nothing comes from itself. Name another thing.');
      } else if (compareDates(origin.life.start.date, result.life.start.date) > 0) {
        const said = `"${thing}" starts later than what came from it. Correct one of the two dates.`;
        yield held.wrong(['from', at], said);
      }
    }
  }
}

/** What a thing becomes came from it, and is there when it ends. */
export function* withHeirs(records: Records): Faults {
  const byId = thingsById(records);
  for (const held of records.things) {
    const { id, life, becomes } = held.value;
    const heir = becomes === undefined ? undefined : byId.get(becomes);
    if (!heir) continue;
    if (!life.end) {
      yield held.wrong(['becomes'], 'This never ends, so it becomes nothing else. Give its life an "end".');
    } else if (!isThere(life.end.date, heir.life)) {
      const said = `"${heir.id}" is not there on the date when this ends. Correct the dates, or name another thing.`;
      yield held.wrong(['becomes'], said);
    }
    const came = records.descents.some(({ value }) => {
      return value.of === heir.id && value.from.some(({ thing }) => thing === id);
    });
    if (!came) {
      yield held.wrong(['becomes'], `No descent says that "${heir.id}" came from this. Add one that does.`);
    }
  }
}
