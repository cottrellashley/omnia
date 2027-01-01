import { isStill } from '../../contract/time/pace.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { activity } from './activities.ts';
import { coordinates } from './attention.ts';
import { byId, write } from './by-id.ts';
import { destinations } from './destinations.ts';
import { echoLesson } from './echo.ts';
import { learningPanel, panelEdition } from './learning.ts';
import { daylightLesson } from './lesson.ts';
import type { Look } from './look.ts';
import { nearbyReadings, tileFocus } from './tile-state.ts';
import { activityShelf, chooseType, type LoadLayer, viewShelf } from './workspace.ts';
import './light.css';
import './tile.css';
import './learning.css';
import './sheets.css';
import './special-pages.css';
import './workspace.css';
import { makeTabs } from './tabs.ts';

const tools = {
  learn: 'Theory Space',
  daylight: 'Daylight',
  echo: 'Light echo',
  time: 'Time controls',
  scale: 'Zoom controls',
  history: 'History',
  borders: 'Borders',
  find: 'Search',
  library: 'Library',
  views: 'Views',
  guide: 'Guide',
  credits: 'Sources',
};
type Tool = keyof typeof tools;
interface Actions {
  loadLayer: LoadLayer;
  read(id?: string): void;
  find(): void;
  request?(id: string): void;
  changed(lesson: boolean, learning: boolean): void;
  leave(id: Tool): void;
}

