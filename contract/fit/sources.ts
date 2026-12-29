import type { Evidence } from '../evidence.ts';
import type { Id } from '../names.ts';
import type { Faults, Held, Records } from './records.ts';

/* What rules worked out, and what they worked with. */

/** No rules work with what they gave themselves, nor with what other rules made of that. */
export function* rulesBeginWithFacts({ sources }: Records): Faults {
  const from = new Map<Id, readonly Id[]>();
  // They are taken in one by one, so the fault is told on those that close the circle.
  for (const held of sources) {
    const { id, rules } = held.value;
    if (!rules) continue;
    from.set(id, rules.from);
    const circle = wayBack(id, from);
    if (!circle) continue;
    const said = `These rules work with what they gave themselves: "${circle.join('", from "')}". Take one of them out.`;
    yield held.wrong(['rules', 'from'], said);
    return;
  }
}

/** The way from a source back to itself, over what each was worked out from. */
function wayBack(id: Id, from: ReadonlyMap<Id, readonly Id[]>): readonly Id[] | undefined {
  const ways: Id[][] = [[id]];
  const met = new Set<Id>();
  for (const way of ways) {
    for (const fact of from.get(way.at(-1) ?? id) ?? []) {
      if (fact === id) return [...way, id];
      if (met.has(fact)) continue;
      met.add(fact);
      ways.push([...way, fact]);
    }
  }
  return undefined;
}

/** Nobody has measured what rules worked out. */
export function* rulesMeasureNothing(records: Records): Faults {
  const byRules = new Set(records.sources.flatMap(({ value: { id, rules } }) => (rules ? [id] : [])));
  if (byRules.size === 0) return;
  const { things, happenings, parts, materials, specimens, descents } = records;
  const all: readonly Held<{ readonly evidence: readonly Evidence[] }>[] = [
    ...[...things, ...happenings, ...parts],
    ...[...materials, ...specimens, ...descents],
  ];
  for (const held of all) {
    for (const [at, { source, sure }] of held.value.evidence.entries()) {
      if (sure !== 'measured' || !byRules.has(source)) continue;
      const said = `Rules worked out what "${source}" says, so nobody has measured it. Say "worked out", or "example" where it shows one of many of its sort. What was measured has a line of its own, with the source that it is known from.`;
      yield held.wrong(['evidence', at, 'sure'], said);
    }
  }
}
