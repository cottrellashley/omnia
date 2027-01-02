import type { Ruler } from '../../contract/release.ts';
import { isStill } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import { requestedTracking, type Shown } from '../../engine/act/notices.ts';
import { byId, write } from './by-id.ts';
import type { Foot } from './foot.ts';
import type { setUpHome } from './home.ts';
import { type Lens, lensAvailable, mountLenses, overheadSun } from './lenses.ts';
import { shareOfWidth, widthAtShare } from './ruler.ts';
import { lengthInWords } from './words.ts';
import './control-panel.css';

const views = {
  sunlight: {
    name: 'Latitude & sunlight',
    scope: 'Earth',
    lesson: 'first-daylight',
    why: 'Where is the Sun overhead? Move through the year to follow it between the tropics. The estimate assumes a circular orbit and mean solar time. The daylight model estimates the overhead point from 1583. Find Earth centres the globe at the current date.',
  },
  'light-time': {
    name: 'Light travel time',
    scope: 'Any scale',
    lesson: 'light-time',
    why: 'How far can light travel in a second? Zoom to compare distances in the plane through the centre of the picture. Uses the SI speed of light in vacuum (299,792,458 m/s). Ignores depth and cosmic expansion.',
  },
} as const;
const destinations = {
  earth: { to: 'block:cosmos/earth', width: 22e6 },
  moon: { to: 'block:cosmos/moon' },
  solar: { to: 'block:cosmos/solar-system' },
  galaxy: { to: 'block:cosmos/milky-way' },
} as const;

