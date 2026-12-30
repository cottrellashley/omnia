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
    {
      id: 'daylight',
      title: 'Catch the midnight Sun',
      field: 'Interactive lesson',
      words: ['Earth daylight polar night latitude solstice seasons solar time'],
    },
    ...(query.trim() ? borderEntries() : []),
  ];
  return results.filter((item) => {
    const text = [item.title, item.field, ...item.words].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
