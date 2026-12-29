import type { Pair } from '../../../contract/places.ts';
import { compareDates, type ExactDate } from '../../../contract/time/dates.ts';
import { type Sample, sampleGeography } from '../../../engine/act/dated.ts';
import { project, projectArea, projectLine } from '../../../engine/act/geography.ts';
import type { Shown, Surface } from '../../../engine/act/notices.ts';
import { dated, earth, mapWidth } from './chronicle.ts';
import type { Atlas, Stop } from './collections.ts';

type Pixel = { x: number; y: number };
type Parts = readonly (readonly Pixel[])[];

function trace(pen: CanvasRenderingContext2D, parts: Parts, closed = false) {
  pen.beginPath();
  for (const part of parts) {
    const first = part[0];
    if (!first) continue;
    pen.moveTo(first.x, first.y);
    for (let i = 1; i < part.length; i++) {
      const p = part[i];
      if (p) pen.lineTo(p.x, p.y);
    }
    if (closed) pen.closePath();
  }
}

// Midpoint of the widest interior span across the middle of the visible region.
// A concave region's average corner can fall outside it.
function interior(parts: Parts) {
  let best: Pixel | undefined;
  let width = 0;
  for (const part of parts) {
    let top = Infinity,
      bottom = -Infinity;
    for (const p of part) {
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
    const y = (top + bottom) / 2;
    const cuts: number[] = [];
    let a = part.at(-1);
    for (const b of part) {
      if (a && a.y > y !== b.y > y) cuts.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y));
      a = b;
    }
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i += 2) {
      const left = cuts[i - 1],
        right = cuts[i];
      if (left !== undefined && right !== undefined && right - left > width) {
        width = right - left;
        best = { x: (right + left) / 2, y };
      }
    }
  }
  return best;
}

function ink(
  pen: CanvasRenderingContext2D,
  shown: Shown,
  stop: Stop,
  points: readonly Pair[],
  w: number,
  h: number,
) {
  const { feature: f, color } = stop;
  const first = points[0];
  if (!first || points.length < 2) return;
  const area = f.kind === 'area';
  let label: Pixel | undefined;
  if (area) {
    const parts = projectArea(shown, earth, points, w, h);
    if (parts.length) {
      trace(pen, parts, true);
      pen.fillStyle = `${color}52`;
      pen.fill('evenodd');
      label = interior(parts);
    }
  }
  // Stroke only the original edges. A limb or window edge is never a frontier.
  const segments = projectLine(shown, earth, area ? [...points, first] : points, w, h);
  if (!segments.length) return label;
  trace(pen, segments);
  pen.setLineDash(f.kind === 'line' ? [8, 6] : []);
  pen.strokeStyle = '#061523aa';
  pen.lineWidth = area ? 4 : 5;
  pen.stroke();
  pen.strokeStyle = color;
  pen.lineWidth = area ? 1.7 : 2.7;
  pen.stroke();
  if (f.kind === 'line') {
    const part = segments[0];
    return part?.[Math.floor(part.length / 2)];
  }
  return label;
}

function markFor(stop: Stop, read: (id: string) => void) {
  const mark = document.createElement('button');
  mark.type = 'button';
  mark.hidden = true;
  mark.dataset.portal = stop.key;
  mark.dataset.kind = stop.battle ? 'battle' : stop.feature.kind === 'point' ? 'journey' : stop.feature.kind;
  mark.style.setProperty('--seal', stop.color);
  mark.onclick = () => read(stop.key);
  const icon = document.createElement('i');
  icon.textContent = stop.battle
    ? '×'
    : stop.feature.kind === 'area'
      ? '◇'
      : stop.feature.kind === 'line'
        ? '–'
        : '';
  const name = document.createElement('span');
  const sub = document.createElement('small');
  name.append(stop.feature.title, sub);
  mark.append(icon, name);
  const detail = stop.feature.kind === 'track' ? 'Estimated path' : dated(stop);
  mark.setAttribute('aria-label', `Read about ${stop.feature.title}, ${detail}`);
  sub.textContent = `${detail}  ·  Read ↗`;
  return mark;
}

// A worker can send a fresh copy of an unchanged surface with each picture.
function sameSurface(a: Surface, b: Surface) {
  return (
    a === b ||
    (a.thing === b.thing &&
      a.radius === b.radius &&
      a.perspective === b.perspective &&
      a.at.every((v, i) => v === b.at[i]) &&
      a.axes.every((axis, i) => axis.every((v, j) => v === b.axes[i]?.[j])))
  );
}

// Only marks in this row and the two beside it can be closer than one spacing.
function reserve(rows: Pixel[][], at: Pixel) {
  const spacing = 39;
  const row = Math.floor(at.y / spacing);
  for (let i = row - 1; i <= row + 1; i++) {
    const taken = rows[i];
    if (!taken) continue;
    for (const p of taken) {
      const dx = p.x - at.x,
        dy = p.y - at.y;
      if (dx * dx + dy * dy < spacing * spacing) return false;
    }
  }
  rows[row] ??= [];
  rows[row].push(at);
  return true;
}

