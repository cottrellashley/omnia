import { chapters, startingPoints } from './chapters.ts';
import { historyArticle } from './history.ts';
import type { Subject } from './subject.ts';

export interface Reading {
  subject: Subject;
  readonly release: string;
  readonly around: readonly Subject[];
  scroll: number;
  figureValue?: number;
}

function item<K extends keyof HTMLElementTagNameMap>(tag: K, words: string) {
  const node = document.createElement(tag);
  node.textContent = words;
  return node;
}

export function renderPage(
  body: HTMLElement,
  reading: Reading,
  open: (subject: Subject) => void,
  travel: (id: string) => void,
) {
  const account = historyArticle(reading, open, travel);
  if (account) {
    body.replaceChildren(account);
    return;
  }
  const { subject, around } = reading;
  const chapter = chapters[subject.id];
  const article = document.createElement('article');
  const field = item('div', chapter?.field ?? (subject.kind === 'place' ? 'Geography' : 'In this view'));
  field.className = 'page-field';
  const title = item('h1', subject.name);
  title.id = 'page-title';
  article.append(field, title);
  const links = new Map<string, Subject>();
  if (chapter) {
    article.append(item('p', chapter.lead));
    if (chapter.figure) {
      article.append(
        chapter.figure(reading.figureValue, (value) => {
          reading.figureValue = value;
        }),
      );
      if (chapter.caption) article.append(item('small', chapter.caption));
    }
    article.append(item('h2', chapter.question), item('p', chapter.text));
    for (const [name, link] of chapter.sources) {
      const source = item('a', `${name} ↗`);
      source.href = link;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      article.append(source);
    }
    for (const id of chapter.next) {
      const entry = chapters[id];
      if (entry) links.set(id, { id, name: entry.name, kind: 'thing' });
    }
  }
  if (!chapter) {
    const index = around.findIndex((step) => step.id === subject.id);
    const parent = around[index - 1];
    article.append(
      item(
        'p',
        parent
          ? `Part of ${parent.name.replace(/^The /, 'the ')}.`
          : 'Explore the places and objects in this view.',
      ),
    );
    for (const step of around) if (step.id !== subject.id) links.set(step.id, step);
    for (const id of startingPoints[reading.release] ?? []) {
      const entry = chapters[id];
      if (entry && !links.has(id)) links.set(id, { id, name: entry.name, kind: 'thing' });
    }
  }
  if (links.size) {
    const more = item('div', chapter ? 'Read next' : 'Explore in Pages');
    more.className = 'page-field';
    article.append(more);
    for (const entry of links.values()) {
      const button = item('button', entry.name);
      button.type = 'button';
      button.className = 'page-link';
      button.onclick = () => open(entry);
      article.append(button);
    }
  }
  body.replaceChildren(article);
}
