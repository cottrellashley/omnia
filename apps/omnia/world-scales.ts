import { byId } from './by-id.ts';
import './world-scales.css';

const kinds = ['time', 'zoom'] as const;
type Kind = (typeof kinds)[number];
type Enabled = Record<Kind, boolean>;
type Box = { left: number; top: number; width: number; height: number };
type Interval = [number, number];

/** The gap at either end and between the scales, a reading tile and the selection card. */
const GAP = 10;

/** Cut occupied stretches out of one edge of the picture. */
function intervals(end: number, blocked: Interval[]) {
  const available: Interval[] = [];
  let start = GAP;
  for (const [from, to] of blocked.sort(([a], [b]) => a - b)) {
    if (from - GAP > start) available.push([start, Math.min(from - GAP, end - GAP)]);
    start = Math.max(start, to + GAP);
  }
  if (start < end - GAP) available.push([start, end - GAP]);
  return available;
}

/** Prefer a low, centred timeline and the right edge for zoom. Never draw through an open page. */
export function fitWorldScales(
  width: number,
  height: number,
  occupied: readonly Box[],
  enabled: Enabled,
): Partial<Record<Kind, Box>> {
  const result: Partial<Record<Kind, Box>> = {};
  const blocked = [...occupied];
  const wide = width < 420 ? 84 : 98;
  if (enabled.time) {
    const tall = 70;
    const rows = [height - GAP - tall, ...blocked.map((box) => box.top - GAP - tall), GAP];
    for (const top of rows.sort((a, b) => b - a)) {
      if (top < GAP || top + tall > height - GAP) continue;
      const cuts = blocked
        .filter((box) => box.top < top + tall + GAP && box.top + box.height + GAP > top)
        .map<Interval>((box) => [box.left, box.left + box.width]);
      const [best] = intervals(width, cuts).sort(([a, b], [c, d]) => d - c - (b - a));
      if (!best) continue;
      const [start, edge] = best;
      // A shallow picture may have room for two scales only side by side.
      const reserve = enabled.zoom && top < 130 && edge - start >= 188 + wide + GAP;
      const end = reserve ? edge - wide - GAP : edge;
      const span = Math.min(552, end - start);
      if (span < 188) continue;
      const left = Math.max(start, Math.min(end - span, (width - span) / 2));
      result.time = { left, top, width: span, height: tall };
      blocked.push(result.time);
      break;
    }
  }
  if (enabled.zoom) {
    const columns = [width - GAP - wide, GAP];
    for (const left of columns) {
      if (left < GAP || left + wide > width - GAP) continue;
      const cuts = blocked
        .filter((box) => box.left < left + wide + GAP && box.left + box.width + GAP > left)
        .map<Interval>((box) => [box.top, box.top + box.height]);
      const [best] = intervals(height, cuts).sort(([a, b], [c, d]) => d - c - (b - a));
      if (!best) continue;
      const [start, end] = best;
      const tall = Math.min(396, end - start);
      if (tall < 94 || (result.zoom && tall <= result.zoom.height)) continue;
      const top = Math.max(start, Math.min(end - tall, (height - tall) / 2));
      result.zoom = { left, top, width: wide, height: tall };
      if (tall >= 250) break;
    }
  }
  return result;
}

function remembered(kind: Kind): boolean {
  try {
    return localStorage.getItem(`omnia.world.${kind}`) === 'on';
  } catch {
    return false;
  }
}