/** The overview, instruments, and articles share one window. Only the overview always tracks the picture. */
export function setUpHome(actions: Actions) {
  chooseType();
  const views = viewShelf(actions.loadLayer);
  const travel = destinations();
  const echo = echoLesson();
  const lesson = daylightLesson(actions.read);
  const library = byId<HTMLInputElement>('library-words');
  const list = byId('catalog');
  function showMaps() {
    byId('maps').hidden = byId('history').hidden || !!library.value.trim();
  }
  new MutationObserver(showMaps).observe(byId('history'), { attributeFilter: ['hidden'] });
  const shelf = activityShelf(go, (id) => tabs.has(id));
  const learning = activity('learn')
    ? learningPanel({
        open: go,
        request: (id) => actions.request?.(id),
        title: (title) => tabs.rename('learn', title),
        home: () => tabs.open('home', 'Home', byId('home'), () => {}),
      })
    : undefined;
  byId('open-learn').hidden = !learning;
  const tabs = makeTabs(() => {
    const active = !byId('daylight').hidden && !byId('pages').hidden;
    const covered = byId('tile-body').inert;
    if (!active || covered) lesson.pause();
    if (byId('echo').hidden || byId('pages').hidden || covered) echo.pause();
    if (!byId('views').hidden) views.sync();
    if (!byId('library').hidden) shelf(library.value);
    const reading = !!learning && !byId('learn').hidden && !byId('pages').hidden;
    learning?.changed(reading && !covered);
    actions.changed(active, reading);
  });
  let subject = '';
  let nearby: string[] = [];
  let first: string[] = [];
  async function browse() {
    const query = library.value;
    showMaps();
    const found = shelf(query);
    const pages = await import('./pages/library.ts').catch(() => undefined);
    if (library.value !== query) return;
    if (!pages) {
      list.textContent = 'The library could not load. Check your connection and try again.';
      return;
    }
    const entries = pages.findPages(query).filter((item) => !activity(item.id));
    if (!query.trim()) {
      const rank = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);
      entries.sort((a, b) => rank(a.id) - rank(b.id));
    }
    byId('reading-title').hidden = !entries.length;
    list.replaceChildren(
      ...entries.map(({ id, title, field }) => {
        const item = entry(id, title, actions.read);
        const note = document.createElement('small');
        note.textContent = field;
        item.prepend(note);
        return item;
      }),
    );
    if (!entries.length && !found) list.textContent = 'No pages match this search.';
  }
  library.addEventListener('input', () => void browse());
  function go(id: Tool) {
    if (id === 'learn' && !learning) return;
    if (id === 'find' && learning?.find()) return;
    const panel = byId(['history', 'borders', 'time', 'scale'].includes(id) ? `${id}-page` : id);
    // Give the current subject first place on entry. Keep the order still while someone reads.
    if (id === 'library') first = [subject, ...nearby];
    const name = id === 'learn' ? learning?.title() : undefined;
    tabs.open(id, name || tools[id], panel, () => {
      if (id === 'learn') learning?.close();
      actions.leave(id);
    });
    if (id === 'daylight') lesson.start();
    if (id === 'echo') echo.open();
    if (id === 'find') actions.find();
    if (id === 'credits') byId<HTMLDetailsElement>('sources').open = true;
    if (id === 'library') void browse();
  }
  if (learning) {
    byId('return-page').addEventListener(
      'click',
      (event) => {
        if (learning.back()) event.stopImmediatePropagation();
      },
      true,
    );
  }
  byId('new-tab').onclick = () => go('find');
  byId('home-time').onclick = () => go('time');
  byId('home-scale').onclick = () => go('scale');
  byId('follow-view').onclick = () => actions.read();
  let selection: string | undefined;
  byId('card-name').onclick = () => actions.read(selection);
  byId('open-pages').onclick = () => actions.read(subject);
  byId('owed').addEventListener('click', () => go('credits'), true);
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-go]')) {
    button.onclick = () => go(button.dataset.go as Tool);
  }
  function study(id: string) {
    go('learn');
    learning?.navigate(id);
  }
  if (panelEdition) byId('open-learn').onclick = () => study('map');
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
  const status = byId('pointing');
  const home = byId('home');
  const title = byId('home-title');
  const width = byId('home-width');
  const abbreviated = byId('width-abbr');
  const date = byId('home-date');
  const day = byId('date-day');
  const hour = byId('date-hour');
  const zone = byId('date-zone');
  const related = byId('connections');
  let previous = '';
  function shown(notice: Shown, look: Look) {
    views.shown(notice, look);
    for (const [from, to] of fields) {
      const value = from.textContent || '—';
      if (value === to.textContent) continue;
      write(to, value);
      if (to === width) {
        const short = value.replace(/ light years?$/, ' ly');
        write(abbreviated, short === value ? '' : short);
        byId('home-scale').title = `Adjust zoom · ${value}`;
      }
      if (to === date) {
        const [when, time] = value.split(', ');
        const short = (when ?? value)
          .replace(/^(\d+ [A-Za-z]{3})[a-z]+ (?=\d)/, '$1 ')
          .replace(/(.+) after the Big Bang$/, 'Big Bang + $1')
          .replace('million years', 'Myr')
          .replace('billion years', 'Gyr')
          .replace('seconds', 's');
        write(day, short);
        write(hour, time?.replace(/ UTC$/, '') ?? '');
        write(zone, time?.endsWith(' UTC') ? 'UTC' : '');
        byId('home-time').title = `Adjust time · ${value}`;
      }
    }
    const focus = tileFocus(notice, look);
    learning?.shown(notice, look, focus, date.textContent);
    const { id, name } = focus.subject;
    selection = look.picked?.id;
    home.toggleAttribute('data-attending', focus.over || !!look.marked || !!look.picked);
    write(byId('attention-label'), focus.label);
    write(byId('field'), focus.context ? '' : focus.field);
    const compact = byId('rest-spot');
    const location = focus.over ? look.point : look.marked;
    compact.hidden = !location;
    if (location) write(compact, coordinates(location));
    status.hidden = !focus.over;
    if (focus.over) write(status, [name, focus.field].filter(Boolean).join('  ·  '));
    lesson.locate(focus.latitude);
    const step = look.view.id === id ? undefined : notice.around.find((item) => item.thing === id);
    const span = step?.width ?? notice.view.width;
    echo.width(span);
    home.toggleAttribute('data-ticking', !isStill(notice.view.pace));
    travel(notice, focus.over || look.picked ? id : undefined);
    if (subject !== id || title.textContent !== name) {
      subject = id;
      write(title, name);
      if (name.startsWith('The ')) {
        const article = document.createElement('span');
        article.className = 'article';
        article.textContent = 'The ';
        title.replaceChildren(article, name.slice(4));
      }
      title.toggleAttribute('data-long', name.replace(/^The /, '').length > 11);
      write(byId('related-name'), name.replace(/^The /, ''));
      byId('open-pages').title = `Read about ${name}`;
      tabs.rest();
    }
    const readings = nearbyReadings(notice, id);
    const key = JSON.stringify(readings);
    if (key === previous) return;
    previous = key;
    nearby = readings.map(([id]) => id);
    byId('context').hidden = !readings.length;
    related.replaceChildren(...readings.map(([key, label]) => entry(key, label, actions.read)));
  }
  return { tabs, go, study, shown, overview: () => tabs.open('home', 'Home', byId('home'), () => {}) };
}

function entry(id: string, title: string, read: (id: string) => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.entry = id;
  button.textContent = title;
  button.onclick = () => read(id);
  return button;
}
