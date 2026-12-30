import type { Shown } from '../../engine/act/notices.ts';
import { coordinates } from './attention.ts';
import { byId, write } from './by-id.ts';
import { daylight, solarMoment } from './daylight.ts';
import { clock, duration, skyCanvas } from './horizon.ts';
import { daylightLesson } from './lesson.ts';
import type { Look } from './look.ts';
import { chapters, startingPoints } from './pages/chapters.ts';
import './light.css';
import { makeTabs } from './tabs.ts';

const tools = {
  daylight: 'Daylight',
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
  changed(lesson: boolean): void;
  leave(id: Tool): void;
}

/** The overview, instruments, and articles share one window. Only the overview always tracks the picture. */
export function setUpHome(actions: Actions) {
  const sky = skyCanvas(byId<HTMLCanvasElement>('here-sky'));
  const lesson = daylightLesson(actions.read);
  const tabs = makeTabs(() => {
    const active = !byId('daylight').hidden && !byId('pages').hidden;
    if (!active) lesson.pause();
    actions.changed(active);
  });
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
    if (id === 'daylight') lesson.start();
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
  let selection: string | undefined;
  byId('card-name').onclick = () => actions.read(selection);
  byId('open-pages').onclick = () => actions.read(subject);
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
  const earth = 'block:cosmos/earth';
  const invite = byId('daylight-invite');
  const status = byId('pointing');
  function shown(notice: Shown, look: Look) {
    for (const [from, to] of fields) write(to, from.textContent || '—');
    trace('time-trace', byId('date-here').style.left);
    trace('scale-trace', byId('width-here').style.top);
    const { view, picked, pointed, point, marked, centre, body } = look;
    selection = picked?.id;
    const hovering = !!(pointed || point);
    const target = pointed ?? (point ? view : (picked ?? view));
    const { id, name, kind } = target;
    const where = hovering ? point : (marked ?? centre);
    const chapter = chapters[id];
    const label = hovering ? 'Pointing at' : picked || marked ? 'Selected' : 'In view';
    const field =
      where && (id === body || kind === 'place' || point || marked)
        ? coordinates(where)
        : (chapter?.field ?? (kind === 'place' ? 'Geography' : ''));
    write(byId('attention-label'), label);
    write(byId('field'), field);
    const compact = byId('rest-spot');
    compact.hidden = !(hovering ? point : marked);
    if (!compact.hidden && where) write(compact, coordinates(where));
    status.hidden = !hovering;
    if (hovering) write(status, name + (where ? `  ·  ${coordinates(where)}` : ''));
    const globe = body === earth ? (marked ?? centre) : undefined;
    lesson.locate(globe?.[1]);
    const local =
      body === earth && where && (id === earth || point || marked || kind === 'place')
        ? solarMoment(notice.view.date, where[0])
        : undefined;
    const scenic = !!local || id === earth;
    invite.hidden = !scenic;
    if (scenic) {
      const location =
        local && where ? { ...local, latitude: where[1] } : { latitude: 70, month: 5, hour: 0 };
      sky(location);
      const { hours } = daylight(location.latitude, location.month, location.hour);
      write(byId('here-hours'), local ? `${duration(hours)} of daylight` : 'June at 70° N');
      write(byId('here-time'), `${clock(location.hour)} solar time`);
    }
    const root = byId('home');
    const changed = root.hasAttribute('data-sky') !== scenic;
    if (!changed && id === subject && name === byId('home-title').textContent) return;
    root.toggleAttribute('data-sky', scenic);
    subject = id;
    write(byId('home-title'), name);
    const nearby = notice.around.filter((step) => step.thing !== id).reverse();
    const related = chapter?.next ?? (scenic ? [earth, 'block:cosmos/sun', 'block:cosmos/moon'] : []);
    const keys = new Set([
      ...related,
      ...nearby.map((step) => step.thing),
      ...(startingPoints[notice.view.release] ?? []),
    ]);
    keys.delete(id);
    const connections = [...keys].slice(0, 3).map((key) => {
      const title = chapters[key]?.name ?? nearby.find((step) => step.thing === key)?.name ?? key;
      return entry(key, scenic ? title.replace(/^The /, '') : title, actions.read);
    });
    byId('context').hidden = !connections.length;
    byId('connections').replaceChildren(...connections);
    const parent = notice.around[notice.around.findIndex((step) => step.thing === id) - 1];
    write(byId('lead'), chapter?.lead ?? (parent ? `Part of ${parent.name.replace(/^The /, 'the ')}.` : ''));
    write(byId('question'), scenic ? 'Read' : (chapter?.question ?? `Read about ${name}`));
    byId('open-pages').title = chapter?.question ?? `Read about ${name}`;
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