/** The scales are optional views of the same instruments. Neither visibility nor placement moves the world. */
export function mountWorldScales(): void {
  const universe = byId('universe');
  const tile = byId('pages');
  const card = byId('card');
  const entry = byId('home-open');
  const footer = universe.querySelector('footer') as HTMLElement;
  universe.insertAdjacentHTML(
    'beforeend',
    `
    <section class="world-scale" id="world-time" aria-label="Time scale" data-over-picture hidden>
      <div class="world-readout">
        <button type="button" id="world-time-play" aria-label="Go on" data-time="still"></button>
        <span id="world-time-value"></span><span id="world-time-speed"></span>
        <button type="button" class="world-remove" id="world-time-remove" aria-label="Remove time scale" title="Remove time scale"></button>
      </div>
      <div id="world-time-slider" role="slider" tabindex="0" aria-label="Time on the world" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div id="world-time-pins"></div><i></i>
        <span id="world-first"></span><span id="world-last"></span>
      </div>
    </section>
    <section class="world-scale" id="world-zoom" aria-label="Zoom scale" data-over-picture hidden>
      <button type="button" class="world-remove" id="world-zoom-remove" aria-label="Remove zoom scale" title="Remove zoom scale"></button>
      <button type="button" id="world-zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
      <div id="world-zoom-slider" role="slider" tabindex="0" aria-label="View width on the world"
        aria-orientation="vertical" aria-valuemin="-35" aria-valuemax="27" aria-valuenow="0">
        <div id="world-zoom-divisions"></div><div id="world-zoom-marks"></div><i><span id="world-zoom-value"></span></i>
      </div>
      <button type="button" id="world-zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
    </section>`,
  );
  const scales = { time: byId('world-time'), zoom: byId('world-zoom') };
  const enabled = { time: remembered('time'), zoom: remembered('zoom') };
  const buttons = (kind: Kind) =>
    document.querySelectorAll<HTMLButtonElement>(`[data-world-scale="${kind}"]`);

  function reflect(kind: Kind) {
    for (const button of buttons(kind)) {
      button.setAttribute('aria-controls', scales[kind].id);
      button.setAttribute('aria-pressed', String(enabled[kind]));
      button.title = `${enabled[kind] ? 'Hide' : 'Show'} the ${kind} scale on the world`;
    }
  }
  let frame: number | undefined;
  let held = false;
  function arrange() {
    frame = undefined;
    if (held) return;
    const world = universe.getBoundingClientRect();
    const occupied: Box[] = [];
    for (const element of [tile, card, entry, footer]) {
      const box = element.getBoundingClientRect();
      if (
        !box.width ||
        !box.height ||
        box.left >= world.right ||
        box.right <= world.left ||
        box.top >= world.bottom ||
        box.bottom <= world.top
      )
        continue;
      occupied.push({
        left: box.left - world.left,
        top: box.top - world.top,
        width: box.width,
        height: box.height,
      });
    }
    const layout = fitWorldScales(world.width, world.height, occupied, enabled);
    for (const kind of kinds) {
      const element = scales[kind];
      const box = layout[kind];
      element.hidden = !box;
      if (!box) continue;
      for (const key of ['left', 'top', 'width', 'height'] as const) {
        const value = `${box[key]}px`;
        if (element.style[key] !== value) element.style[key] = value;
      }
    }
  }
  function schedule() {
    if (frame === undefined && (enabled.time || enabled.zoom)) frame = requestAnimationFrame(arrange);
  }
  function choose(kind: Kind, value: boolean) {
    enabled[kind] = value;
    try {
      localStorage.setItem(`omnia.world.${kind}`, value ? 'on' : 'off');
    } catch {
      // The current view still respects the choice when storage is unavailable.
    }
    reflect(kind);
    if (!value) scales[kind].hidden = true;
    schedule();
  }
  for (const kind of kinds) {
    reflect(kind);
    for (const button of buttons(kind)) {
      button.addEventListener('click', () => choose(kind, !enabled[kind]));
    }
    byId(`world-${kind}-remove`).addEventListener('click', () => {
      choose(kind, false);
      byId('place').focus({ preventScroll: true });
    });
    const surface = scales[kind];
    surface.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
    surface.addEventListener('gotpointercapture', () => {
      held = true;
    });
    surface.addEventListener('lostpointercapture', () => {
      held = false;
      schedule();
    });
  }
  byId('world-time-play').addEventListener('click', () => byId('pause').click());
  byId('world-zoom-out').addEventListener('click', () => byId('further').click());
  byId('world-zoom-in').addEventListener('click', () => byId('closer').click());
  const sizes = new ResizeObserver(schedule);
  for (const element of [universe, tile, card, footer, entry]) sizes.observe(element);
  const moved = new MutationObserver(schedule);
  for (const element of [tile, card, universe]) {
    moved.observe(element, { attributes: true, attributeFilter: ['style', 'hidden', 'data-dock'] });
  }
  schedule();
}
