import { projectAreas } from '../../../engine/act/geography.ts';
import type { Shown, Surface } from '../../../engine/act/notices.ts';
import { earth } from '../history/chronicle.ts';
import type { Polity, Territory } from './records.ts';

type Point = { x: number; y: number };
type Path = readonly Point[];

// Colour belongs to the polity, independent of the neighbours and date currently in view.
const washes = [
  '#32d9a4',
  '#e379a2',
  '#7adbed',
  '#b3db79',
  '#cda4fa',
  '#fb945d',
  '#60cd9e',
  '#a496fc',
  '#56b5ed',
  '#fe7866',
  '#a1d963',
  '#4adcc9',
  '#f6b470',
  '#ed8cc7',
  '#769ffb',
  '#d9d86b',
  '#6fc2ba',
];

function wash(id: string) {
  let key = 0;
  for (let i = 0; i < id.length; i++) key = Math.imul(key, 31) + id.charCodeAt(i);
  return washes[(key >>> 0) % washes.length] as string;
}

function part(path: Path) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity,
    twice = 0;
  let a = path.at(-1) as Point;
  for (const b of path) {
    left = Math.min(left, b.x);
    right = Math.max(right, b.x);
    top = Math.min(top, b.y);
    bottom = Math.max(bottom, b.y);
    twice += a.x * b.y - a.y * b.x;
    a = b;
  }
  return { path, left, right, top, bottom, area: Math.abs(twice) / 2 };
}

type Part = ReturnType<typeof part>;
interface Region {
  polity: Polity;
  fills: Part[];
  edges: Path[];
  main: Part;
}

function regions(shown: Shown, territories: readonly Territory[], width: number, height: number) {
  const project = projectAreas(shown, earth, width, height);
  const result: Region[] = [];
  for (const { polity, rings } of territories) {
    const fills: Part[] = [];
    const edges: Path[] = [];
    let main: Part | undefined;
    for (const ring of rings) {
      const shape = project(ring);
      for (const path of shape.fills) {
        const piece = part(path);
        fills.push(piece);
        if (!main || piece.area > main.area) main = piece;
      }
      for (const path of shape.edges) edges.push(path);
    }
    if (main) result.push({ polity, fills, edges, main });
  }
  return result;
}

// Both picks and names use exactly the same even-odd rule as the canvas fill.
// At a pick we need only the parity of the crossings to its right.
function crosses(path: Path, y: number, x: number, cuts?: number[]) {
  let odd = false;
  let a = path.at(-1) as Point;
  for (const b of path) {
    if (a.y > y !== b.y > y) {
      const cut = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      if (cut > x) odd = !odd;
      cuts?.push(cut);
    }
    a = b;
  }
  return odd;
}

function covers({ fills }: Region, x: number, y: number) {
  let inside = false;
  for (const p of fills) {
    if (x < p.left || x > p.right || y < p.top || y > p.bottom) continue;
    if (crosses(p.path, y, x)) inside = !inside;
  }
  return inside;
}

// Try the middle of the largest visible piece first, then nearby spans for
// crescents, islands and enclaves. A bounding-box centre can fall in the sea.
function interior({ main, fills }: Region) {
  let best: { x: number; y: number; width: number } | undefined;
  let score = 0;
  const cuts: number[] = [];
  for (const portion of [0.5, 0.36, 0.64, 0.23, 0.77]) {
    const y = main.top + (main.bottom - main.top) * portion;
    cuts.length = 0;
    for (const p of fills) {
      if (y >= p.top && y <= p.bottom) crosses(p.path, y, 0, cuts);
    }
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i += 2) {
      const left = Math.max(main.left, cuts[i - 1] as number);
      const right = Math.min(main.right, cuts[i] as number);
      const width = right - left;
      const value = width * (1 - Math.abs(portion - 0.5));
      if (value > score) {
        best = { x: (right + left) / 2, y, width };
        score = value;
      }
    }
  }
  return best;
}

function lines(name: string, width: number, pen: CanvasRenderingContext2D) {
  if (pen.measureText(name).width <= width) return [name];
  let split = -1;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === ' ' && Math.abs(i - name.length / 2) < Math.abs(split - name.length / 2)) split = i;
  }
  return split < 0 ? [name] : [name.slice(0, split), name.slice(split + 1)];
}

interface Label {
  x: number;
  y: number;
  w: number;
  h: number;
  polity: Polity;
}

