import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { project, projectLine } from '../../engine/act/geography.ts';
import type { Shown, Surface } from '../../engine/act/notices.ts';
import { daylight, solarMoment } from './daylight.ts';
import { travelTime } from './flash.ts';
import { earth } from './history/chronicle.ts';
import { lengthInWords, roundLength } from './words.ts';
import './lenses.css';

export type Lens = 'sunlight' | 'light-time';

export function lensAvailable(id: Lens, { view, surface, settled }: Shown): boolean {
  const { width } = view;
  if (settled === 'not here yet' || !Number.isFinite(width) || width <= 0) return false;
  if (id === 'light-time') return true;
  return (
    surface?.thing === earth &&
    Number.isFinite(surface.radius) &&
    surface.radius > 0 &&
    width >= 6e6 &&
    width <= 32e6
  );
}

// The short side measures the plane through the pin. The rings compare lengths
// in that plane, with no inference about depth, material or cosmic expansion.
export function lightRings(width: number, short: number) {
  const round = roundLength(width * 0.15);
  const step = round < width * 0.09 ? 2 * round : round;
  const rings = [];
  for (let i = 1; i <= 4; i++) {
    const metres = i * step;
    if (metres > 0.45 * width) break;
    rings.push({ radius: (metres / width) * short, metres, time: travelTime(metres) });
  }
  return rings;
}

// Same circular orbit and mean solar time as the daylight lesson. The public
// notice has no lamp direction. Never present this estimate as a shader sample.
export function overheadSun(date: ExactDate): Pair | undefined {
  const moment = solarMoment(date, 0);
  if (!moment) return;
  const { month, hour } = moment;
  return [(12 - hour) * 15, daylight(0, month, hour).declination];
}

const blue = '#b1e3fa';
const gold = '#ffda90';
const cream = '#fff7e3';
const shadow = '#061020';
const turn = 2 * Math.PI;

// projectLine clips against the real limb and the viewport. Short arcs
// approximate each small circle, with no line across a hidden stretch.
function parallel(latitude: number, name: string, colour: string) {
  const points = Array.from({ length: 181 }, (_, i): Pair => [2 * i - 180, latitude]);
  return { points, name, latitude, colour };
}
const tilt = daylight(0, 5, 12).declination;
const parallels = [
  parallel(0, 'Equator', cream),
  parallel(tilt, 'Tropic of Cancer', gold),
  parallel(-tilt, 'Tropic of Capricorn', gold),
  parallel(90 - tilt, 'Arctic Circle', blue),
  parallel(tilt - 90, 'Antarctic Circle', blue),
];

export function latitudeLines(shown: Shown, width: number, height: number) {
  return parallels.flatMap(({ points, name, latitude, colour }) => {
    const paths = projectLine(shown, earth, points, width, height);
    return paths.length ? [{ name, latitude, colour, paths }] : [];
  });
}

type Point = { x: number; y: number };
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
type Pen = CanvasRenderingContext2D;

function free({ x, y }: Point, covered: readonly Box[]) {
  return !covered.some((b) => x > b.left - 4 && x < b.right + 4 && y > b.top - 4 && y < b.bottom + 4);
}

function stroke(pen: Pen, colour: string, weight = 1) {
  pen.strokeStyle = '#030a167d';
  pen.lineWidth = weight + 1.8;
  pen.stroke();
  pen.strokeStyle = colour;
  pen.lineWidth = weight;
  pen.stroke();
}

function dot(pen: Pen, { x, y }: Point, colour: string, size = 2.6) {
  pen.beginPath();
  pen.arc(x, y, size, 0, turn);
  pen.fillStyle = colour;
  pen.strokeStyle = shadow;
  pen.lineWidth = 2;
  pen.stroke();
  pen.fill();
}

