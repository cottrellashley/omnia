/// <reference types="vite/client" />
import type { Calendar } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';

/* The notes on a layer live beside the block. The engine and its tiles know nothing of them. */

interface Source {
  readonly title: string;
  readonly url: string;
  readonly publisher: string;
  readonly published: string;
  readonly locator: string;
}

interface Observation {
  readonly place: string;
  readonly value: number;
  readonly scope: string;
  readonly why?: string;
  readonly sources: readonly string[];
}

interface Period {
  readonly start: string;
  readonly end: string;
  readonly label: string;
  readonly unit: string;
  readonly values: readonly Observation[];
}

interface Topic {
  readonly question: string;
  readonly note: string;
  readonly periods: readonly Period[];
}

export interface Notes {
  readonly title: string;
  readonly lead: string;
  readonly topics: readonly Topic[];
  readonly sources: Readonly<Record<string, Source>>;
}

const books = import.meta.glob<Notes>('../../top/*/*/notes.json', { import: 'default' });

/** The times are already instants in the release calendar. A period ends at the first instant it does not cover. */
export function periodsOf(topic: Topic, calendar: Calendar): (at: ExactDate) => Period | undefined {
  const instant = (when: string) => {
    const date = calendar.read(when).value;
    if (!date || compareDates(date.from, date.to)) throw new Error(`Give an instant for "${when}".`);
    return date.from;
  };
  const periods = topic.periods.map((period) => ({
    period,
    start: instant(period.start),
    end: instant(period.end),
  }));
  return (at) =>
    periods.find(({ start, end }) => compareDates(at, start) >= 0 && compareDates(at, end) < 0)?.period;
}

function text(tag: string, words: string): HTMLElement {
  const element = document.createElement(tag);
  element.textContent = words;
  return element;
}

function figures(period: Period, notes: Notes): HTMLElement {
  const body = text('div', '');
  body.append(text('small', period.label));
  const numbers = text('dl', '');
  const more = document.createElement('details');
  more.append(text('summary', 'Scope and sources'));
  const cited = new Set<string>();
  for (const row of period.values) {
    const value =
      period.unit === 'money' ? `$${(row.value / 100).toFixed(2)}` : `${(row.value / 10).toFixed(1)}%`;
    numbers.append(text('dt', row.place), text('dd', value));
    const line = text('p', '');
    line.append(text('strong', row.place), ' ', row.scope);
    more.append(line);
    if (row.why) more.append(text('p', row.why));
    for (const source of row.sources) cited.add(source);
  }
  for (const key of cited) {
    const source = notes.sources[key];
    if (!source?.url.startsWith('https://')) throw new Error(`Missing source "${key}".`);
    const link = document.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.title;
    more.append(link, text('small', `${source.publisher} · ${source.published}. ${source.locator}`));
  }
  body.append(numbers, more);
  return body;
}

/** Read notes only when the corresponding layer is selected. A late answer uses the current date. */
export function notesFor(world: string, layer: string, calendar: Calendar) {
  const load = books[`../../top/${world}/${layer}/notes.json`];
  if (!load) return undefined;
  const card = document.createElement('section');
  card.className = 'knowledge';
  card.hidden = true;
  let latest: ExactDate;
  let requested = false;
  let failed = false;
  let show: ((date: ExactDate) => void)[] = [];
  const read = async () => {
    const notes = await load();
    card.replaceChildren(text('h2', notes.title), text('p', notes.lead));
    show = notes.topics.map((topic) => {
      const when = periodsOf(topic, calendar);
      const lines = text('div', '');
      card.append(text('h3', topic.question), text('p', topic.note), lines);
      let last: Period | undefined | null = null;
      return (date: ExactDate) => {
        const next = when(date);
        if (next === last) return;
        lines.replaceChildren(next ? figures(next, notes) : text('small', 'No observation for this date.'));
        last = next;
      };
    });
    if (!card.hidden) for (const update of show) update(latest);
  };
  return {
    card,
    update(on: boolean, date: ExactDate) {
      if (card.hidden === on) card.hidden = !on;
      if (!on) {
        if (failed) requested = false;
        return;
      }
      latest = date;
      if (!requested) {
        requested = true;
        failed = false;
        card.textContent = 'Reading sources…';
        void read().catch(() => {
          card.textContent = 'The notes could not be loaded. Switch the layer off and on to try again.';
          failed = true;
          show = [];
        });
      }
      for (const update of show) update(date);
    },
  };
}