export function historyMap(layer: HTMLElement, atlas: Atlas, read: (id: string) => void) {
  const { data, stops, end } = atlas;
  layer.replaceChildren();
  const canvas = document.createElement('canvas');
  const hasInk = data.entries.some((e) => e.feature.kind !== 'point');
  const pen = hasInk ? canvas.getContext('2d') : null;
  canvas.hidden = true;
  if (pen) layer.append(canvas);
  const marks = new Map<string, { stop: Stop; mark: HTMLButtonElement }>();
  for (const stop of stops) {
    if (marks.has(stop.feature.id)) continue;
    const mark = markFor(stop, read);
    marks.set(stop.feature.id, { stop, mark });
    layer.append(mark);
  }
  const tracks = data.entries.filter(({ feature }) => feature.kind === 'track');
  let sampled: ExactDate | undefined;
  let moving = false;
  let samples: readonly Sample[] = [];
  let last: { surface: Surface; w: number; h: number; scale: number } | undefined;
  let selection: string | undefined;
  let points: { id: string; mark: HTMLButtonElement; at: Pixel; priority: number }[] = [];
  let visible = new Map<HTMLButtonElement, Pixel>();

  return (shown: Shown, w: number, h: number, selected?: Stop) => {
    const { date, width } = shown.view;
    const { surface } = shown;
    if (
      width < mapWidth ||
      width > 30_000_000 ||
      date.day >= end ||
      surface?.thing !== earth ||
      w <= 0 ||
      h <= 0
    ) {
      if (last) {
        if (pen) canvas.hidden = true;
        for (const mark of visible.keys()) mark.hidden = true;
        visible.clear();
        last = undefined;
      }
      return;
    }

    // Fixed facts change at midnight. A track between stops also needs the exact time.
    const newDay = sampled?.day !== date.day;
    const newTime = newDay || (moving && sampled && compareDates(sampled, date) !== 0);
    const scale = pen ? Math.min(window.devicePixelRatio, 2) : 1;
    const resized = last?.w !== w || last?.h !== h || last?.scale !== scale;
    const redraw = newTime || resized || !last || !sameSurface(last.surface, surface);
    const id = selected?.feature.id;
    if (!redraw && selection === id) return;
    selection = id;
    if (newTime) {
      if (newDay)
        moving = tracks.some(({ from, days }) => from <= date.day && date.day < (days.at(-1) ?? from));
      samples = sampleGeography(data, date);
      sampled = date;
    }
    if (redraw) {
      if (pen) {
        if (!last) canvas.hidden = false;
        if (resized) {
          const across = Math.round(w * scale),
            down = Math.round(h * scale);
          if (canvas.width !== across || canvas.height !== down) {
            canvas.width = across;
            canvas.height = down;
          }
          pen.setTransform(scale, 0, 0, scale, 0, 0);
          pen.lineCap = 'round';
          pen.lineJoin = 'round';
        }
        pen.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
      }
      last = { surface, w, h, scale };
      points = [];
      for (const sample of samples) {
        const { feature: f } = sample;
        const pair = marks.get(f.id);
        if (!pair) continue;
        const { stop, mark } = pair;
        const anchor = sample.points && pen ? ink(pen, shown, stop, sample.points, w, h) : undefined;
        const at = f.kind === 'point' || f.kind === 'track' ? project(shown, earth, sample.at, w, h) : anchor;
        if (
          !at ||
          at.x < 0 ||
          at.y < 0 ||
          at.x >= w ||
          at.y >= h ||
          (h <= 530 && (at.y > h - 139 || at.y < 130))
        )
          continue;
        points.push({ id: f.id, mark, at, priority: f.kind === 'track' ? date.day - 0.5 : stop.day });
      }
    }

    // A selection can change which overlapping mark wins without changing any projected place.
    const before = visible;
    visible = new Map();
    const rows: Pixel[][] = [];
    const priority = (point: (typeof points)[number]) => (point.id === selection ? Infinity : point.priority);
    for (const point of points.toSorted((a, b) => priority(b) - priority(a))) {
      const { mark, at } = point;
      if (!reserve(rows, at)) continue;
      visible.set(mark, at);
      const was = before.get(mark);
      if (!was) mark.hidden = false;
      const current = String(point.id === selection);
      if (mark.dataset.today !== current) mark.dataset.today = current;
      if (was?.x !== at.x || was.y !== at.y) mark.style.transform = `translate(${at.x}px,${at.y}px)`;
      if (resized || was?.x !== at.x) {
        const left = String(at.x >= w / 2);
        if (mark.dataset.left !== left) mark.dataset.left = left;
        const shift = `${Math.max(110 - at.x, Math.min(0, w - 110 - at.x))}px`;
        if (mark.style.getPropertyValue('--shift') !== shift) mark.style.setProperty('--shift', shift);
      }
    }
    for (const mark of before.keys()) if (!visible.has(mark)) mark.hidden = true;
  };
}
