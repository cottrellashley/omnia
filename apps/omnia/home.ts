import type { Shown } from '../../engine/act/notices.ts';
import { byId, write } from './by-id.ts';
import { chapters, startingPoints } from './pages/chapters.ts';
import { subjectOf } from './pages/subject.ts';
import { makeTabs } from './tabs.ts';

const tools = {
  time: 'Time',
  scale: 'Scale',
  history: 'History',
  borders: 'Borders',
  find: 'Explore',
  library: 'Library',
  guide: 'Guide',
  credits: 'Sources',
};
type Tool = keyof typeof tools;
interface Actions {
  read(id?: string): void;
  find(): void;
  changed(): void;
  leave(id: Tool): void;
}

/** The overview, instruments, and articles share one window. Only the overview always tracks the picture. */
export function setUpHome(actions: Actions) {
  const tabs = makeTabs(actions.changed);
  let subject = '';
  const library = byId<HTMLInputElement>('library-words');
  const list = byId('catalog');
  async function browse() {
    const pages = await import('./pages/library.ts').catch(() => undefined);
    if (!pages) {
      list.textContent = 'The library could not load. Check your connection and try again.';
      return;
    }
    const entries = pages.findPages(library.value);
    list.replaceChildren(
      ...entries.map(({ id, title, field }) => {
        const item = entry(id, title, actions.read);
        const note = document.createElement('small');
        note.textContent = field;
        item.prepend(note);
        return item;
      }),
    );
    if (!entries.length) list.textContent = 'No pages match this search.';
  }
  library.addEventListener('input', () => void browse());
  function go(id: Tool) {
    const panel = byId(['history', 'borders', 'time', 'scale'].includes(id) ? `${id}-page` : id);
    tabs.open(id, tools[id], panel, () => actions.leave(id));
    if (id === 'find') actions.find();
    if (id === 'credits') byId<HTMLDetailsElement>('sources').open = true;
    if (id === 'library') {
      void browse();
      library.focus();
      library.select();
    }
  }
  byId('new-tab').onclick = () => go('find');
  byId('home-time').onclick = () => go('time');
  byId('home-scale').onclick = () => go('scale');
  byId('page-library-button').onclick = () => go('library');
  byId('follow-view').onclick = () => actions.read();
  byId('card-name').onclick = byId('open-pages').onclick = () => actions.read(subject);
  byId('owed').addEventListener('click', () => go('credits'), true);
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-go]')) {
    button.onclick = () => go(button.dataset.go as Tool);
  }
  document.addEventListener('keydown', (event) => {
    if (
      event.defaultPrevented ||
      event.key !== '?' ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey
    )
      return;
    if (event.target instanceof Element && event.target.closest('input,select,textarea,[contenteditable]'))
      return;
    event.preventDefault();
    go('guide');
  });

  const fields = (
    [
      ['moment', 'home-date'],
      ['speed', 'home-speed'],
      ['width-now', 'home-width'],
    ] as const
  ).map(([from, to]) => [byId(from), byId(to)] as const);
  function shown(notice: Shown) {
    for (const [from, to] of fields) write(to, from.textContent || '—');
    trace('time-trace', byId('date-here').style.left);
    trace('scale-trace', byId('width-here').style.top);
    const { id, name, kind } = subjectOf(notice);
    if (id === subject && name === byId('home-title').textContent) return;
    subject = id;
    write(byId('home-title'), name);
    const chapter = chapters[id];
    write(byId('field'), chapter?.field ?? (kind === 'place' ? 'Geography' : ''));
    const nearby = notice.around
      .filter((step) => step.thing !== id)
      .reverse()
      .slice(0, 3);
    const related = chapter?.next ?? startingPoints[notice.view.release];
    const connections = related
      ? related.slice(0, 3).map((key) => entry(key, chapters[key]?.name ?? key, actions.read))
      : nearby.map((step) => entry(step.thing, step.name, actions.read));
    byId('context').hidden = !connections.length;
    byId('connections').replaceChildren(...connections);
    const parent = notice.around[notice.around.findIndex((step) => step.thing === id) - 1];
    write(byId('lead'), chapter?.lead ?? (parent ? `Part of ${parent.name.replace(/^The /, 'the ')}.` : ''));
    write(byId('question'), chapter?.question ?? `Read about ${name}`);
    tabs.rest();
  }
  return { tabs, go, shown, overview: () => tabs.open('home', 'Home', byId('home'), () => {}) };
}

function entry(id: string, title: string, read: (id: string) => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.entry = id;
  button.textContent = title;
  button.onclick = () => read(id);
  return button;
}

function trace(id: string, position: string) {
  const mark = byId(id);
  if (position && mark.style.getPropertyValue('--at') !== position) mark.style.setProperty('--at', position);
}
