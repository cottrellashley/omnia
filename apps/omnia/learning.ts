import type { Shown } from '../../engine/act/notices.ts';
import { setReadingKey } from './address.ts';
import { byId } from './by-id.ts';
import type { Look } from './look.ts';
import type { tileFocus } from './tile-state.ts';
import { lengthInWords } from './words.ts';

export const panelEdition =
  typeof document !== 'undefined' && document.querySelector('meta[name="omnia-tile"][content="2"]') !== null;
const valid = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,149}$/.test(value);
type Focus = ReturnType<typeof tileFocus>;
interface Reading {
  shown: Shown;
  look: Look;
  focus: Focus;
  date: string;
}

/** Read the same frame as Home. A label, a pick, the subject at this scale and the
 * camera's target can all differ. Only Look reports sampled ground coordinates. */
export function learningContext({ shown, look, focus, date }: Reading) {
  const { picture, view, chosen, names, around, settled, pace, surface, tracking } = shown;
  return {
    type: 'omnia:context',
    version: 1,
    picture,
    world: view.release,
    subject: focus.subject,
    focus,
    look,
    date,
    scale: lengthInWords(view.width),
    widthMetres: view.width,
    picked: view.picked,
    chosen: view.chosen,
    about: chosen.about,
    state: chosen.state,
    settled,
    names,
    around,
    layers: view.layers,
    angles: view.angles,
    pin: view.pin,
    view,
    pace,
    surface,
    tracking,
    quality: shown.quality,
    terrainDegraded: shown.terrainDegraded,
    intentPending: shown.intentPending,
    redirected: shown.redirected,
  } as const;
}

interface Actions {
  open(id: 'library' | 'daylight' | 'echo'): void;
  home(): void;
  request?(id: string): void;
  title(name: string): void;
}

/** The optional plate owns its lesson history and experiments. The shell owns the
 * window, discovery and presentation. The shell resolves a small set of named requests. */
export function learningPanel(actions: Actions) {
  const panel = byId('learn');
  const pages = byId('pages');
  const back = byId('return-page');
  const withinBook = 'Back within Theory Space';
  let outside = '';
  const origin = location.origin;
  let frame: HTMLIFrameElement | undefined;
  let current: Reading | undefined;
  let title = '';
  const start = new URLSearchParams(location.search).get('idea');
  let idea = panelEdition && valid(start) ? start : 'map';
  let destination = '';
  function publish() {
    if (!panelEdition) return;
    panel.dataset.reading = idea === 'map' || idea.startsWith('map--') ? 'map' : 'page';
    setReadingKey('idea', selected && idea !== 'map' ? idea : undefined);
  }
  let ready = false;
  // A menu pauses the reader without changing the address being shared.
  let selected = false;
  let visible = false;
  let canBack = false;
  let wantsSearch = false;
  let pending: number | undefined;
  const active = () => visible && !document.hidden;
  const post = (message: object) => frame?.contentWindow?.postMessage(message, origin);

  function backTitle(on: boolean) {
    if (back.title !== withinBook) outside = back.title;
    back.title = on && canBack ? withinBook : outside;
  }

  // Drop intermediate pictures. Nothing about preparing or posting a lesson
  // message needs to run synchronously on the way to drawing a picture.
  function schedule() {
    if (!ready || !active() || !current || pending !== undefined) return;
    pending = window.setTimeout(() => {
      pending = undefined;
      if (ready && active() && current) post(learningContext(current));
    }, 100);
  }
  function visibility() {
    if (!ready) return;
    post({
      type: 'omnia:visibility',
      version: 1,
      visible: active(),
      textSize: pages.dataset.text ?? 'compact',
    });
    schedule();
    if (active() && destination) {
      post({ type: 'omnia:navigate', version: 1, id: destination });
      destination = '';
    }
    if (active() && wantsSearch) {
      wantsSearch = false;
      post({ type: 'omnia:find', version: 1 });
    }
  }
  document.addEventListener('visibilitychange', visibility);
  new MutationObserver(visibility).observe(pages, { attributeFilter: ['data-text'] });

  window.addEventListener('message', ({ source, origin: from, data }: MessageEvent<unknown>) => {
    if (!frame || source !== frame.contentWindow || from !== origin) return;
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 || !('type' in data))
      return;
    if (data.type === 'omnia:ready') {
      ready = true;
      visibility();
    } else if (data.type === 'omnia:page') {
      if (
        !(
          'title' in data &&
          typeof data.title === 'string' &&
          'canBack' in data &&
          typeof data.canBack === 'boolean'
        )
      )
        return;
      title = data.title.trim().slice(0, 160) || 'Theory Space';
      canBack = data.canBack;
      if ('address' in data && valid(data.address)) {
        idea = data.address;
        publish();
      }
      actions.title(title);
      backTitle(visible);
    } else if (ready && active()) {
      if (panelEdition && data.type === 'omnia:request' && 'id' in data && valid(data.id))
        actions.request?.(data.id);
      if (data.type === 'omnia:close') actions.home();
      if (data.type === 'omnia:library') actions.open('library');
      if (data.type === 'omnia:activity' && 'id' in data && (data.id === 'daylight' || data.id === 'echo'))
        actions.open(data.id);
    }
  });

  return {
    title: () => title,
    shown(shown: Shown, look: Look, focus: Focus, date: string) {
      current = { shown, look, focus, date };
      schedule();
    },
    changed(reading: boolean, covered: boolean) {
      const on = reading && !covered;
      if (selected !== reading) {
        selected = reading;
        publish();
      }
      backTitle(on);
      if (visible === on) return;
      visible = on;
      if (visible && !frame) {
        frame = document.createElement('iframe');
        frame.title = 'Theory Space learning map and lessons';
        frame.src = `/tile/index.html${idea === 'map' ? '' : `#${idea}`}`;
        panel.append(frame);
      }
      visibility();
    },
    navigate(id: string) {
      if (!valid(id)) return;
      destination = id;
      visibility();
    },
    find() {
      if (!active()) return false;
      wantsSearch = true;
      visibility();
      return true;
    },
    back() {
      if (!ready || !active() || !canBack) return false;
      post({ type: 'omnia:back', version: 1 });
      return true;
    },
    close() {
      if (pending !== undefined) window.clearTimeout(pending);
      pending = undefined;
      frame?.remove();
      frame = undefined;
      idea = 'map';
      destination = '';
      title = '';
      ready = selected = visible = canBack = wantsSearch = false;
      publish();
    },
  };
}
