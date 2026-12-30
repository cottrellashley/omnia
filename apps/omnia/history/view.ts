/// <reference types="vite/client" />
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { ExactDate } from '../../../contract/time/dates.ts';
import type { View } from '../../../contract/view.ts';
import type { Action } from '../../../engine/act/actions.ts';
import type { Engine } from '../../../engine/act/engine.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId, write } from '../by-id.ts';
import { dated, earth, visitFrom } from './chronicle.ts';
import {
  type Atlas,
  articleFor,
  collections,
  keyOf,
  makeAtlas,
  personal,
  published,
  revolution,
  type Stop,
} from './collections.ts';
import { fileTools } from './files.ts';
import { historyMap } from './map.ts';
import './view.css';
import './map-page.css';
import './collections.css';

function button(label: string, run: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = run;
  return b;
}
function words(tag: 'small' | 'span' | 'b' | 'i', text: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export function historyView(
  calendar: Calendar,
  act: Engine['act'],
  read: (id: string) => void,
  present?: ExactDate,
  forget: () => void = () => {},
) {
  const world = byId('universe');
  const trigger = byId('history');
  const host = document.getElementById('history-page');
  const layer = document.createElement('div');
  layer.id = 'historical-places';
  const bar = document.createElement('nav');
  bar.id = 'history-bar';
  bar.setAttribute('aria-label', 'History by date');
  const menu = document.createElement('section');
  menu.id = 'history-list';
  menu.setAttribute('aria-label', 'Visit a place in history');
  menu.hidden = !host;
  bar.hidden = true;
  layer.hidden = true;
  let last: Shown | undefined;
  let origin: View | undefined;
  let active = false;
  let atlas: Atlas;
  let drawMap: ReturnType<typeof historyMap>;
  let selected: Stop | undefined, previous: Stop | undefined, nextStop: Stop | undefined;
  let day: number | undefined;
  let current: Stop | undefined;
  const rows = new Map<Stop, HTMLButtonElement>();
  let revealPage: () => void = () => {};
  function toggleList(show: boolean) {
    // In the workspace the list remains readable even while the visitor moves the globe.
    if (host) return;
    menu.hidden = !show;
    trigger.setAttribute('aria-expanded', String(show));
    choose.setAttribute('aria-expanded', String(show));
    if (show) {
      if (!menu.querySelector('#life-editor')) revealPage();
      const which =
        menu.querySelector<HTMLElement>('#life-editor input,button[aria-current]') ??
        menu.querySelector('select');
      which?.focus({ preventScroll: true });
      which?.scrollIntoView({ block: 'nearest' });
    }
  }
  const prev = button('Previous date in history', () => go(previous));
  const next = button('Next date in history', () => go(nextStop));
  prev.textContent = '‹';
  next.textContent = '›';
  const choose = button('Choose a date in history', () => {
    if (!host) return toggleList(Boolean(menu.hidden));
    const editor = menu.querySelector<HTMLInputElement>('#life-editor input');
    if (editor) return editor.focus();
    revealPage();
    const near = current ?? previous ?? nextStop;
    if (near) rows.get(near)?.focus();
  });
  choose.id = 'history-choose';
  choose.setAttribute('aria-controls', menu.id);
  const returnTo = button('Return to the view before this journey', () => {
    if (origin) act({ open: origin });
    leave();
    if (host) places.focus({ preventScroll: true });
  });
  returnTo.id = 'history-return';
  returnTo.textContent = '↶';
  bar.append(prev, choose, next, returnTo);
  world.append(layer);
  const places = button('Places on the map', () => {
    if (active) interrupt();
    show(!active);
  });
  if (host) {
    const heading = document.createElement('h2');
    heading.className = 'map-heading';
    heading.textContent = 'History';
    places.textContent = 'Places';
    places.setAttribute('aria-pressed', 'false');
    places.setAttribute('aria-controls', layer.id);
    heading.append(places);
    host.append(heading, bar, menu);
  } else {
    const close = button('Hide History', leave);
    close.textContent = '×';
    bar.append(close);
    world.append(bar, menu);
  }

  function here() {
    const at = last?.view.angles.ground;
    if (!last || last.view.chosen !== earth || !at) return;
    return { at, date: calendar.inWords(last.view.date).split(' ')[0] ?? '' };
  }
  function use(next: Atlas, visitFirst = false) {
    const wasEditing = menu.contains(document.activeElement);
    interrupt();
    atlas = next;
    day = undefined;
    selected = undefined;
    previous = undefined;
    current = undefined;
    nextStop = undefined;
    write(choose, '');
    rows.clear();
    const { module, stops, span } = atlas;
    const pick = document.createElement('select');
    pick.id = 'history-collection';
    pick.setAttribute('aria-label', 'History collection');
    const options = collections();
    for (const m of options)
      pick.append(new Option(m === personal ? `Local · ${m.title}` : m.title, keyOf(m), false, m === module));
    pick.onchange = () => {
      const m = options[pick.selectedIndex];
      if (m) use(makeAtlas(m, calendar));
    };
    const tools = fileTools(
      menu,
      atlas,
      calendar,
      present,
      here,
      (next, first) => use(next ?? atlas, first),
      forget,
    );
    const original = module === revolution;
    menu.replaceChildren(
      pick,
      tools,
      words('small', span),
      words(original ? 'b' : 'span', module.description),
    );
    const list = document.createElement('div');
    menu.append(list);
    // A single track can have thousands of dates. Create only one page of controls.
    const pageSize = 40;
    let first = -1;
    function fill(index: number) {
      if (index === first) return;
      first = index;
      rows.clear();
      list.replaceChildren();
      if (stops.length > pageSize) {
        const pages = document.createElement('div');
        pages.className = 'history-files';
        const back = button('Earlier dates', () => fill(first - pageSize));
        const ahead = button('Later dates', () => fill(first + pageSize));
        back.textContent = '‹ Earlier';
        ahead.textContent = 'Later ›';
        back.disabled = first === 0;
        ahead.disabled = first + pageSize >= stops.length;
        pages.append(
          back,
          words('span', `${first + 1}–${Math.min(first + pageSize, stops.length)} of ${stops.length}`),
          ahead,
        );
        list.append(pages);
      }
      for (const stop of stops.slice(first, first + pageSize)) {
        const { feature: f, battle } = stop;
        const row = button(`Visit ${f.title}, ${dated(stop)}`, () => go(stop));
        row.dataset.event = stop.key;
        row.dataset.kind = battle ? 'battle' : f.kind;
        const heading = words('span', f.title);
        heading.append(words('small', stop.subtitle));
        const icon = words('i', battle ? '×' : { point: '•', track: '↗', line: '∿', area: '◇' }[f.kind]);
        icon.style.color = stop.color;
        row.append(icon, heading, words('small', dated(stop)));
        rows.set(stop, row);
        if (stop === current) row.setAttribute('aria-current', 'date');
        if (original && !host) list.append(row);
        else {
          const line = document.createElement('div');
          line.className = 'history-row';
          const open = button(`Read ${f.title}`, () => {
            toggleList(false);
            read(stop.key);
          });
          open.textContent = '↗';
          line.append(row, open);
          list.append(line);
        }
      }
    }
    revealPage = () => {
      const near = current ?? previous ?? nextStop;
      if (near) fill(Math.floor(stops.indexOf(near) / pageSize) * pageSize);
    };
    fill(0);
    const hint = words(
      'span',
      original && !host
        ? 'Select a place, then open its mark to read. Dots mark stops and crosses mark battles. The hour gives daylight for viewing.'
        : 'Choose a date to visit. Use ↗ to read without moving the globe.',
    );
    hint.className = 'history-key';
    if (host) menu.insertBefore(hint, list);
    else menu.append(hint);
    (host ?? menu).scrollTop = 0;
    drawMap = historyMap(layer, atlas, read);
    if (wasEditing) pick.focus({ preventScroll: true });
    if (visitFirst) go(stops[0]);
    else if (active) show(true);
  }
  // A standalone dropdown owns Escape. A retained page leaves it to the workspace.
  if (!host) {
    document.addEventListener('pointerdown', (e) => {
      const element = e.target;
      if (
        !menu.hidden &&
        element instanceof Node &&
        ![menu, trigger, choose].some((el) => el.contains(element))
      )
        toggleList(false);
    });
    document.addEventListener(
      'keydown',
      (e) => {
        if (!menu.hidden && e.key === 'Escape') {
          e.stopPropagation();
          toggleList(false);
          (active ? choose : (document.getElementById('home-open') ?? trigger)).focus();
        }
      },
      true,
    );
    menu.addEventListener('keydown', (e) => e.stopPropagation());
    menu.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  }
  function show(enabled: boolean) {
    active = enabled;
    bar.hidden = !enabled;
    layer.hidden = !enabled;
    (host ? places : trigger).setAttribute('aria-pressed', String(enabled));
    setReadingKey('history', enabled && atlas.module !== personal ? keyOf(atlas.module) : undefined);
    returnTo.hidden = !origin;
    if (enabled) draw();
    else {
      if (current) rows.get(current)?.removeAttribute('aria-current');
      current = undefined;
      day = undefined;
    }
  }
  let after: ((shown: Shown) => Action | undefined) | undefined;
  function interrupt() {
    after = undefined;
  }
  function leave() {
    interrupt();
    origin = undefined;
    toggleList(false);
    show(false);
    if (!host) (document.getElementById('home-open') ?? trigger).focus({ preventScroll: true });
  }
  function go(stop: Stop | undefined) {
    if (!stop || !last) return;
    origin ??= last.view;
    selected = stop;
    day = undefined;
    toggleList(false);
    show(true);
    interrupt();
    const plan = visitFrom(last, stop, present);
    for (const command of plan.first) act(command);
    after = plan.after;
    if (!host) choose.focus({ preventScroll: true });
  }
  function draw() {
    if (!active || !last) return;
    const { date } = last.view;
    if (day !== date.day) {
      day = date.day;
      const { stops, span, module } = atlas;
      const earlier = stops.findLast((e) => e.day < date.day);
      previous = earlier && stops.find((e) => e.day === earlier.day);
      nextStop = stops.find((e) => e.day > date.day);
      if (current) rows.get(current)?.removeAttribute('aria-current');
      current = selected?.day === day ? selected : stops.find((e) => e.day === day);
      prev.disabled = !previous;
      next.disabled = !nextStop;
      const label = current ? `${current.feature.title}  ·  ${dated(current)}` : `Explore ${span}`;
      write(choose, host || module === revolution ? label : `${module.title}  /  ${label}`);
      if (current) rows.get(current)?.setAttribute('aria-current', 'date');
    }
    drawMap(last, world.clientWidth, world.clientHeight, current);
  }
  use(makeAtlas(revolution, calendar));
  new ResizeObserver(draw).observe(world);
  return {
    interrupt,
    leave,
    page() {
      if (host) menu.hidden = false;
      else if (menu.hidden) toggleList(true);
    },
    menu() {
      toggleList(Boolean(menu.hidden));
    },
    visit(id: string) {
      const module = articleFor(id)?.module ?? revolution;
      if (module !== atlas.module) {
        // Visiting from a Page can change the map while a draft is waiting off screen.
        const draft = menu.querySelector('#life-editor');
        use(makeAtlas(module, calendar));
        if (draft) menu.replaceChildren(draft);
      }
      go(atlas.stops.find((e) => e.key === id));
    },
    restore(key = 'on') {
      const module = published.find((m) => m.id === key);
      if (!module) return;
      if (module !== atlas.module) use(makeAtlas(module, calendar));
      show(true);
    },
    shown(shown: Shown) {
      last = shown;
      const command = after?.(shown);
      if (command) {
        interrupt();
        act(command, shown);
      }
      draw();
    },
  };
}