// A short leader leaves the subject of each label visible. Try the other
// side and a shorter label before letting words touch the controls.
function lettering(pen: Pen, width: number, height: number, covered: readonly Box[]) {
  const occupied = [...covered];
  const small = Math.min(width, height) < 540;
  const title = small ? '600 12px system-ui' : '600 16px Baskerville, Georgia, serif';
  const note = '500 12px system-ui';
  return (point: Point, name: string, detail: string, colour: string, side = 1, brief = detail) => {
    if (!free(point, occupied)) return;
    pen.font = title;
    const full = pen.measureText(name).width;
    pen.font = note;
    const sub = pen.measureText(detail).width;
    const single = pen.measureText(brief).width;
    for (const both of [true, false]) {
      const across = both ? Math.max(full, sub) : single;
      const down = both ? 19 : 10;
      for (const direction of [side, -side]) {
        const x = point.x + direction * (small ? 18 : 36);
        const left = direction === 1 ? x : x - across;
        const right = left + across;
        if (left < 10 || right > width - 10) continue;
        for (const rise of [0, -24, 24, -48, 48]) {
          const y = point.y + rise;
          const top = y - down;
          const bottom = y + down;
          if (top < 8 || bottom > height - 8) continue;
          if (
            occupied.some((b) => b.left < right + 8 && b.right > left - 8 && b.top < bottom && b.bottom > top)
          )
            continue;
          occupied.push({ left, right, top, bottom });
          const pad = small ? 8 : 12;
          occupied.push({
            left: point.x - pad,
            right: point.x + pad,
            top: point.y - pad,
            bottom: point.y + pad,
          });
          pen.clearRect(left - 3, top, across + 6, 2 * down);
          pen.beginPath();
          pen.moveTo(point.x, point.y);
          pen.lineTo(x - direction * 8, y);
          stroke(pen, colour, 0.85);
          dot(pen, point, colour);
          pen.textAlign = direction === 1 ? 'left' : 'right';
          pen.textBaseline = 'middle';
          pen.lineWidth = 3;
          pen.strokeStyle = '#020a17bf';
          pen.shadowColor = shadow;
          pen.shadowBlur = 4;
          if (both) {
            pen.font = title;
            pen.fillStyle = cream;
            pen.strokeText(name, x, y - 8);
            pen.fillText(name, x, y - 8);
          }
          pen.font = note;
          pen.fillStyle = colour;
          pen.strokeText(both ? detail : brief, x, both ? y + 9 : y);
          pen.fillText(both ? detail : brief, x, both ? y + 9 : y);
          pen.shadowBlur = 0;
          return;
        }
      }
    }
  };
}

function latitudeName(angle: number) {
  return Math.abs(angle) < 0.05 ? '0°' : `${Math.abs(angle).toFixed(1)}° ${angle > 0 ? 'N' : 'S'}`;
}

function sunlight(pen: Pen, shown: Shown, width: number, height: number, covered: readonly Box[]) {
  const label = lettering(pen, width, height, covered);
  const lines = latitudeLines(shown, width, height).flatMap(({ paths, name, latitude, colour }) => {
    let at: Point | undefined;
    pen.beginPath();
    for (const path of paths) {
      for (const [i, point] of path.entries()) {
        const { x, y } = point;
        if (i === 0) pen.moveTo(x, y);
        else pen.lineTo(x, y);
        // Keep the label on the rightmost exposed part, even around a pole.
        if ((!at || x > at.x) && x > 4 && x < width - 4 && free(point, covered)) at = point;
      }
    }
    pen.setLineDash(!latitude ? [] : Math.abs(latitude) > 45 ? [1, 4] : [7, 5]);
    stroke(pen, colour, latitude ? 1.1 : 1.4);
    pen.setLineDash([]);
    if (!at) return [];
    return [{ at, name, latitude, colour }];
  });

  const sun = overheadSun(shown.view.date);
  const at = sun && project(shown, earth, sun, width, height);
  const words = lines.map(({ name, latitude }) => `${name} ${latitudeName(latitude)}`);
  if (sun && at) {
    const detail = `≈ ${latitudeName(sun[1])}`;
    words.push(`Estimated overhead Sun ${detail}`);
    label(at, 'Sun overhead', detail, gold, -1);
    const { x, y } = at;
    pen.beginPath();
    pen.arc(x, y, 9, 0, turn);
    for (let i = 0; i < 8; i++) {
      const dx = Math.cos((i * turn) / 8),
        dy = Math.sin((i * turn) / 8);
      pen.moveTo(x + dx * 12, y + dy * 12);
      pen.lineTo(x + dx * 15, y + dy * 15);
    }
    stroke(pen, gold, 1.3);
    pen.shadowColor = gold;
    pen.shadowBlur = 10;
    dot(pen, at, cream, 4.5);
    pen.shadowBlur = 0;
  }
  for (const { at, name, latitude, colour } of lines) {
    const title = width - at.x < 145 && Math.abs(latitude) === tilt ? 'Tropic' : name;
    label(at, title, latitudeName(latitude), colour);
  }
  return words.join('. ');
}

