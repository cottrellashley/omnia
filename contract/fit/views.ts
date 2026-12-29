import { notInRelease, offTheGround } from '../opened.ts';
import type { Navigation } from '../release.ts';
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
  return { root: root.id, wholeUntil: opens.life.start.date, distantBodies: [...new Set(distant)].sort() };
}
