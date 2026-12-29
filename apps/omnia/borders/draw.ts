import type { Shown, Surface } from '../../../engine/act/notices.ts';
import { earth } from '../history/chronicle.ts';
import type { Polity, Territory } from './records.ts';
import { type Bounds, covers, interior, type Path, type Point, type Region, regions } from './regions.ts';

// When one screen spans less than an eighth of Earth's radius, the
// generalisation of this atlas starts to dominate the visible outline.
export const localRadius = 8;

// Keep the full catalogue name. Balance by printed width, allowing a third
// line for a long formal name on a tall, narrow patch of land.
function lettering(pen: CanvasRenderingContext2D, name: string, width: number, tall: boolean) {
  const measure = (word: string) => pen.measureText(word).width;
  let rows = [name];
  let span = measure(name);
  if (span <= width) return { rows, span };
  const balance = (option: string[]) => {
    // Avoid stranding a short connecting word on its own line.
    if (option.some((row) => row.length < 3)) return;
    const widest = Math.max(...option.map(measure));
    if (widest < span) {
      rows = option;
      span = widest;
    }
  };
  const words = name.split(' ');
  for (let i = 1; i < words.length; i++) balance([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  if (span > width * 1.08 && tall) {
    for (let i = 1; i + 1 < words.length; i++) {
      for (let j = i + 1; j < words.length; j++) {
        balance([words.slice(0, i).join(' '), words.slice(i, j).join(' '), words.slice(j).join(' ')]);
      }
    }
  }
  return { rows, span };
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
  occupied: readonly Bounds[],
  sparse: boolean,
  selected?: string,
) {
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.strokeStyle = '#041222b8';
  pen.shadowColor = '#020913cd';
  pen.shadowBlur = 3;
  const boxes: Label[] = [];
  const rank = (region: Region) => (region.polity.id === selected ? Infinity : region.main.area);
  for (const region of visible.toSorted((a, b) => rank(b) - rank(a))) {
    const { polity, main } = region;
    const chosen = polity.id === selected;
    const alone = chosen || sparse;
    if (main.area < (alone ? 18 : 1400)) continue;
    const size = Math.min(chosen ? 24 : 21, Math.round((alone ? 15 : 13) + Math.sqrt(main.area) / 40));
    const at = interior(region, occupied, size);
    if (!at) continue;
    const { x } = at;
    pen.font = `small-caps 600 ${size}px Baskerville, "Iowan Old Style", Georgia, serif`;
    pen.letterSpacing = `${Math.min(size * 0.12, at.width / (polity.name.length * 11))}px`;
    const rise = size + 1;
    const depth = main.bottom - main.top;
    const { rows, span } = lettering(
      pen,
      polity.name,
      at.width * 0.95,
      depth > rise * 3 + 10 && at.width > 54,
    );
    const lead = span > at.width * 1.13;
    const w = lead ? span : Math.min(span, at.width * 0.94);
    const h = rise * rows.length;
    if (!alone && (lead || h * w > main.area * 0.7 || depth < h + 8)) continue;
    if (x < w / 2 + 12 || x > width - w / 2 - 12) continue;
    // On sparse early maps a name can be wider than the whole country.
    // Lead the eye to the small outline instead of covering it with type.
    const positions = lead ? [main.top - 14 - h / 2, main.bottom + 14 + h / 2] : [at.y];
    const y = positions.find(
      (row) =>
        row >= h / 2 + 12 &&
        row <= height - h / 2 - 12 &&
        !occupied.some(
          (b) => x + w / 2 > b.left && x - w / 2 < b.right && row + h / 2 > b.top && row - h / 2 < b.bottom,
        ) &&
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
      pen.strokeStyle = '#041222b8';
    }
    boxes.push({ x, y, w, h, polity });
    pen.lineWidth = size * 0.14;
    pen.fillStyle = chosen ? '#ffdf93' : '#fff9ec';
    for (const [i, row] of rows.entries()) {
      const baseline = y + rise * (i - (rows.length - 1) / 2);
      pen.strokeText(row, x, baseline, w);
      pen.fillText(row, x, baseline, w);
    }
  }
  pen.shadowBlur = 0;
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

// One faint casing follows the recorded outlines. Give continuous weight only
// to lines with a neighbour on this date. Neither pass uses the clipped fills.
function boundaries(
  pen: CanvasRenderingContext2D,
  visible: Region[],
  frontiers: Path[],
  radius: number,
  sparse: boolean,
  selected?: string,
) {
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  const stroke = (ink: string, size: number) => {
    pen.strokeStyle = ink;
    pen.lineWidth = size;
    pen.stroke();
  };
  const scale = Math.min(1, Math.max(0, Math.log2(radius) / 3));
  // The source simplifies outlines at 3 km. As those kilometres grow to
  // many pixels, break even the shared lines to avoid implying local precision.
  const gap = Math.min(7, Math.max(0, Math.log2(radius / localRadius) * 2));
  const broken = [5 + 2 * scale, 3 + scale];
  pen.beginPath();
  for (const { edges } of visible) for (const path of edges) trace(pen, path);
  pen.setLineDash(broken);
  stroke(sparse ? '#241a14ab' : '#0b1b2a7a', sparse ? 3 : 1.6 + scale);
  stroke(sparse ? '#ffebc0' : '#fff3dab5', sparse ? 1.35 : 0.68 + 0.34 * scale);
  // Clear the hairline below a stronger dashed stroke. The two paths can
  // start at different corners, so their spaces would otherwise interfere.
  const clearBelow = () => {
    pen.setLineDash([]);
    pen.globalCompositeOperation = 'destination-out';
    stroke('#000', 4.5);
    pen.globalCompositeOperation = 'source-over';
  };
  if (frontiers.length) {
    pen.beginPath();
    for (const path of frontiers) trace(pen, path);
    if (gap) clearBelow();
    pen.setLineDash(gap ? [14, gap] : []);
    stroke('#051322bf', 2.6 + 1.6 * scale);
    stroke('#fff2d9', 1.05 + 0.7 * scale);
  }
  const chosen = visible.find(({ polity }) => polity.id === selected);
  if (chosen) {
    pen.beginPath();
    for (const path of chosen.edges) trace(pen, path);
    clearBelow();
    stroke('#41200750', 6 + 3 * scale);
    if (sparse || gap) pen.setLineDash([11, Math.max(gap, sparse ? 5 : 0)]);
    stroke('#351c0bdc', 3.4 + 1.6 * scale);
    stroke('#ffcf72', 1.9 + scale);
    stroke('#fff2bd', 0.7 + scale * 0.4);
  }
  pen.setLineDash([]);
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
  let frontiers: Path[] = [];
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
        occupied: readonly Bounds[] | undefined;
      }
    | undefined;
  function draw(
    shown: Shown,
    territories: readonly Territory[],
    width: number,
    height: number,
    selected?: string,
    occupied?: readonly Bounds[],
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
        frontiers = [];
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
      if (
        last.occupied === occupied &&
        last.selected === selected &&
        last.across === across &&
        last.down === down
      )
        return;
    } else {
      ({ visible, frontiers } = regions(shown, territories, width, height));
    }
    last = { surface, territories, width, height, across, down, selected, occupied };
    pen.setTransform(across / width, 0, 0, down / height, 0, 0);
    pen.clearRect(0, 0, width, height);
    // The earliest records can contain only a few isolated extents. Judge
    // sparsity across the whole date so turning the globe cannot change it.
    const sparse = territories.length <= 6;
    boundaries(pen, visible, frontiers, surface.radius, sparse, selected);
    labels = names(pen, visible, width, height, occupied ?? [], sparse, selected);
  }
  function hit(x: number, y: number) {
    return (
      labels.find((b) => Math.abs(x - b.x) <= b.w / 2 + 2 && Math.abs(y - b.y) <= b.h / 2 + 2)?.polity ??
      visible.findLast((region) => covers(region, x, y))?.polity
    );
  }
  return { draw, hit };
}
