import type { NameEntry } from '../../contract/directory.ts';
import type { Release } from '../../contract/release.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Found, Shown } from '../../engine/act/notices.ts';
import type { Dated } from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { whenInWords } from './words.ts';

/*
 * The field in which somebody types the name of a place or a moment, and the list of what goes by it. Whoever takes one of
 * them flies there, in space and in time. As long as nothing is typed, the list names what there is to see.
 */

export interface Finder {
  opened(dated: Dated): void;
  shown(shown: Shown): void;
  found(found: Found): void;
  /** Opens the field, for whoever has the keys at hand. */
  open(): void;
}

/**
 * The date on which something is to be seen. A moment is gone to where it begins. For a thing the date stays as it is while
 * the thing is there. Else it is the present, or the middle of the time in which it was there.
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
  return addSpan(from, spanOf(toNanoseconds(spanBetween(from, until ?? present)), 2n));
}

/** What the page does for whoever takes a name: first the date, so that the thing is there, and then the way to it. */
export function wayTo(
  entry: NameEntry,
  now: ExactDate,
  { present }: Pick<Release, 'present'>,
): readonly Action[] {
  const date = dateFor(entry, now, present);
  return [...(compareDates(date, now) === 0 ? [] : [{ date }]), { fly: { to: entry.at } }];
}

export function makeFinder(place: HTMLElement, act: (action: Action) => void): Finder {
  const [box, field, list, none] = [
    byId('find'),
    byId<HTMLInputElement>('find-words'),
    byId('found'),
    byId('none-found'),
  ];
  let dated: Dated | undefined;
  let now: ExactDate | undefined;
  let entries: readonly NameEntry[] = [];
  /** Which of them the Enter key takes, or none yet. */
  let marked = -1;

  const ask = () => act({ find: field.value });
  const mark = (at: number) => {
    marked = at;
    for (const [index, line] of [...list.children].entries()) {
      line.setAttribute('aria-selected', String(index === at));
      if (index === at) line.scrollIntoView({ block: 'nearest' });
    }
    if (at < 0) field.removeAttribute('aria-activedescendant');
    else field.setAttribute('aria-activedescendant', `found-${at}`);
  };
  const take = (entry: NameEntry | undefined) => {
    if (!entry || !dated || !now) return;
    box.hidePopover();
    // The keys belong to the picture again, so that the arrows turn it and the space bar lets time run.
    place.focus({ preventScroll: true });
    for (const action of wayTo(entry, now, dated.release)) act(action);
  };

  box.addEventListener('beforetoggle', ({ newState }) => {
    if (newState !== 'open') return;
    field.value = '';
    ask();
  });
  field.addEventListener('input', ask);
  field.addEventListener('keydown', (event) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === 'Enter') take(entries[marked]);
    else if (by === undefined || entries.length === 0) return;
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
    shown({ view }) {
      now = view.date;
    },
    found({ found, typed }) {
      // Somebody has typed on since, and the answer to that is on its way.
      if (typed !== field.value || !dated || !now) return;
      entries = found;
      const { release, calendar } = dated;
      const lines = fitted(list, found.length, () => {
        const line = document.createElement('div');
        line.role = 'option';
        line.append(...['strong', 'span', 'time'].map((name) => document.createElement(name)));
        return line;
      });
      for (const [at, line] of lines.entries()) {
        const entry = found[at] as NameEntry;
        line.id = `found-${at}`;
        const date = dateFor(entry, now, release.present);
        const when = compareDates(date, now) === 0 ? '' : whenInWords(date, release, calendar);
        const words = [entry.name, entry.within ?? '', when === entry.name ? '' : when];
        for (const [part, said] of words.entries()) write(line.children[part] as HTMLElement, said);
      }
      const isTyped = typed.trim() !== '';
      none.hidden = found.length > 0;
      list.scrollTop = 0;
      // Nobody is to be sent anywhere by an Enter that was pressed too soon.
      mark(isTyped && found.length > 0 ? 0 : -1);
    },
    open() {
      if (dated && !box.matches(':popover-open')) box.showPopover();
    },
  };
}
