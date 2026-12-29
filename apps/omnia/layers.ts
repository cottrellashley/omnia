import type { Release } from '../../contract/release.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { byId, write } from './by-id.ts';
import { notesFor } from './knowledge.ts';

/** The layer names and outer dates come from the block. A choice stays on through a gap in its maps. */
export function offerLayers(
  release: Omit<Release, 'clocks'>,
  calendar: Calendar,
  ask: (layers: readonly string[]) => void,
): (view: View) => void {
  const panel = byId<HTMLDetailsElement>('panel');
  const list = byId('layers');
  const badge = byId('layer-status');
  const choices = release.layers.map((name) => {
    const line = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = name;
    box.addEventListener('change', () => {
      ask(choices.filter(({ box }) => box.checked).map(({ name }) => name));
    });
    const note = document.createElement('small');
    const dates = release.layerDates?.find((entry) => entry.name === name);
    const day = (date: ExactDate) => calendar.inWords(date).replace(/ 00:00:00$/, '');
    if (dates) {
      const { from, until } = dates;
      note.textContent = until ? `From ${day(from)} until ${day(until)}` : `From ${day(from)}`;
    }
    line.append(box, name, note);
    return { line, box, name, dates, notes: notesFor(release.name, name, calendar) };
  });
  list.replaceChildren(...choices.flatMap(({ line, notes }) => (notes ? [line, notes.card] : [line])));
  byId('map-choices').hidden = choices.length === 0;
  let last: View | undefined;
  const update = (view: View) => {
    last = view;
    const { layers, date } = view;
    let absent = 0;
    for (const { line, box, name, dates, notes } of choices) {
      const on = layers.includes(name);
      notes?.update(on && panel.open, date);
      if (box.checked !== on) box.checked = on;
      const outside =
        dates &&
        (compareDates(date, dates.from) < 0 || (dates.until && compareDates(date, dates.until) >= 0));
      const missing = on && !!outside;
      if (missing) absent++;
      if (line.hasAttribute('data-missing') !== missing) line.toggleAttribute('data-missing', missing);
    }
    const count = layers.length;
    const info = absent ? (absent === count ? 'No map for this date' : 'Some maps unavailable') : '';
    write(badge, info || (count ? `${count} map${count === 1 ? '' : 's'} on` : ''));
  };
  panel.ontoggle = () => {
    if (last) update(last);
  };
  return update;
}
