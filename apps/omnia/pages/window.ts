/// <reference types="vite/client" />
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId } from '../by-id.ts';
import { type Reading, renderPage } from './book.ts';
import { entryFor, library } from './library.ts';
import { type Mode, placement, STACK_AT } from './placement.ts';
import { type Subject, subjectOf } from './subject.ts';
import './window.css';

const icons = {
  library: 'M2 4h4v16H2zM9 4h3v16H9zM14 5l4-1 4 15-4 1z',
  back: 'M14 5l-7 7 7 7',
  ahead: 'M10 5l7 7-7 7',
  follow: 'M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0M12 2v4m0 12v4M2 12h4m12 0h4M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  pin: 'M8 3h8l-1 7 4 4H5l4-4zM12 14v7',
  left: 'M3 4h18v16H3zM12 4v16M6 7v10m3-10v10',
  right: 'M3 4h18v16H3zM12 4v16M15 7v10m3-10v10',
  free: 'M7 8h14v12H7zM3 15V4h14',
  full: 'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  close: 'M5 5l14 14M19 5L5 19',
};
const icon = (key: keyof typeof icons) =>
  `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;

function tool(key: keyof typeof icons, label: string) {
  const element = document.createElement('button');
  element.type = 'button';
  element.id = `page-${key}`;
  element.innerHTML = icon(key);
  named(element, label);
  return element;
}
function named(button: HTMLButtonElement, label: string) {
  button.title = label;
  button.setAttribute('aria-label', label);
}

export interface Reader {
  toggle(): void;
  read(id: string): void;
  forgetLocal(): void;
  shown(notice: Shown): void;
}

export function makeReader(release: string, travel: (id: string) => void): Reader {
  const host = byId('pages'),
    universe = byId('universe'),
    trigger = byId<HTMLButtonElement>('open-pages');
  const bar = document.createElement('div');
  bar.id = 'page-handle';
  bar.tabIndex = 0;
  bar.title =
    'Drag to move. Double-click to fill or restore. In free mode use arrows to move and Shift with arrows to resize.';
  bar.setAttribute('aria-label', `Pages window. ${bar.title}`);
  const back = tool('back', 'Previous page'),
    ahead = tool('ahead', 'Next page'),
    follow = tool('follow', 'Pin this page');
  const close = tool('close', 'Close Pages (Esc)');
  const gap = document.createElement('span');
  gap.className = 'handle-space';
  const index = tool('library', 'Search Pages');
  index.id = 'page-library-button';
  const indexLabel = document.createElement('span');
  indexLabel.textContent = 'Library';
  index.append(indexLabel);
  bar.append(back, ahead, index, follow, gap);
  const sizes = new Map<Mode, HTMLButtonElement>();
  for (const mode of ['left', 'right', 'free', 'full'] as const) {
    const button = tool(
      mode,
      mode === 'free' ? 'Move and resize' : mode === 'full' ? 'Full screen' : `Dock ${mode}`,
    );
    button.dataset.layout = mode;
    button.onclick = () => {
      where.set(mode);
      if (mode === 'free') bar.focus({ preventScroll: true });
    };
    sizes.set(mode, button);
    bar.append(button);
  }
  bar.append(close);
  const body = document.createElement('div');
  body.id = 'page-scroll';
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  body.setAttribute('aria-label', 'Reading page');
  host.append(bar, body);
  function layout(mode: Mode) {
    const stacked = innerWidth < STACK_AT;
    for (const [which, button] of sizes) {
      button.setAttribute('aria-pressed', String(which === mode));
      if (which === 'left' || which === 'right')
        named(button, `Dock ${stacked ? (which === 'left' ? 'top' : 'bottom') : which}`);
    }
    if (host.hidden) delete universe.dataset.dock;
    // While covered, keep the size of the last visible view. Restoring a dock needs no new picture.
    else if (mode !== 'full') universe.dataset.dock = mode;
    universe.inert = !host.hidden && mode === 'full';
  }
  const where = placement(host, bar, layout);
  window.addEventListener('resize', () => {
    if (host.hidden) return;
    where.resize();
    layout(where.mode());
  });

  let latest: Shown | undefined;
  let follows = true;
  const trail: Reading[] = [];
  let at = -1;
  const keep = () => {
    const record = trail[at];
    if (record) record.scroll = body.scrollTop;
  };
  const showIndex = library(host, body, index, read, () => {
    if (follows && latest) readWorld(latest, subjectOf(latest));
  });
  const controls = () => {
    const id = trail[at]?.subject.id;
    setReadingKey(
      'page',
      !host.hidden && !follows && id && !id.startsWith('local/') && entryFor(id) ? id : undefined,
    );
    back.disabled = at <= 0;
    ahead.disabled = at >= trail.length - 1;
    follow.setAttribute('aria-pressed', String(follows));
    follow.innerHTML = `${icon(follows ? 'follow' : 'pin')}<span>${follows ? 'Following' : 'Pinned'}</span>`;
    named(follow, follows ? 'Pin this page while exploring' : 'Follow the current view');
  };
  function read(subject: Subject) {
    follows = false;
    if (host.hidden) show();
    if (trail[at]?.subject.id === subject.id) {
      showIndex();
      controls();
    } else visit({ release, around: trail[at]?.around ?? [], subject, scroll: 0 });
    body.focus({ preventScroll: true });
  }
  function paint() {
    showIndex();
    const reading = trail[at];
    if (!reading) return;
    host.dataset.subject = reading.subject.id;
    controls();
    renderPage(body, reading, read, (id) => {
      if (where.mode() === 'full' || where.mode() === 'free') where.set('right');
      travel(id);
    });
    body.scrollTop = reading.scroll;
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
    if (!host.contains(document.activeElement)) body.focus({ preventScroll: true });
  }
  function readWorld(shown: Shown, subject: Subject) {
    const current = trail[at];
    if (current && current.release === shown.view.release && current.subject.id === subject.id) {
      if (current.subject.name !== subject.name) {
        current.subject = subject;
        byId('page-title').textContent = subject.name;
      }
      return;
    }
    visit({
      subject,
      release: shown.view.release,
      around: shown.around.map(({ thing, name, isOnGround }) => ({
        id: thing,
        name,
        kind: isOnGround ? 'place' : 'thing',
      })),
      scroll: 0,
    });
  }
  back.onclick = () => see(-1);
  ahead.onclick = () => see(1);
  follow.onclick = () => {
    follows = !follows;
    if (follows && latest) readWorld(latest, subjectOf(latest));
    controls();
  };
  function hide() {
    host.hidden = true;
    showIndex();
    setReadingKey('page', undefined);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.title = 'Open Pages';
    layout(where.mode());
    (document.getElementById('home-open') ?? trigger).focus({ preventScroll: true });
  }
  close.onclick = hide;
  host.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      hide();
    }
  });
  host.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  function show() {
    host.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    trigger.title = 'Close Pages';
    where.resize();
    layout(where.mode());
    if (follows && latest) readWorld(latest, subjectOf(latest));
    if (!trail.length) body.textContent = 'Waiting for the first view…';
    controls();
    body.focus({ preventScroll: true });
  }
  return {
    toggle() {
      if (host.hidden) show();
      else hide();
    },
    forgetLocal() {
      // No previous or next reading may resolve against a different file.
      const local = (r: Reading) => r.subject.id.startsWith('local/');
      showIndex(false, true);
      if (!trail.some(local)) return;
      const prior = trail.slice(0, at + 1).filter((r) => !local(r));
      const rest = trail.slice(at + 1).filter((r) => !local(r));
      trail.splice(0, trail.length, ...prior, ...rest);
      at = Math.max(0, prior.length - 1);
      if (trail.length) paint();
      else {
        at = -1;
        follows = true;
        body.replaceChildren();
        delete host.dataset.subject;
        if (latest) readWorld(latest, subjectOf(latest));
        controls();
      }
    },
    read(id) {
      const subject = entryFor(id);
      if (subject) read(subject);
      else setReadingKey('page', undefined);
    },
    shown(notice) {
      latest = notice;
      if (
        follows &&
        !host.hidden &&
        !body.inert &&
        notice.settled !== 'not here yet' &&
        notice.settled !== 'on its way'
      )
        readWorld(notice, subjectOf(notice));
    },
  };
}