export function controlPanel(
  home: ReturnType<typeof setUpHome>,
  foot: Foot,
  act: (action: Action) => void,
  play: () => void,
  cosmos: boolean,
) {
  const universe = byId('universe');
  const pages = byId('pages');
  const ink = mountLenses(universe);
  const strip = document.createElement('div');
  strip.id = 'world-controls';
  strip.innerHTML = `<div id="world-visit" hidden>
    <div class="visit-name"><strong id="visit-title"></strong><small id="visit-scope" role="status"></small></div>
    <button id="reframe" hidden>Find Earth</button>
    <button id="end-view" title="Remove the View and stay here">Turn off</button>
    <button id="return-world" title="Restore the previous place, date and scale">Return</button>
  </div><div id="world-knobs">
    <button id="world-play" aria-label="Play time" disabled>▶</button>
    <div><button id="adjust-time">World time <span id="world-date">…</span></button><input id="panel-time" type="range" min="0" max="10000" aria-label="Time in the Block Universe" disabled></div>
    <div><button id="adjust-scale">Scale <span id="world-width">…</span></button><input id="world-scale" type="range" min="0" max="10000" aria-label="Scale in the Block Universe" disabled></div>
    <button id="world-toggle" title="Switch between the map and a view beside the world">Show world</button>
  </div>`;
  byId('page-handle').after(strip);
  const list = document.createElement('div');
  list.id = 'study-views';
  byId('view-tools').before(list);
  const choices = new Map<Lens, HTMLButtonElement>();
  for (const id of ['sunlight', 'light-time'] as const) {
    if (id === 'sunlight' && !cosmos) continue;
    const { scope, name, lesson, why } = views[id];
    const card = document.createElement('article');
    card.innerHTML = `<small>${scope}</small><h2>${name}</h2><p>${why}</p>
      <button data-show="${id}" aria-pressed="false" disabled>Show View</button>
      <button data-study="${lesson}">Open lesson →</button>`;
    list.append(card);
    const button = card.querySelector('button');
    const read = card.querySelector<HTMLButtonElement>('[data-study]');
    if (!button || !read) continue;
    choices.set(id, button);
    button.onclick = () => (active === id ? finish(false) : request(id));
    read.onclick = () => home.study(lesson);
  }

  const visit = byId('world-visit');
  const toggle = byId('world-toggle');
  const time = byId<HTMLInputElement>('panel-time');
  const scale = byId<HTMLInputElement>('world-scale');
  const run = byId<HTMLButtonElement>('world-play');
  const date = byId('world-date');
  const width = byId('world-width');
  const origin = byId('return-world');
  const off = byId('end-view');
  const fit = byId('reframe');
  const heading = byId('visit-title');
  let last: Shown | undefined;
  let ruler: Ruler | undefined;
  let saved: Shown | undefined;
  let active: Lens | undefined;
  let queued: string | undefined;

  function showEarth() {
    if (!last) return;
    const noon = overheadSun(last.view.date)?.[0] ?? 0;
    act({ fly: { place: { on: destinations.earth.to, at: [noon, 0], width: 22e6 } } });
  }
  const scope = byId('visit-scope');
  function explain() {
    fit.hidden = active !== 'sunlight' || !last || lensAvailable(active, last);
    if (!active || !last) return write(scope, '');
    if (!lensAvailable(active, last))
      return write(
        scope,
        last.settled === 'not here yet'
          ? 'Waiting for the world'
          : 'Outside the globe view · Earth, 6,000–32,000 km across',
      );
    if (active === 'light-time') return write(scope, 'Vacuum model · picture plane');
    write(
      scope,
      overheadSun(last.view.date) ? 'Estimated · circular orbit' : 'Latitude only · Sun estimate from 1583',
    );
  }
  function display(id: Lens | undefined) {
    active = id;
    ink.show(id);
    if (id) universe.dataset.lens = id;
    else delete universe.dataset.lens;
    for (const [key, control] of choices) {
      control.setAttribute('aria-pressed', String(key === id));
      write(control, key === id ? 'Turn off' : 'Show View');
    }
    visit.hidden = !saved;
    off.hidden = !id;
    explain();
    pages.toggleAttribute('data-visiting', !!saved);
    if (id) write(heading, views[id].name);
    home.tabs.beside(!!saved);
  }
  function finish(restore: boolean) {
    const before = saved;
    if (!before) return;
    saved = undefined;
    display(undefined);
    if (restore) {
      const tracking = requestedTracking(before.tracking);
      act({
        open: before.view,
        ...(tracking && { tracking }),
        ...(before.intent && { intent: before.intent }),
      });
    }
  }

  // The book may request a known destination or View. It cannot supply a camera,
  // a date, a URL, or an engine command.
  function request(id: string) {
    if (!last) {
      queued = id;
      return;
    }
    if (id === 'light-time' || (cosmos && id === 'sunlight')) {
      saved ??= last;
      display(id);
      if (id === 'sunlight') showEarth();
    } else if (cosmos && Object.hasOwn(destinations, id)) {
      const destination = destinations[id as keyof typeof destinations];
      saved ??= last;
      display(undefined);
      write(heading, 'Exploring the world');
      act({ fly: destination });
    }
  }
  origin.onclick = () => finish(true);
  off.onclick = () => finish(false);
  fit.onclick = showEarth;
  byId('layer-choices').addEventListener(
    'click',
    (event) => {
      if (active && event.target instanceof Element && event.target.closest('button')) finish(false);
    },
    true,
  );
  byId('adjust-time').onclick = () => home.go('time');
  byId('adjust-scale').onclick = () => home.go('scale');
  run.onclick = play;
  time.oninput = () => foot.seek(time.valueAsNumber / 10000, time.clientWidth);
  scale.oninput = () => {
    if (ruler && last) act({ zoom: widthAtShare(ruler, scale.valueAsNumber / 10000) / last.view.width });
  };
  toggle.onclick = () => byId('enlarge').click();
  function layout() {
    write(toggle, pages.dataset.mode === 'full' ? 'Show world' : 'Full panel');
  }
  new MutationObserver(layout).observe(pages, { attributeFilter: ['data-mode'] });
  layout();

  function sync(input: HTMLInputElement, share: number, label: string) {
    input.disabled = false;
    if (!input.matches(':active')) {
      const v = Math.round(share * 10000);
      if (input.valueAsNumber !== v) input.valueAsNumber = v;
    }
    if (input.getAttribute('aria-valuetext') !== label) input.setAttribute('aria-valuetext', label);
  }
  return {
    request,
    active: () => active,
    opened(given: Ruler) {
      ruler = given;
    },
    shown(notice: Shown) {
      last = notice;
      ink.shown(notice);
      if (active) explain();
      if (run.disabled) {
        run.disabled = false;
        for (const choice of choices.values()) choice.disabled = false;
      }
      const stopped = isStill(notice.view.pace);
      const title = stopped ? 'Play time' : 'Pause time';
      if (run.title !== title) {
        run.title = title;
        run.setAttribute('aria-label', title);
        write(run, stopped ? '▶' : 'Ⅱ');
      }
      const when = byId('home-date').textContent || byId('moment').textContent;
      const length = lengthInWords(notice.view.width);
      write(date, when);
      write(width, length);
      sync(time, foot.share(), when);
      if (ruler) sync(scale, shareOfWidth(ruler, notice.view.width), length);
      if (queued) {
        const id = queued;
        queued = undefined;
        request(id);
      }
    },
  };
}