function names(
  pen: CanvasRenderingContext2D,
  visible: Region[],
  width: number,
  height: number,
  selected?: string,
) {
  pen.font = '600 12px system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.letterSpacing = '0.3px';
  pen.strokeStyle = '#06101ee0';
  pen.lineWidth = 3;
  const boxes: Label[] = [];
  const rank = (region: Region) => (region.polity.id === selected ? Infinity : region.main.area);
  for (const region of visible.toSorted((a, b) => rank(b) - rank(a))) {
    const { polity, main } = region;
    const chosen = polity.id === selected;
    const alone = chosen || visible.length <= 6;
    if (main.area < (alone ? 18 : 1450)) continue;
    const at = interior(region);
    if (!at) continue;
    const { x } = at;
    const rows = lines(polity.name, at.width, pen);
    const w = Math.max(...rows.map((row) => pen.measureText(row).width));
    const h = 14 * rows.length;
    if (!alone && (w > at.width * 1.32 || h * w > main.area || main.bottom - main.top < h + 6)) continue;
    if (x < w / 2 + 12 || x > width - w / 2 - 12) continue;
    // On sparse early maps a name can be wider than the whole country.
    // Lead the eye to the small outline instead of covering it with type.
    const positions =
      alone && w > at.width * 1.25 ? [main.top - 14 - h / 2, main.bottom + 14 + h / 2] : [at.y];
    const y = positions.find(
      (row) =>
        row >= h / 2 + 12 &&
        row <= height - h / 2 - 12 &&
        !boxes.some((b) => Math.abs(x - b.x) < (b.w + w) / 2 + 12 && Math.abs(row - b.y) < (b.h + h) / 2 + 8),
    );
    if (y === undefined) continue;
    if (y !== at.y) {
      pen.beginPath();
      pen.moveTo(x, at.y);
      pen.lineTo(x, y + Math.sign(at.y - y) * (h / 2 + 2));
      pen.lineWidth = 2.5;
      pen.stroke();
      pen.lineWidth = 1;
      pen.strokeStyle = '#fff5de';
      pen.stroke();
      pen.strokeStyle = '#06101ee0';
      pen.lineWidth = 3;
    }
    boxes.push({ x, y, w, h, polity });
    pen.fillStyle = chosen ? '#fff2ba' : '#fffaf0';
    for (const [i, row] of rows.entries()) {
      const baseline = y + 14 * (i - (rows.length - 1) / 2);
      pen.strokeText(row, x, baseline);
      pen.fillText(row, x, baseline);
    }
  }
  return boxes;
}

function trace(pen: CanvasRenderingContext2D, path: Path) {
  const first = path[0];
  if (!first) return;
  pen.moveTo(first.x, first.y);
  for (let i = 1; i < path.length; i++) {
    const p = path[i] as Point;
    pen.lineTo(p.x, p.y);
  }
}

function paint(
  pen: CanvasRenderingContext2D,
  visible: Region[],
  width: number,
  height: number,
  selected?: string,
) {
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  for (const { polity, fills } of visible) {
    pen.beginPath();
    for (const { path } of fills) {
      trace(pen, path);
      pen.closePath();
    }
    pen.fillStyle = polity.id === selected ? '#ffce62c7' : `${wash(polity.id)}90`;
    pen.fill('evenodd');
  }
  // Draw shared edges in one pass so they have the same weight as coastlines.
  const stroke = (ink: string, size: number) => {
    pen.strokeStyle = ink;
    pen.lineWidth = size;
    pen.stroke();
  };
  pen.beginPath();
  for (const { edges } of visible) for (const path of edges) trace(pen, path);
  stroke('#061427a6', 2.1);
  stroke('#fff7dedb', 0.95);
  const chosen = visible.find(({ polity }) => polity.id === selected);
  if (chosen) {
    pen.beginPath();
    for (const path of chosen.edges) trace(pen, path);
    stroke('#281708e6', 4.3);
    stroke('#ffdf86', 2.4);
  }
  return names(pen, visible, width, height, selected);
}

function same(a: Surface, b: Surface) {
  return (
    a === b ||
    (a.thing === b.thing &&
      a.radius === b.radius &&
      a.perspective === b.perspective &&
      a.at.every((v, i) => v === b.at[i]) &&
      a.axes.every((axis, i) => axis.every((v, j) => v === b.axes[i]?.[j])))
  );
}

/** The owner sizes the canvas. Drawing and picking both use CSS pixels. */
export function borderMap(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d');
  let visible: Region[] = [];
  let labels: Label[] = [];
  let last:
    | {
        surface: Surface;
        territories: readonly Territory[];
        width: number;
        height: number;
        across: number;
        down: number;
        selected: string | undefined;
      }
    | undefined;
  function draw(
    shown: Shown,
    territories: readonly Territory[],
    width: number,
    height: number,
    selected?: string,
  ) {
    if (!pen) return;
    const { surface } = shown;
    const { width: across, height: down } = canvas;
    if (surface?.thing !== earth || !territories.length || !(width > 0 && height > 0 && across && down)) {
      if (last) {
        pen.resetTransform();
        pen.clearRect(0, 0, across, down);
        last = undefined;
        visible = [];
        labels = [];
      }
      return;
    }
    if (
      last &&
      last.territories === territories &&
      last.width === width &&
      last.height === height &&
      same(last.surface, surface)
    ) {
      if (last.selected === selected && last.across === across && last.down === down) return;
    } else {
      visible = regions(shown, territories, width, height);
    }
    last = { surface, territories, width, height, across, down, selected };
    pen.setTransform(across / width, 0, 0, down / height, 0, 0);
    pen.clearRect(0, 0, width, height);
    labels = paint(pen, visible, width, height, selected);
  }
  function hit(x: number, y: number) {
    return (
      labels.find((b) => Math.abs(x - b.x) <= b.w / 2 + 2 && Math.abs(y - b.y) <= b.h / 2 + 2)?.polity ??
      visible.findLast((region) => covers(region, x, y))?.polity
    );
  }
  return { draw, hit };
}