function lightTime(pen: Pen, metres: number, width: number, height: number, covered: readonly Box[]) {
  const label = lettering(pen, width, height, covered);
  const x = width / 2,
    y = height / 2;
  const rings = lightRings(metres, Math.min(width, height));
  const words = ['Light travel time in a vacuum from the centre, in the plane of the picture'];
  for (const [i, { radius }] of rings.entries()) {
    pen.beginPath();
    pen.arc(x, y, radius, 0, turn);
    pen.setLineDash(i === 0 ? [] : [3, 5]);
    stroke(pen, i === 0 ? gold : '#b6e4ffd1', 1.1);
    pen.setLineDash([]);
    pen.beginPath();
    for (let j = 0; j < 12; j++) {
      const dx = Math.cos((j * turn) / 12),
        dy = Math.sin((j * turn) / 12);
      const size = j % 3 ? 2 : 5;
      pen.moveTo(x + dx * (radius - size), y + dy * (radius - size));
      pen.lineTo(x + dx * (radius + size), y + dy * (radius + size));
    }
    stroke(pen, cream);
  }
  dot(pen, { x, y }, gold, 4);
  for (const [i, { radius, time, metres }] of rings.entries()) {
    const distance = lengthInWords(metres);
    words.push(`${distance} in ${time}`);
    const side = Math.min(width, height) < 580 && i % 2 ? -1 : 1;
    const point = { x: x + side * radius * 0.6, y: y - radius * 0.8 };
    label(point, time, distance, i === 0 ? gold : blue, side, time);
  }
  return words.join('. ');
}

function same(a: Surface | undefined, b: Surface | undefined) {
  return (
    a === b ||
    (a &&
      b &&
      a.radius === b.radius &&
      a.perspective === b.perspective &&
      a.at.every((n, i) => n === b.at[i]) &&
      a.axes.every((axis, i) => axis.every((n, j) => n === b.axes[i]?.[j])))
  );
}

export function mountLenses(universe: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.id = 'lens-ink';
  canvas.hidden = true;
  canvas.setAttribute('role', 'img');
  universe.insertBefore(canvas, universe.querySelector('#place')?.nextSibling ?? null);
  let pen: Pen | null = null;
  let active: Lens | undefined;
  let last: Shown | undefined;
  let drawn: Shown | undefined;
  let width = 0,
    height = 0;
  let covered: Box[] = [];

  function paint() {
    if (!pen || !active || !last || !width || !height || !lensAvailable(active, last)) {
      if (!canvas.hidden) canvas.hidden = true;
      drawn = undefined;
      return;
    }
    if (
      drawn &&
      (active === 'light-time'
        ? drawn.view.width === last.view.width
        : drawn.view.date.day === last.view.date.day &&
          drawn.view.date.nanoseconds === last.view.date.nanoseconds &&
          same(drawn.surface, last.surface))
    )
      return;
    drawn = last;
    pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    const words =
      active === 'sunlight'
        ? sunlight(pen, last, width, height, covered)
        : lightTime(pen, last.view.width, width, height, covered);
    if (canvas.getAttribute('aria-label') !== words) canvas.setAttribute('aria-label', words);
    if (canvas.hidden !== !words) canvas.hidden = !words;
  }

  function measure() {
    if (!active) return;
    const origin = universe.getBoundingClientRect();
    width = origin.width;
    height = origin.height;
    const scale = Math.min(2, window.devicePixelRatio);
    const across = Math.round(width * scale),
      down = Math.round(height * scale);
    if (canvas.width !== across) canvas.width = across;
    if (canvas.height !== down) canvas.height = down;
    covered = Array.from(document.querySelectorAll('[data-over-picture], #owed, #card'), (element) => {
      const box = element.getBoundingClientRect();
      return new DOMRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
    }).filter((box) => box.width && box.height);
    drawn = undefined;
    paint();
  }

  const sizes = new ResizeObserver(measure);
  const moved = new MutationObserver(() => {
    if (!document.querySelector('#pages[data-dragging]')) measure();
  });
  return {
    show(id: Lens | undefined) {
      if (active === id) return;
      active = id;
      sizes.disconnect();
      moved.disconnect();
      if (!id) {
        delete canvas.dataset.lens;
        canvas.removeAttribute('aria-label');
        canvas.width = 0;
        canvas.hidden = true;
        drawn = undefined;
        return;
      }
      pen ??= canvas.getContext('2d');
      canvas.dataset.lens = id;
      for (const element of [universe, ...document.querySelectorAll('[data-over-picture], #owed, #card')]) {
        sizes.observe(element);
        moved.observe(element, {
          attributes: true,
          attributeFilter: ['style', 'data-dragging', 'data-dock'],
        });
      }
      measure();
    },
    shown(notice: Shown) {
      last = notice;
      if (active) paint();
    },
  };
}
