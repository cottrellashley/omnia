import { offTheGround, pastTheEnds } from '../opened.ts';
import { isThere } from '../time/life.ts';
import { groundsIn } from './ground.ts';
import { type Faults, type Records, startOf, thingsById, viewsIn } from './records.ts';

/**
 * Each view that a recipe gives fits its release, as one that is opened has to. The layers that it names wait to be
 * asked for, and the thing of the first view is there to be seen.
 */
export function* inView(records: Records): Faults {
  const { release, parts } = records;
  const { firstView } = release.value;
  const { under, hasPlate } = groundsIn(records);
  const ends = { ...release.value, start: startOf(records) };
  const waiting = parts.flatMap(({ value }) => {
    return value.kind === 'map on a globe' ? value.layers.filter(({ shown }) => shown === 'when asked') : [];
  });
  for (const { held, path, view } of viewsIn(records)) {
    for (const fault of [...pastTheEnds(view, ends), ...offTheGround(view, under, hasPlate)]) {
      yield held.wrong([...path, ...fault.path], fault.said);
    }
    for (const layer of view.layers) {
      if (waiting.some(({ name }) => name === layer)) continue;
      const said = `No map has a layer "${layer}" that is shown when asked. Correct the name, or give that layer "shown: when asked".`;
      yield held.wrong([...path, 'layers', layer], said);
    }
  }
  const first = thingsById(records).get(firstView.chosen);
  if (first && !isThere(firstView.date, first.life)) {
    const said = `"${first.id}" is not there on the date of the first view. Choose another thing, or another date.`;
    yield release.wrong(['first view', 'chosen'], said);
  }
}
