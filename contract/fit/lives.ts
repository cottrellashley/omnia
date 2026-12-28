import type { Id } from '../names.ts';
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

/** A name is in use at some time while what it names is there. Otherwise nobody would ever see it. */
export function* withNames({ things, happenings }: Records): Faults {
  for (const held of [...things, ...happenings]) {
    const { names, life } = held.value;
    for (const [at, { start, end }] of names.entries()) {
      const isOver = end && compareDates(end.date, life.start.date) <= 0;
      const isToCome = start && life.end && compareDates(start.date, life.end.date) >= 0;
      if (!isOver && !isToCome) continue;
      const said =
        'This name was in use only when this was not there, so nobody would ever see it. Correct its dates, or leave them out to show it on every date.';
      yield held.wrong(['names', at], said);
    }
  }
}

/**
 * What a happening begins and what it ends, it begins and ends while it lasts. What it changes, it does not change
 * before it takes place.
 */
export function* withHappenings(records: Records, terms: Terms): Faults {
  const { calendar } = terms;
  const byId = thingsById(records);
  for (const held of records.happenings) {
    const { start, end } = held.value.life;
    for (const [at, { life }] of held.value.effects.entries()) {
      yield* keepsWithin({ start }, 'what causes it', held, ['effects', at, 'life'], life, terms);
    }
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

/** Nothing came from itself, whatever lay between. Only things that start together can stand in such a circle. */
export function* withoutCircles({ things, descents }: Records): Faults {
  const starts = new Map(things.map(({ value: { id, life } }) => [id, life.start.date]));
  const origins = new Map<Id, readonly Id[]>();
  /** The way from a thing back to itself, over what each came from. */
  function circleOf(id: Id): readonly Id[] | undefined {
    const ways: Id[][] = [[id]];
    const met = new Set<Id>();
    for (const way of ways) {
      const last = way.at(-1) ?? id;
      for (const origin of origins.get(last) ?? []) {
        if (origin === id) return [...way, id];
        const [began, start] = [starts.get(origin), starts.get(id)];
        if (met.has(origin) || !began || !start || compareDates(began, start) !== 0) continue;
        met.add(origin);
        ways.push([...way, origin]);
      }
    }
    return undefined;
  }
  // The descents are taken in one by one, so the fault is told on the one that closes the circle.
  for (const held of descents) {
    const { of, from } = held.value;
    origins.set(
      of,
      from.map(({ thing }) => thing),
    );
    const circle = circleOf(of);
    if (!circle) continue;
    const said = `This came from itself: "${circle.join('", from "')}". Take one of them out.`;
    yield held.wrong(['from'], said);
    return;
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
