import type { Terms } from '../release.ts';
import { compareDates } from '../time/dates.ts';
import { isThere } from '../time/life.ts';
import { groundsIn } from './ground.ts';
import { type Faults, type Records, thingsById, viewsIn } from './records.ts';

/**
 * Each view lies on the ruler and within the time of the release, and asks for layers that wait to be asked for. The
 * thing of the first view is there to be seen.
 */
export function* inView(records: Records, { calendar, present }: Terms): Faults {
  const { release, things, parts } = records;
  const { ruler, firstView } = release.value;
  const { under } = groundsIn(records);
  const root = things.find(({ value }) => value.parent === undefined);
  const start = root?.value.life.start.date ?? present;
  const waiting = parts.flatMap(({ value }) => {
    return value.kind === 'map on a globe' ? value.layers.filter(({ shown }) => shown === 'when asked') : [];
  });
  for (const { held, path, view } of viewsIn(records)) {
    const { chosen, pin, width, date, layers } = view;
    if (width < ruler.smallest || width > ruler.largest) {
      const said = `This lies off the ruler, which runs from ${ruler.smallest} to ${ruler.largest} metres. Give a width on it.`;
      yield held.wrong([...path, 'width'], said);
    }
    if (compareDates(date, start) < 0 || compareDates(date, present) > 0) {
      const [from, to] = [calendar.inWords(start), calendar.inWords(present)];
      const said = `This lies outside the release, which runs from ${from} to ${to}. Give a date within it.`;
      yield held.wrong([...path, 'date'], said);
    }
    if (pin.follows === 'place' && under(chosen) === undefined) {
      const said = `"${chosen}" has no ground, so the pin can follow no place on it. Let it follow the body.`;
      yield held.wrong([...path, 'pin', 'follows'], said);
    }
    for (const [at, layer] of layers.entries()) {
      if (waiting.some(({ name }) => name === layer)) continue;
      const said = `No map has a layer "${layer}" that is shown when asked. Correct the name, or give that layer "shown: when asked".`;
      yield held.wrong([...path, 'layers', at], said);
    }
  }
  const first = thingsById(records).get(firstView.chosen);
  if (first && !isThere(firstView.date, first.life)) {
    const said = `"${first.id}" is not there on the date of the first view. Choose another thing, or another date.`;
    yield release.wrong(['first view', 'chosen'], said);
  }
}
