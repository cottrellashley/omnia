import type { Shown } from '../../engine/act/notices.ts';
import { byId } from './by-id.ts';
import type { Look } from './look.ts';
import type { tileFocus } from './tile-state.ts';
import { lengthInWords } from './words.ts';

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
  title(name: string): void;
}

/** The optional plate owns its lesson history and experiments. The shell owns the
 * window, discovery and presentation. None of the incoming messages can travel. */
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
  let ready = false;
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
      actions.title(title);
      backTitle(visible);
    } else if (ready && active()) {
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
    changed(on: boolean) {
      backTitle(on);
      if (visible === on) return;
      visible = on;
      if (visible && !frame) {
        frame = document.createElement('iframe');
        frame.title = 'Theory Space learning map and lessons';
        frame.src = '/tile/index.html';
        panel.append(frame);
      }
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
      title = '';
      ready = visible = canBack = wantsSearch = false;
    },
  };
}
