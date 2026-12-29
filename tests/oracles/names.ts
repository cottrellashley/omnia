import { asTyped, type NameEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { NameByDate, Thing } from '../../contract/things.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';

/* What the index of names holds, read out of the recipes one name after another. */

/** Every name in a world, in no order. */
export function namesIn(world: World): NameEntry[] {
  const thing = (id: Id | undefined) => world.things.find((thing) => thing.id === id);
  const [root] = world.things.filter(({ parent }) => parent === undefined) as [Thing];
  return [
    ...world.things.flatMap(({ id, names, life, rank, parent }) => {
      return names.map((name) => entry(name, life, { of: { thing: id }, at: id, rank }, parent));
    }),
    ...world.happenings.flatMap(({ id, names, life, rank, where }) => {
      const at = where === 'everywhere' ? root.id : where.thing;
      const of = { happening: id, from: life.start.date };
      return names.map((name) => entry(name, life, { of, at, rank }, at));
    }),
  ];

  function entry(
    { name, language, start, end }: NameByDate,
    life: Thing['life'],
    rest: Pick<NameEntry, 'of' | 'at' | 'rank'>,
    around: Id | undefined,
  ): NameEntry {
    const isLater = start !== undefined && compareDates(start.date, life.start.date) > 0;
    const from = isLater ? start.date : life.start.date;
    const ends = [life.end, end].filter((date) => date !== undefined).map(({ date }) => date);
    const until = ends.find((date) => ends.every((other) => compareDates(date, other) <= 0));
    let within: string | undefined;
    for (let next = thing(around); next && within === undefined; next = thing(next.parent)) {
      within = nameAt(next.names, from);
    }
    const typed = asTyped(name);
    return { name, language, typed, ...rest, from, ...(until && { until }), ...(within && { within }) };
  }
}

function nameAt(names: readonly NameByDate[], date: ExactDate): string | undefined {
  for (const { name, start, end } of names) {
    const hasBegun = start === undefined || compareDates(start.date, date) <= 0;
    const isOver = end !== undefined && compareDates(end.date, date) <= 0;
    if (hasBegun && !isOver) return name;
  }
  return names[0]?.name;
}
