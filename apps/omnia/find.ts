import type { NameEntry, TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Release } from '../../contract/release.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  type Span,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Found, Shown } from '../../engine/act/notices.ts';
import { activity } from './activities.ts';
import type { Dated } from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { meant } from './meant.ts';
import { whenInWords } from './words.ts';

/*
 * The field in which somebody types the name of a place or a moment, and the list of what goes by it. Whoever takes one of
 * them flies there, in space and in time. As long as nothing is typed, the list names what there is to see.
 */

export interface Finder {
  opened(dated: Dated): void;
  /** What took place in the block, and so how sure the date of each moment is. */
  happened(happened: readonly TimeEntry[]): void;
  shown(shown: Shown): void;
  found(found: Found): void;
  /** Opens the field, for whoever has the keys at hand. */
  open(): void;
}

/**
 * The date on which something is to be seen. A moment is gone to where it begins. For a thing the date stays as it is while
 * the thing is there. Else it is the present, or the middle of the time in which it was there. For a town that was left it
 * is one on which that was as large as ever.
 */
export function dateFor(
  { of, from, until }: Pick<NameEntry, 'of' | 'from' | 'until'>,
  now: ExactDate,
  present: ExactDate,
): ExactDate {
  if ('happening' in of) return from;
  const isThere = (date: ExactDate) => {
    return compareDates(from, date) <= 0 && (!until || compareDates(date, until) < 0);
  };
  if (isThere(now)) return now;
  if (isThere(present)) return present;
  if ('town' in of && of.town) return of.town.largest;
  return addSpan(from, spanOf(toNanoseconds(spanBetween(from, until ?? present)), 2n));
}

/** How far off the date of a moment may lie, by the name that the block has for it. */
export type Doubts = ReadonlyMap<Id, Span>;

/** Nothing but the hour changes for a town, so that nobody comes there by night. */
const A_DAY: Span = { days: 1, nanoseconds: 0 };

/** What the page does for whoever takes a name: first the date, so that the thing is there, and then the way to it. */
export function wayTo(
  entry: NameEntry,
  now: ExactDate,
  { present }: Pick<Release, 'present'>,
  doubts: Doubts = new Map(),
): readonly Action[] {
  const { of, from } = entry;
  const date = dateFor(entry, now, present);
  if ('town' in of && of.town) {
    const { largest: _, ...place } = of.town;
    const flight: Action = { fly: 'thing' in of ? { to: of.thing, width: place.width } : { place } };
    return [{ ...meant(date, A_DAY), over: place }, flight];
  }
  const flight: Action = { fly: { to: entry.at } };
  if (compareDates(date, now) === 0) return [flight];
  if ('happening' in of) return [meant(date, doubts.get(of.happening)), flight];
  // The middle of the time in which a thing was there stands for all of that time.
  return [compareDates(date, present) === 0 ? { date } : meant(date, spanBetween(from, date)), flight];
}

/** At a pace of a year in each second a date is told by its year alone. */
const BY_YEARS: Pace = { days: 366, nanoseconds: 0 };

/**
 * What stands beside a name in the list: the date that it leads to, where that is another one. For a town it is the year,
 * because nobody knows more of that than in which year it was how large.
 */
export function whenBeside(
  entry: Pick<NameEntry, 'name' | 'of' | 'from' | 'until'>,
  now: ExactDate,
  { release, calendar }: Dated,
): string {
  const date = dateFor(entry, now, release.present);
  if (compareDates(date, now) === 0) return '';
  const isTown = 'town' in entry.of && entry.of.town !== undefined;
  const when = whenInWords(date, release, calendar, isTown ? BY_YEARS : STILL);
  return when === entry.name ? '' : when;
}

