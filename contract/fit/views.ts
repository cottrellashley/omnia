import { notInRelease, offTheGround } from '../opened.ts';
import type { Navigation } from '../release.ts';
import { compareDates, type ExactDate } from '../time/dates.ts';
import { isThere } from '../time/life.ts';
import { groundsIn } from './ground.ts';
import { type Faults, layersToAsk, type Records, startOf, thingsById, viewsIn } from './records.ts';

/** Each view that a recipe gives fits its release, as one that is opened has to. The first one shows what is there. */
export function* inView(records: Records): Faults {
  const { release } = records;
  const { firstView } = release.value;
  const { under, hasPlate } = groundsIn(records);
  const fitted = { ...release.value, start: startOf(records), layers: layersToAsk(records) };
  for (const { held, path, view } of viewsIn(records)) {
    for (const fault of [...notInRelease(view, fitted), ...offTheGround(view, under, hasPlate)]) {
      yield held.wrong([...path, ...fault.path], fault.said);
    }
  }
  const { navigation } = release.value;
  if (navigation) {
    const limits = navigationIn(records);
    if (!limits) {
      yield release.wrong(
        ['navigation', 'whole until'],
        'Give the id of a thing in the release whose start opens the way in.',
      );
    } else {
      for (const [field, id] of [
        ['chosen', firstView.chosen],
        ['picked', firstView.picked],
        ['kept', firstView.kept?.thing],
      ] as const) {
        if (id && limits.distantBodies.includes(id)) {
          yield release.wrong(['first view', field], 'Choose something that visitors can go to.');
        }
      }
    }
  }
  const first = thingsById(records).get(firstView.chosen);
  if (first && !isThere(firstView.date, first.life)) {
    const said = `"${first.id}" is not there on the date of the first view. Choose another thing, or another date.`;
    yield release.wrong(['first view', 'chosen'], said);
  }
}

/** Only individual bodies have phases. A swarm of lights, or a system with a lamp in it, stays open. */
export function navigationIn({ release, things, parts }: Records): Navigation | undefined {
  const { navigation } = release.value;
  if (!navigation) return undefined;
  const root = things.find(({ value }) => value.parent === undefined)?.value;
  const opens = things.find(({ value }) => value.id === navigation.wholeUntil)?.value;
  if (!root || !opens) return undefined;
  const looks = new Set(navigation.distantBodies);
  const distant = parts.flatMap(({ value }) =>
    value.kind === 'body' && value.phases.some(({ look }) => looks.has(look)) ? [value.of] : [],
  );
  const wholeUntil = opens.life.start.date;
  // The roots of nested groups can be identified by the swarm look in the recipe. The dates
  // come from each child's lifetime. No second copy of a galaxy's chronology is needed.
  const groups = new Set([root.id]);
  for (const { value } of parts) {
    if (value.kind === 'swarm' && navigation.branchSwarms?.includes(value.look)) groups.add(value.of);
  }
  const children = Map.groupBy(things, ({ value }) => value.parent);
  const queue = [{ id: root.id, from: wholeUntil }];
  const later: { ids: string[]; from: ExactDate }[] = [];
  const seen = new Set([root.id]);
  for (const { id, from } of queue) {
    for (const { value: child } of children.get(id) ?? []) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      const start = child.life.start.date;
      const next = { id: child.id, from: groups.has(id) && compareDates(start, from) > 0 ? start : from };
      queue.push(next);
    }
  }
  // An entire subtree often opens together. Write that exact date once, even for a large family.
  queue.sort((a, b) => compareDates(a.from, b.from) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const { id, from } of queue) {
    if (compareDates(from, wholeUntil) <= 0) continue;
    const last = later.at(-1);
    if (last && compareDates(last.from, from) === 0) last.ids.push(id);
    else later.push({ ids: [id], from });
  }
  return {
    root: root.id,
    wholeUntil,
    distantBodies: [...new Set(distant)].sort(),
    ...(later.length && { later }),
  };
}
