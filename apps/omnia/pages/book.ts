import { borderChapter } from '../borders/book.ts';
import { chapters, startingPoints } from './chapters.ts';
import { historyArticle } from './history.ts';
import { entryFor } from './library.ts';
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
  select: (subject: Subject, separate: boolean) => void,
  travel: (id: string) => void,
) {
  let separate = false;
  const open = (subject: Subject) => select(subject, separate);
  function present(article: HTMLElement) {
    // Only the active reading owns the title anchor. Several articles can be mounted together.
    article.querySelector('h1')?.removeAttribute('id');
    // History stops and chapter links share this gesture. Visits and downloads keep their own actions.
    article.addEventListener(
      'click',
      (event) => {
        separate = event.ctrlKey || event.metaKey;
      },
      true,
    );
    const links = '.page-link:not([data-download]), .account-next, .account-stops button:not([aria-current])';
    for (const link of article.querySelectorAll<HTMLElement>(links)) {
      link.title = 'Open in a new tab with ⌘-click or Ctrl-click';
    }
    body.replaceChildren(article);
  }
  const account = historyArticle(reading, open, travel);
  if (account) return present(account);
  const { subject, around } = reading;
  const border = borderChapter(subject.id);
  const chapter = border ?? chapters[subject.id];
  const article = document.createElement('article');
  const field = item('div', chapter?.field ?? (subject.kind === 'place' ? 'Geography' : 'In this view'));
  field.className = 'page-field';
  const title = item('h1', subject.name);
  article.append(field, title);
  const links = new Map<string, Subject>();
  if (chapter) {
    article.append(item('p', chapter.lead));
    if (border && reading.release === 'cosmos') {
      const go = item('button', 'Visit in Omnia  ↗');
      go.className = 'account-visit';
      go.type = 'button';
      go.dataset.visit = subject.id;
      go.onclick = () => travel(subject.id);
      article.append(go);
    }
    if (chapter.figure) {
      article.append(
        chapter.figure(reading.figureValue, (value) => {
          reading.figureValue = value;
        }),
      );
    }
    if (chapter.caption) article.append(item('small', chapter.caption));
    article.append(item('h2', chapter.question), item('p', chapter.text));
    if (border) article.append(item('small', border.credit));
    for (const [name, link] of chapter.sources) {
      const source = item('a', `${name} ↗`);
      source.href = link;
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      article.append(source);
    }
    for (const id of chapter.next) {
      const entry = entryFor(id);
      if (entry) links.set(id, entry);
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
    const more = item('div', chapter ? 'Read next' : 'Explore further');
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
  present(article);
}
