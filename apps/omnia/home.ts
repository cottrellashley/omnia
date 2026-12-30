import { isStill } from '../../contract/time/pace.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { coordinates } from './attention.ts';
import { byId, write } from './by-id.ts';
import { echoLesson } from './echo.ts';
import { daylightLesson } from './lesson.ts';
import type { Look } from './look.ts';
import { portrait } from './portrait.ts';
import { nearbyReadings, tileFocus } from './tile-state.ts';
import './light.css';
import './tile.css';
import { makeTabs } from './tabs.ts';

const tools = {
  daylight: 'Daylight',
  echo: 'Light echo',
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
  const draw = portrait();
  const echo = echoLesson();
  scaleShortcuts();
  const lesson = daylightLesson(actions.read);
  const tabs = makeTabs(() => {
    const active = !byId('daylight').hidden && !byId('pages').hidden;
    if (!active) lesson.pause();
    if (byId('echo').hidden || byId('pages').hidden) echo.pause();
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
    if (id === 'echo') echo.open();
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
  const status = byId('pointing');
  const home = byId('home');
  const title = byId('home-title');
  const related = byId('connections');
  let previous = '';
  function shown(notice: Shown, look: Look) {
    for (const [from, to] of fields) write(to, from.textContent || '—');
    const focus = tileFocus(notice, look);
    const { id, name } = focus.subject;
    selection = look.picked?.id;
    write(byId('attention-label'), focus.label);
    write(byId('field'), focus.context || focus.field);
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
    const scenic = !!focus.sky;
    home.toggleAttribute('data-sky', scenic);
    const invite = byId('daylight-invite');
    if (invite.hidden === scenic || byId('echo-invite').hidden !== scenic) {
      invite.hidden = !scenic;
      byId('echo-invite').hidden = scenic;
    }
    draw(span, focus.picture, !!step, focus.sky);
    if (subject !== id || title.textContent !== name) {
      subject = id;
      write(title, name);
      byId('open-pages').title = `Read about ${name}`;
      tabs.rest();
    }
    const readings = nearbyReadings(notice, id);
    const key = JSON.stringify(readings);
    if (key === previous) return;
    previous = key;
    byId('context').hidden = !readings.length;
    related.replaceChildren(...readings.map(([key, label]) => entry(key, label, actions.read)));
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

/** The existing menu owns persistence, placement and commands. Mirror its state
 * here so the two instruments can be shown or put away without leaving Home. */
function scaleShortcuts() {
  for (const kind of ['time', 'zoom']) {
    const button = byId(`show-${kind}`);
    const toggle = byId('on-world').querySelector<HTMLButtonElement>(`[data-world-scale="${kind}"]`);
    if (!toggle) continue;
    button.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">
      <path d="M2 12Q12 -1 22 12Q12 25 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="shut" d="M4 4L20 20"/>
    </svg>`;
    const reflect = () => {
      button.setAttribute('aria-pressed', toggle.getAttribute('aria-pressed') ?? 'false');
      button.title = toggle.title;
    };
    button.onclick = () => toggle.click();
    new MutationObserver(reflect).observe(toggle, { attributes: true, attributeFilter: ['aria-pressed'] });
    reflect();
  }
}
