import { notInRelease, offTheGround } from '../opened.ts';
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
  const first = thingsById(records).get(firstView.chosen);
  if (first && !isThere(firstView.date, first.life)) {
    const said = `"${first.id}" is not there on the date of the first view. Choose another thing, or another date.`;
    yield release.wrong(['first view', 'chosen'], said);
  }
}
