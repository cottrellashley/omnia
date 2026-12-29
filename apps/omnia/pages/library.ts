import { borderEntries, borderEntry } from '../borders/book.ts';
import { dated, events, sequence, subjects } from '../history/chronicle.ts';
import { articleFor, collections, pageKey, revolution, startOf } from '../history/collections.ts';
import { chapters } from './chapters.ts';
import type { Subject } from './subject.ts';

/** The key of a reading can name a chapter, an idea or a particular episode in a story. */
export function entryFor(id: string): Subject | undefined {
  const border = borderEntry(id);
  if (border) return { id, name: border.title, kind: 'thing' };
  const note = articleFor(id);
  if (note) return { id, name: note.feature.title, kind: 'thing' };
  const event = events.get(id);
  const story = subjects.get(event?.story ?? id);
  const name = story?.title ?? (Object.hasOwn(chapters, id) ? chapters[id]?.name : undefined);
  return name ? { id, name, kind: 'thing' } : undefined;
}

export function findPages(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/);
  const results = [
    ...[...subjects.values()].map((s) => ({
      id: s.id,
      title: s.title,
      field: s.kind,
      words: [s.lead, s.question, s.text],
    })),
    ...Object.entries(chapters).map(([id, c]) => ({
      id,
      title: c.name,
      field: c.field,
      words: [c.lead, c.question, c.text],
    })),
    ...collections()
      .filter((m) => m !== revolution)
      .flatMap((m) =>
        m.features.map((f) => ({
          id: pageKey(m, f),
          title: f.title,
          field: `${m.title} · ${startOf(f)}`,
          words: [f.group, f.text, f.source],
        })),
      ),
    ...sequence.map((e) => ({
      id: e.id,
      title: e.title,
      field: `${e.place} · ${dated(e)}`,
      words: [subjects.get(e.story)?.title, e.text],
    })),
    ...(query.trim() ? borderEntries() : []),
  ];
  return results.filter((item) => {
    const text = [item.title, item.field, ...item.words].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Search belongs to the book. The reader's current article stays mounted underneath this index. */
export function library(
  host: HTMLElement,
  body: HTMLElement,
  button: HTMLButtonElement,
  read: (subject: Subject) => void,
  resume: () => void,
) {
  const index = document.createElement('section');
  index.id = 'page-library';
  index.hidden = true;
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Search subjects, places and events';
  input.setAttribute('aria-label', 'Search Pages');
  const list = document.createElement('div');
  index.append(input, list);
  host.append(index);
  button.setAttribute('aria-controls', index.id);
  button.setAttribute('aria-expanded', 'false');
  const toggle = (show: boolean) => {
    index.hidden = !show;
    body.inert = show;
    button.setAttribute('aria-expanded', String(show));
    if (show) {
      refresh();
      input.focus();
      input.select();
    }
  };
  function refresh() {
    list.replaceChildren();
    for (const { id, title, field } of findPages(input.value)) {
      const item = document.createElement('button');
      item.type = 'button';
      const label = document.createElement('span');
      label.textContent = field;
      item.append(title, label);
      item.dataset.entry = id;
      item.onclick = () => {
        const subject = entryFor(id);
        if (!subject) return;
        toggle(false);
        read(subject);
      };
      list.append(item);
    }
    if (!list.childElementCount) list.textContent = 'No matching pages.';
    list.scrollTop = 0;
  }
  input.oninput = refresh;
  input.onkeydown = (e) => {
    const first = list.querySelector('button');
    if (e.key === 'Enter') first?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      first?.focus();
    }
  };
  button.onclick = () => {
    toggle(Boolean(index.hidden));
    if (index.hidden) resume();
  };
  index.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      toggle(false);
      resume();
      button.focus();
    }
  };
  return (show = false, reset = false) => {
    if (reset) input.value = '';
    toggle(show);
    if (!show) list.replaceChildren();
  };
}
