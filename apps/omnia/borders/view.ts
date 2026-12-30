/// <reference types="vite/client" />
import type { Calendar } from '../../../contract/time/calendar.ts';
import { STILL } from '../../../contract/time/pace.ts';
import type { Engine } from '../../../engine/act/engine.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId } from '../by-id.ts';
import { earth, mapWidth, visitFrom } from '../history/chronicle.ts';
import { frame, lastYear, mapDate, yearOf } from './dates.ts';
import { borderMap, localRadius } from './draw.ts';
import { periodCache } from './load.ts';
import { borderPanel } from './panel.ts';
import {
  availableAt,
  type BorderIndex,
  bordersAt,
  type Period,
  type Polity,
  type Territory,
} from './records.ts';
import './view.css';
import '../history/map-page.css';

export function borderView(
  calendar: Calendar,
  index: BorderIndex,
  act: Engine['act'],
  read: (id: string) => void,
) {
  const world = byId('universe');
  const trigger = byId('borders');
  const host = document.getElementById('borders-page');
  let retained = false;
  const canvas = document.createElement('canvas');
  canvas.id = 'border-ink';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  world.insertBefore(canvas, byId('names'));
  const map = borderMap(canvas);
  const cache = periodCache(index);
  const controls = borderPanel(
    index.polities,
    {
      toggle: () => show(!active),
      firstCivilisations() {
        show(true);
        interrupt();
        select();
        go(49, 29, 3_800_000, -2999);
      },
      seek,
      select,
      read,
      visit: (id, year) => void visit(id, year),
    },
    Boolean(host),
  );
  (host ?? world).append(controls.panel);
  const obstacles = document.querySelectorAll('[data-over-picture], #owed');
  let occupied: readonly DOMRect[] = [];
  let last: Shown | undefined;
  let selected: Polity | undefined;
  let restoreId: string | undefined;
  let year = lastYear;
  let day: number | undefined;
  let visible: readonly Territory[] = [];
  let active = false;
  let waiting: Period | undefined;
  let timer: number | undefined;
  let move = 0;
  let after: ReturnType<typeof visitFrom>['after'];
  let arriving: { id: string; year: number; width: number } | undefined;
  let pendingYear: number | undefined;
  let request: number | undefined;

  function interrupt() {
    move++;
    arriving = undefined;
    restoreId = undefined;
    after = undefined;
    if (request !== undefined) cancelAnimationFrame(request);
    request = undefined;
    pendingYear = undefined;
  }
  function select(polity?: Polity) {
    if (active && selected !== polity) setReadingKey('borders', polity?.id ?? 'on');
    selected = polity;
    controls.selection(polity);
    paint();
  }
  function paint() {
    if (!last) return;
    if (!active || !visible.length) {
      if (!canvas.hidden) {
        map.draw(last, [], 0, 0);
        canvas.hidden = true;
      }
      return;
    }
    const width = world.clientWidth,
      height = world.clientHeight;
    const scale = Math.min(2, window.devicePixelRatio);
    const across = Math.round(width * scale),
      down = Math.round(height * scale);
    if (canvas.width !== across) canvas.width = across;
    if (canvas.height !== down) canvas.height = down;
    canvas.hidden = false;
    map.draw(last, visible, width, height, selected?.id, occupied);
  }
  function measure() {
    const origin = world.getBoundingClientRect();
    occupied = Array.from(obstacles, (element) => {
      const box = element.getBoundingClientRect();
      return new DOMRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
    }).filter((box) => box.width && box.height);
    paint();
  }
  const layout = new ResizeObserver(measure);
  layout.observe(world);
  for (const control of obstacles) layout.observe(control);
  // Moving a tile can uncover labels without changing its size. Wait for the hand to lift.
  const tile = host?.closest('#pages');
  if (tile) {
    new MutationObserver(() => {
      if (!tile.hasAttribute('data-dragging')) measure();
    }).observe(tile, { attributes: true, attributeFilter: ['style', 'data-dragging'] });
  }

  function cancelLoad() {
    clearTimeout(timer);
    waiting = undefined;
  }
  // Coalesce rapid sweeps across periods. A late reply can warm the cache but
  // can only paint by looking up the current picture and year again.
  function waitFor(period: Period) {
    if (waiting === period) return;
    cancelLoad();
    waiting = period;
    controls.note('Loading outlines…');
    timer = window.setTimeout(() => {
      cache.load(period).then(
        () => {
          if (waiting === period) {
            waiting = undefined;
            refresh();
          }
        },
        () => {
          if (waiting === period)
            controls.note('Map unavailable', () => {
              cancelLoad();
              refresh();
            });
        },
      );
    }, 75);
  }

  function refresh() {
    if (!last || !active) return;
    const { view, surface } = last;
    if (day !== view.date.day) {
      day = view.date.day;
      year = yearOf(calendar, view.date);
    }
    const at = Math.min(year, lastYear);
    controls.date(pendingYear ?? at);
    const period = availableAt(index, at);
    if (!period || surface?.thing !== earth || view.width < mapWidth || view.width > 30_000_000) {
      cancelLoad();
      visible = [];
      controls.note(
        !period
          ? 'Records begin in 3400 BC'
          : view.width < mapWidth
            ? 'Zoom out to see borders'
            : 'Choose a place in Find',
      );
      select();
      return;
    }
    const data = cache.take(period);
    if (!data) {
      visible = [];
      controls.selection();
      paint();
      waitFor(period);
      return;
    }
    if (waiting) cancelLoad();
    visible = bordersAt(data, at);
    controls.note(
      year > lastYear
        ? '2024 map · no later records'
        : surface.radius > localRadius
          ? 'Approximate outlines only'
          : visible.length === 1
            ? '1 reconstructed territory'
            : `${visible.length} reconstructed territories`,
    );
    // Long flights can briefly leave the map. Keep the target until the camera
    // has settled at its requested width and the matching date is on screen.
    let id = restoreId ?? selected?.id;
    if (arriving?.year === at) {
      id = arriving.id;
      if (view.width === arriving.width && last.settled === 'yes') arriving = undefined;
    }
    restoreId = undefined;
    select(id ? visible.find((t) => t.polity.id === id)?.polity : undefined);
  }

  function show(on: boolean) {
    if (on === active) return;
    active = on;
    if (!host) trigger.setAttribute('aria-pressed', String(on));
    setReadingKey('borders', on ? 'on' : undefined);
    controls.show(on);
    if (!on) {
      cancelLoad();
      interrupt();
      visible = [];
      select();
    } else refresh();
  }

  function go(longitude: number, latitude: number, width: number, year: number) {
    if (!last) return;
    const plan = visitFrom(last, {
      event: { lon: longitude, lat: latitude, story: '' },
      day: mapDate(calendar, year, longitude).day,
      width,
    });
    for (const command of plan.first) act(command);
    after = plan.after;
  }
  function seek(to: number) {
    show(true);
    interrupt();
    controls.date(to);
    pendingYear = to;
    request = requestAnimationFrame(() => {
      request = undefined;
      pendingYear = undefined;
      if (!last) return;
      const { surface, view } = last;
      if (surface?.thing !== earth || view.width < mapWidth || view.width > 30_000_000) {
        go(42, 31, 11_000_000, to);
      } else {
        act({ pace: STILL });
        act({ date: mapDate(calendar, to, view.angles.ground?.[0] ?? 0) });
      }
    });
  }
  async function visit(id: string, when?: number) {
    show(true);
    interrupt();
    const before = move;
    const p = index.polities.find((p) => p.id === id && !p.whole);
    if (!p || !last) return;
    const to = when ?? (visible.some((t) => t.polity === p) ? Math.min(year, lastYear) : p.from);
    const period = availableAt(index, to);
    if (!period) return;
    try {
      const data = await cache.load(period);
      if (before !== move) return;
      const territory = bordersAt(data, to).find((t) => t.polity === p);
      if (!territory) throw new Error('No outline at this date.');
      const { lon, lat, width } = frame(territory);
      arriving = { id, year: to, width };
      go(lon, lat, width, to);
      refresh();
    } catch {
      if (before === move) controls.note('Visit unavailable', () => void visit(id, when));
    }
  }
  return {
    interrupt,
    visit,
    toggle: () => show(!active),
    // Switching tabs must not undo a visitor's choice to hide the outlines.
    page() {
      if (!retained) show(true);
      retained = true;
    },
    leave() {
      retained = false;
      show(false);
    },
    restore(id: string) {
      restoreId = id === 'on' ? undefined : id;
      if (active) refresh();
      else show(true);
    },
    shown(shown: Shown) {
      last = shown;
      if (!active) return;
      const command = after?.(shown);
      if (command) {
        after = undefined;
        act(command, shown);
      }
      refresh();
    },
    click(x: number, y: number) {
      if (canvas.hidden) return false;
      const rect = canvas.getBoundingClientRect();
      const p = map.hit(x - rect.left, y - rect.top);
      if (!p && !selected) return false;
      interrupt();
      select(p === selected ? undefined : p);
      return true;
    },
  };
}
