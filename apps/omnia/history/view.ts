/// <reference types="vite/client" />
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { View } from '../../../contract/view.ts';
import type { Action } from '../../../engine/act/actions.ts';
import type { Engine } from '../../../engine/act/engine.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId, write } from '../by-id.ts';
import { dated, type Entry, earth, inCalendar, mapWidth, subjects, through, visitFrom } from './chronicle.ts';
import { project } from './project.ts';
import { collection } from './records.ts';
import './view.css';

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

export function historyView(calendar: Calendar, act: Engine['act'], read: (id: string) => void) {
  const entries = inCalendar(calendar);
  const world = byId('universe');
  const trigger = byId('history');
  const layer = document.createElement('div');
  layer.id = 'historical-places';
  const bar = document.createElement('nav');
  bar.id = 'history-bar';
  bar.setAttribute('aria-label', 'History by date');
  const menu = document.createElement('section');
  menu.id = 'history-list';
  menu.setAttribute('aria-label', 'Visit a place in history');
  menu.hidden = true;
  bar.hidden = true;
  layer.hidden = true;
  const span = [entries[0], entries.at(-1)].map((entry) => entry?.event.date.slice(0, 4)).join(' – ');
  menu.append(words('small', `${span}   /   ${collection.name}`), words('b', collection.question));
  let last: Shown | undefined;
  let origin: View | undefined;
  let active = false;
  let position = -1;
  let previous = -1;
  function toggleList(show: boolean) {
    menu.hidden = !show;
    trigger.setAttribute('aria-expanded', String(show));
    choose.setAttribute('aria-expanded', String(show));
    if (show) {
      const which =
        menu.querySelector<HTMLButtonElement>('button[aria-current]') ?? menu.querySelector('button');
      which?.focus({ preventScroll: true });
      which?.scrollIntoView({ block: 'nearest' });
    }
  }
  const prev = button('Previous date in history', () => go(entries[previous]));
  const next = button('Next date in history', () => go(entries[position + 1]));
  prev.textContent = '‹';
  next.textContent = '›';
  const choose = button('Choose a date in history', () => toggleList(Boolean(menu.hidden)));
  choose.id = 'history-choose';
  choose.setAttribute('aria-controls', menu.id);
  const returnTo = button('Return to the view before this journey', () => {
    if (origin) act({ open: origin });
    leave();
  });
  returnTo.id = 'history-return';
  returnTo.textContent = '↶';
  const close = button('Hide History', leave);
  close.textContent = '×';
  bar.append(prev, choose, next, returnTo, close);
  const rows = new Map<Entry, HTMLButtonElement>();
  const marks = new Map<Entry, HTMLButtonElement>();
  for (const entry of entries) {
    const { event } = entry;
    const battle = subjects.get(event.story)?.kind === 'Battle';
    const label = `${event.place}, ${dated(event)}`;
    const row = button(`Visit ${label}`, () => go(entry));
    row.dataset.event = event.id;
    row.dataset.kind = battle ? 'battle' : 'journey';
    const heading = words('span', event.place);
    heading.append(words('small', event.title));
    row.append(words('i', battle ? '×' : '•'), heading, words('small', dated(event)));
    rows.set(entry, row);
    menu.append(row);
    const mark = button(`Read about ${label}`, () => read(event.id));
    mark.dataset.portal = event.id;
    mark.dataset.kind = row.dataset.kind;
    const name = words('span', event.place);
    name.append(words('small', `${dated(event)}  ·  Read ↗`));
    mark.append(words('i', battle ? '×' : ''), name);
    layer.append(mark);
    marks.set(entry, mark);
  }
  const hint = words(
    'span',
    'Select a place, then open its mark to read. Dots mark stops and crosses mark battles. The hour gives daylight for viewing.',
  );
  hint.className = 'history-key';
  menu.append(hint);
  world.append(layer, bar, menu);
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
        (active ? choose : trigger).focus();
      }
    },
    true,
  );
  menu.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  function show(enabled: boolean) {
    active = enabled;
    bar.hidden = !enabled;
    layer.hidden = !enabled;
    trigger.setAttribute('aria-pressed', String(enabled));
    setReadingKey('history', enabled ? 'on' : undefined);
    returnTo.hidden = !origin;
    if (enabled) draw();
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
    trigger.focus({ preventScroll: true });
  }
  function go(entry: Entry | undefined) {
    if (!entry || !last) return;
    origin ??= last.view;
    toggleList(false);
    show(true);
    interrupt();
    const plan = visitFrom(last, entry);
    for (const command of plan.first) act(command);
    after = plan.after;
    choose.focus({ preventScroll: true });
  }
  let day: number | undefined;
  let visible: readonly Entry[] = [];
  function draw() {
    if (!active || !last) return;
    const { date, width } = last.view;
    if (day !== date.day) {
      day = date.day;
      visible = through(entries, day);
      position = entries.findLastIndex((e) => e.day <= date.day);
      const current = entries[position];
      const exact = current?.day === day;
      previous = exact ? position - 1 : position;
      prev.disabled = previous < 0;
      next.disabled = position >= entries.length - 1;
      write(choose, exact ? `${current.event.place}  ·  ${dated(current.event)}` : `Explore ${span}`);
      for (const [entry, row] of rows) {
        if (entry.day === day) row.setAttribute('aria-current', 'date');
        else row.removeAttribute('aria-current');
      }
    }
    const w = world.clientWidth,
      h = world.clientHeight;
    const taken: { x: number; y: number }[] = [];
    // Keep the newest visible mark at a crowded place. All remain reachable in the date list.
    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = entries[i];
      if (!entry) continue;
      const { event } = entry;
      const mark = marks.get(entry);
      if (!mark) continue;
      const at =
        width <= 30_000_000 && width >= mapWidth && visible.includes(entry)
          ? project(last, earth, [event.lon, event.lat], w, h)
          : undefined;
      if (
        !at ||
        (h <= 530 && (at.y > h - 139 || at.y < 130)) ||
        taken.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 39)
      ) {
        mark.hidden = true;
        continue;
      }
      taken.push(at);
      mark.hidden = false;
      mark.dataset.today = String(day === entry.day);
      mark.dataset.left = String(at.x >= w / 2);
      mark.style.transform = `translate(${at.x}px,${at.y}px)`;
      mark.style.setProperty('--shift', `${Math.max(87 - at.x, Math.min(0, w - 87 - at.x))}px`);
    }
  }
  new ResizeObserver(draw).observe(world);
  return {
    interrupt,
    menu() {
      toggleList(Boolean(menu.hidden));
    },
    visit(id: string) {
      go(entries.find((e) => e.event.id === id));
    },
    restore() {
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
