/// <reference types="vite/client" />
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { type Reading, renderPage } from './book.ts';
import { entryFor } from './library.ts';
import { type Subject, subjectOf } from './subject.ts';
import './window.css';

interface Tabs {
  open(id: string, label: string, panel: HTMLElement, close: () => void): void;
  active(): string | undefined;
  remove(id: string): void;
}

export interface Reader {
  read(id: string): void;
  current(): void;
  shown(notice: Shown): void;
  forgetLocal(): void;
  activeChanged(): void;
}

const icons = {
  back: 'M14 5l-7 7 7 7',
  ahead: 'M10 5l7 7-7 7',
  follow: 'M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  pin: 'M8 3h8l-1 7 4 4H5l4-4zM12 14v7',
};
function icon(key: keyof typeof icons) {
  return `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
}

function button(key: keyof typeof icons, label: string) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = `page-${key}`;
  element.innerHTML = icon(key);
  element.title = label;
  element.setAttribute('aria-label', label);
  return element;
}

function neighbours(shown: Shown | undefined): Subject[] {
  return (
    shown?.around.map(({ thing, name, isOnGround }) => ({
      id: thing,
      name,
      kind: isOnGround ? 'place' : 'thing',
    })) ?? []
  );
}

function local(reading: Reading) {
  return reading.subject.id.startsWith('local/');
}

/** Each tab owns its article, its previous readings and the state of its illustrations. */
export function makeReader(release: string, travel: (id: string) => void, tabs: Tabs): Reader {
  type Tab = ReturnType<typeof makeTab>;
  const articles = new Map<string, Tab>();
  let serial = 0;
  let latest: Shown | undefined;
  let active: Tab | undefined;

  function address() {
    const id = active?.pinned();
    setReadingKey('page', id && !id.startsWith('local/') && entryFor(id) ? id : undefined);
  }

  function activeChanged() {
    const next = articles.get(tabs.active() ?? '');
    if (active !== next) {
      active?.identify(false);
      active = next;
      active?.identify(true);
      if (latest) active?.update(latest);
    }
    address();
  }

  function pin(subject: Subject, around: readonly Subject[]) {
    const existing = [...articles.values()].find((tab) => tab.pinned() === subject.id);
    if (existing) existing.select();
    else makeTab({ subject, release, around, scroll: 0 }).select();
  }

  function makeTab(first?: Reading) {
    const id = `read-${++serial}`;
    const panel = document.createElement('section');
    panel.className = 'reading';
    panel.tabIndex = 0;
    const links = document.createElement('nav');
    links.setAttribute('aria-label', 'Article history');
    links.className = 'reading-nav';
    const back = button('back', 'Previous page');
    const ahead = button('ahead', 'Next page');
    const follow = button('follow', 'Follow the current view');
    links.append(back, ahead, follow);
    const body = document.createElement('div');
    body.className = 'reading-copy';
    body.tabIndex = -1;
    panel.append(links, body);

    const trail: Reading[] = [];
    let at = -1;
    let follows = !first;
    const pinned = () => (follows ? undefined : trail[at]?.subject.id);
    const close = () => articles.delete(id);
    function select() {
      const label = follows ? 'Current view' : trail[at]?.subject.name;
      tabs.open(id, label ?? 'Current view', panel, close);
      // Navigating inside the current tab changes its reading without switching tabs.
      activeChanged();
    }
    // The active article alone owns the document anchors used by history and assistive tools.
    function identify(on: boolean) {
      const ids = { back, ahead, follow, scroll: body, title: body.querySelector('h1') };
      for (const [name, element] of Object.entries(ids)) {
        if (!element) continue;
        if (on) element.id = `page-${name}`;
        else element.removeAttribute('id');
      }
      if (on) panel.scrollTop = trail[at]?.scroll ?? 0;
    }
    function controls() {
      back.disabled = at <= 0;
      ahead.disabled = at >= trail.length - 1;
      follow.setAttribute('aria-pressed', String(follows));
      follow.title = follows ? 'Pin this page while exploring' : 'Follow the current view';
      follow.setAttribute('aria-label', follow.title);
      follow.innerHTML = `${icon(follows ? 'follow' : 'pin')}${follows ? 'Following' : 'Pinned'}`;
    }
    function keep() {
      const current = trail[at];
      if (current && panel.clientHeight) current.scroll = panel.scrollTop;
    }
    panel.addEventListener('scroll', keep, { passive: true });
    function paint() {
      controls();
      const reading = trail[at];
      if (!reading) {
        body.textContent = 'Waiting for the first view…';
        return;
      }
      panel.dataset.subject = reading.subject.id;
      renderPage(
        body,
        reading,
        (subject, separate) => {
          if (separate) return pin(subject, reading.around);
          follows = false;
          visit({ subject, release, around: reading.around, scroll: 0 });
          select();
        },
        travel,
      );
      identify(tabs.active() === id);
    }
    function visit(next: Reading) {
      keep();
      trail.splice(at + 1);
      trail.push(next);
      if (trail.length > 50) trail.shift();
      at = trail.length - 1;
      paint();
    }
    function see(offset: number) {
      if (!trail[at + offset]) return;
      keep();
      follows = false;
      at += offset;
      paint();
      select();
    }
    function update(notice: Shown) {
      if (!follows || notice.settled === 'not here yet' || notice.settled === 'on its way') return;
      const subject = subjectOf(notice);
      const current = trail[at];
      if (current?.subject.id === subject.id && current.release === notice.view.release) {
        if (subject.name !== current.subject.name) {
          current.subject = subject;
          const title = body.querySelector('h1');
          if (title) title.textContent = subject.name;
        }
        return;
      }
      visit({ subject, release: notice.view.release, around: neighbours(notice), scroll: 0 });
    }
    function forget() {
      if (!trail.some(local)) return;
      const current = trail[at];
      // A new file can reuse the same ids. Never resolve an old reading against it.
      if (!current || local(current)) {
        tabs.remove(id);
        return;
      }
      const kept = trail.filter((reading) => !local(reading));
      trail.splice(0, trail.length, ...kept);
      at = trail.indexOf(current);
      controls();
    }
    back.onclick = () => see(-1);
    ahead.onclick = () => see(1);
    follow.onclick = () => {
      follows = !follows;
      if (latest) update(latest);
      controls();
      select();
    };
    const tab = { select, identify, update, forget, pinned, follows: () => follows };
    articles.set(id, tab);
    if (first) visit(first);
    else paint();
    return tab;
  }

  return {
    read(id) {
      const label = latest?.names.find((item) => item.thing === id);
      const named: Subject | undefined = label && { id, name: label.name, kind: 'thing' };
      const subject =
        entryFor(id) ??
        neighbours(latest).find((item) => item.id === id) ??
        named ??
        (latest && subjectOf(latest));
      if (subject) pin(subject, neighbours(latest));
      else address();
    },
    current() {
      const live = [...articles.values()].find((tab) => tab.follows());
      (live ?? makeTab()).select();
    },
    shown(notice) {
      latest = notice;
      active?.update(notice);
    },
    forgetLocal() {
      for (const tab of articles.values()) tab.forget();
    },
    activeChanged,
  };
}
