import type { LineOfTime } from '../../engine/act/notices.ts';
import { type Ages, type Dated, type Moment, ticksOn } from './ages.ts';
import { byId, fitted, write } from './by-id.ts';
import { whenInWords } from './words.ts';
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

/** Give the timeline a free row near the bottom and prefer the right edge for zoom. */
export function fitWorldScales(
  width: number,
  height: number,
  occupied: readonly Box[],
  enabled: Enabled,
): Partial<Record<Kind, Box>> {
  const result: Partial<Record<Kind, Box>> = {};
  const blocked = [...occupied];
  const wide = width < 420 ? 88 : width < 700 ? 108 : 146;
  if (enabled.time) {
    const edges = [height, ...blocked.map((box) => box.top)];
    for (const edge of edges.sort((a, b) => b - a)) {
      // Fold playback into one row above an open tile, leaving the centre of the picture clear.
      const tall = height < 220 && width < 470 ? 62 : height < 400 ? 82 : edge < height - 80 ? 92 : 134;
      const top = edge - GAP - tall;
      if (top < GAP || edge > height) continue;
      const cuts = blocked
        .filter((box) => box.top < top + tall + GAP && box.top + box.height + GAP > top)
        .map<Interval>((box) => [box.left, box.left + box.width]);
      const [best] = intervals(width, cuts).sort(([a, b], [c, d]) => d - c - (b - a));
      if (!best) continue;
      const [start, right] = best;
      // A shallow picture may have room for two scales only side by side.
      const reserve = enabled.zoom && top < 130 && right - start >= 188 + wide + GAP;
      const end = reserve ? right - wide - GAP : right;
      const span = end - start;
      if (span < 188 || (result.time && result.time.width >= span)) continue;
      result.time = { left: start, top, width: span, height: tall };
      // A narrow strip beside the tile may fit the date but lose all the names.
      if (span >= Math.min(width * 0.75, 900)) break;
    }
    if (result.time) blocked.push(result.time);
  }
  if (enabled.zoom) {
    // A floating tile may leave room for only the abbreviated ruler at either side.
    const columns = [wide, 88].flatMap((span) => [
      { left: width - GAP - span, span },
      { left: GAP, span },
    ]);
    for (const { left, span } of columns) {
      if (left < GAP || left + span > width - GAP) continue;
      const cuts = blocked
        .filter((box) => box.left < left + span + GAP && box.left + box.width + GAP > left)
        .map<Interval>((box) => [box.top, box.top + box.height]);
      const [best] = intervals(height, cuts).sort(([a, b], [c, d]) => d - c - (b - a));
      if (!best) continue;
      const [start, end] = best;
      const tall = Math.min(564, Math.round(height * 0.56) + 66, end - start);
      if (tall < 94 || (result.zoom && tall <= result.zoom.height)) continue;
      const top = Math.max(start, Math.min(end - tall, Math.round(height * 0.39 - tall / 2)));
      result.zoom = { left, top, width: span, height: tall };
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

/** Fit names in order of importance, independently of the width of the Time page.
 * A narrower picture turns the less prominent names into diamonds. */
export function worldTimeline(track: HTMLElement, range: HTMLSelectElement, visit: (when: Moment) => void) {
  const dates = byId('world-dates');
  const names = byId('world-time-pins');
  const period = byId<HTMLSelectElement>('world-period');
  period.addEventListener('change', () => {
    range.value = period.value;
    range.dispatchEvent(new Event('change'));
  });
  const buttons = ['back', 'slower', 'faster'].map((id) => {
    const source = byId<HTMLButtonElement>(id);
    const button = byId<HTMLButtonElement>(`world-${id}`);
    button.addEventListener('click', () => source.click());
    return { source, button };
  });
  let draw: (() => void) | undefined;
  new ResizeObserver(() => draw?.()).observe(track);
  return {
    shown() {
      for (const { source, button } of buttons) {
        if (button.disabled !== source.disabled) button.disabled = source.disabled;
      }
      if (period.hidden !== range.hidden) period.hidden = range.hidden;
      if (period.hidden) return;
      if (period.length !== range.length || period.title !== range.title) {
        period.replaceChildren(...Array.from(range.options, (option) => option.cloneNode(true)));
        period.title = range.title;
      }
      if (period.value !== range.value) period.value = range.value;
    },
    line(given: LineOfTime, ages: Ages, dated: Dated, moments: readonly Moment[]) {
      draw = () => {
        const width = track.clientWidth;
        if (!width) return;
        const room = { apart: 128 / width, letter: 5.5 / width, mark: 16 / width };
        const { ticks, marks } = ticksOn(given, ages, dated, room, moments);
        const first = ticks[0];
        write(byId('world-first'), first?.moment ? '' : (first?.words ?? ''));
        write(byId('world-last'), ticks.at(-1)?.words ?? '');
        const other = ticks.slice(1, -1).filter((tick) => !tick.moment);
        const labels = fitted(dates, other.length, () => document.createElement('span'));
        for (const [index, label] of labels.entries()) {
          const tick = other[index];
          if (!tick) continue;
          write(label, tick.words);
          label.style.left = `${tick.share * 100}%`;
        }
        const named = ticks.flatMap(({ moment }) => moment ?? []);
        const offered = [...named, ...marks].sort((a, b) => a.share - b.share);
        const pins = fitted(names, offered.length, () => document.createElement('button'));
        for (const [index, pin] of pins.entries()) {
          const moment = offered[index];
          if (!moment) continue;
          const { share, name } = moment;
          const small = marks.includes(moment);
          pin.type = 'button';
          pin.classList.toggle('mark', small);
          pin.classList.toggle('first', share === 0);
          pin.style.left = `${share * 100}%`;
          pin.dataset.name = name;
          // Near either end of the line, bring the hover label back onto the picture.
          const half = Math.min(width / 2, name.length * 3.1 + 9);
          const centre = Math.max(half, Math.min(width - half, width * share));
          pin.style.setProperty('--offset', `${centre - width * share}px`);
          pin.setAttribute(
            'aria-label',
            `${name}, ${whenInWords(moment.date, dated.release, dated.calendar)}`,
          );
          write(pin, small ? '' : name);
          pin.onclick = () => visit(moment);
        }
      };
      draw();
    },
  };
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
        <div id="world-when">
          <span id="world-time-value"></span><span id="world-time-speed"></span>
        </div>
        <select id="world-period" aria-label="Time scale range" hidden></select>
        <div id="world-transport" role="group" aria-label="Playback on the picture">
          <button type="button" id="world-back" aria-label="Play backwards" title="Play backwards"></button>
          <button type="button" id="world-time-play" aria-label="Go on" data-time="still"></button>
          <button type="button" id="world-slower">Slower</button>
          <button type="button" id="world-faster">Faster</button>
        </div>
        <button type="button" class="world-remove" id="world-time-remove" aria-label="Remove time scale" title="Remove time scale"></button>
      </div>
      <div id="world-time-slider" role="slider" tabindex="0" aria-label="Time on the world" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <i></i>
        <span id="world-first"></span><span id="world-last"></span>
        <div id="world-dates"></div>
      </div>
      <div id="world-time-pins"></div>
    </section>
    <section class="world-scale" id="world-zoom" aria-label="Zoom scale" data-over-picture hidden>
      <button type="button" class="world-remove" id="world-zoom-remove" aria-label="Remove zoom scale" title="Remove zoom scale"></button>
      <div id="world-zoom-slider" role="slider" tabindex="0" aria-label="View width on the world"
        aria-orientation="vertical" aria-valuemin="-35" aria-valuemax="27" aria-valuenow="0">
        <div id="world-zoom-divisions"></div><div id="world-zoom-marks"></div>
        <div id="world-zoom-steps"></div><i><span id="world-zoom-value"></span></i>
      </div>
      <button type="button" id="world-zoom-in" aria-label="Zoom in" title="Zoom in">+</button>
      <button type="button" id="world-zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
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