export function makeFinder(
  place: HTMLElement,
  act: (action: Action) => void,
  overview: () => void,
  read: (id: string) => void,
): Finder {
  const [box, field, list, none] = [
    byId('find'),
    byId<HTMLInputElement>('find-words'),
    byId('found'),
    byId('none-found'),
  ];
  const finding = byId('finding');
  const index = byId('index');
  const readings = byId('read-results');
  async function suggest(query: string) {
    // World results still work if the optional catalogue is unavailable.
    const catalogue = await import('./pages/library.ts').catch(() => undefined);
    if (!catalogue || field.value !== query) return;
    const pages = catalogue
      .findPages(query)
      .sort(
        (a, b) =>
          Number(b.title.toLowerCase().includes(query.toLowerCase())) -
          Number(a.title.toLowerCase().includes(query.toLowerCase())),
      )
      .slice(0, 3);
    readings.replaceChildren(
      ...pages.map(({ id, title }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.entry = id;
        button.dataset.action = activity(id)?.kind ?? 'Read';
        button.textContent = title;
        button.onclick = () => read(id);
        return button;
      }),
    );
    readings.hidden = !pages.length;
    if (pages.length) none.hidden = true;
  }
  let dated: Dated | undefined;
  let now: ExactDate | undefined;
  let doubts: Doubts = new Map();
  let entries: readonly NameEntry[] = [];
  /** Which of them the Enter key takes, or none yet. */
  let marked = -1;

  const mark = (at: number) => {
    marked = at;
    for (const [index, line] of [...list.children].entries()) {
      line.setAttribute('aria-selected', String(index === at));
      if (index === at) line.scrollIntoView({ block: 'nearest' });
    }
    if (at < 0) field.removeAttribute('aria-activedescendant');
    else field.setAttribute('aria-activedescendant', `found-${at}`);
  };
  const ask = () => {
    // A click or Enter before the answer arrives must never take the previous result.
    entries = [];
    mark(-1);
    list.hidden = true;
    none.hidden = true;
    finding.hidden = false;
    field.setAttribute('aria-expanded', 'false');
    index.hidden = Boolean(field.value.trim());
    readings.hidden = true;
    if (index.hidden) void suggest(field.value);
    box.scrollTop = 0;
    act({ find: field.value });
  };
  const take = (entry: NameEntry | undefined) => {
    if (!entry || !dated || !now) return;
    overview();
    // The keys belong to the picture again, so that the arrows turn it and the space bar lets time run.
    place.focus({ preventScroll: true });
    for (const action of wayTo(entry, now, dated.release, doubts)) act(action);
  };

  field.addEventListener('input', ask);
  field.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Enter' && /^block:\S+$/.test(field.value.trim())) act({ choose: field.value.trim() });
    else if (event.key === 'Enter') {
      if (marked < 0 && finding.hidden && !readings.hidden) readings.querySelector('button')?.click();
      else take(entries[marked]);
    } else if (by === undefined || entries.length === 0) return;
    else if (marked < 0) mark(by > 0 ? 0 : entries.length - 1);
    else mark((marked + by + entries.length) % entries.length);
    event.preventDefault();
  });
  list.addEventListener('click', ({ target }) => {
    take(entries[[...list.children].findIndex((line) => target instanceof Node && line.contains(target))]);
  });

  return {
    opened(given) {
      dated = given;
    },
    happened(given) {
      doubts = new Map(given.map(({ id, life }) => [id, life.start.doubt]));
    },
    shown({ view }) {
      now = view.date;
    },
    found({ found, typed }) {
      // Somebody has typed on since, and the answer to that is on its way.
      if (typed !== field.value || !dated || !now) return;
      finding.hidden = true;
      entries = found;
      const lines = fitted(list, found.length, () => {
        const line = document.createElement('div');
        line.role = 'option';
        line.append(...['strong', 'span', 'time'].map((name) => document.createElement(name)));
        return line;
      });
      for (const [at, line] of lines.entries()) {
        const entry = found[at] as NameEntry;
        line.id = `found-${at}`;
        const words = [entry.name, entry.within ?? '', whenBeside(entry, now, dated)];
        for (const [part, said] of words.entries()) write(line.children[part] as HTMLElement, said);
      }
      const isTyped = typed.trim() !== '';
      none.hidden = found.length > 0 || !readings.hidden;
      list.hidden = found.length === 0;
      field.setAttribute('aria-expanded', String(!list.hidden));
      list.scrollTop = 0;
      mark(isTyped && found.length > 0 ? 0 : -1);
    },
    open() {
      field.focus();
      field.select();
      if (dated) ask();
    },
  };
}
