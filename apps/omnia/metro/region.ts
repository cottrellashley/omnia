import type { Pair } from '../../../contract/places.ts';
import type { Stop } from '../atlas/records.ts';
import anchors from './regions.json' with { type: 'json' };

export type Region = {
  source: string;
  ground: Pair;
  years: [number, number][];
  motor: number;
  palette: string;
};
export const regions = anchors as unknown as Record<string, Region>;
/** GHS-BUILT-S estimates at each date. Use identical weights in the street and regional passes. */
export function epochWeights(year: number): [number, number, number, number] {
  const t = (a: number, b: number) => Math.max(0, Math.min(1, (year - a) / (b - a)));
  const first = t(1975, 1990),
    second = t(1990, 2000),
    last = t(2000, 2020);
  return [1 - first, first - second, second - last, last];
}
export const fieldRadius = 40000;
export const circumference = 40075016.68557849;
export function local(point: Pair, origin: Pair): Pair {
  const radians = Math.PI / 180;
  return [
    (((point[0] - origin[0] + 540) % 360) - 180) * 111195.08 * Math.cos(origin[1] * radians),
    (origin[1] - point[1]) * 111195.08,
  ];
}
export function regionAt(id: string, year: number) {
  const row = regions[id];
  if (!row) return;
  const dates = row.years;
  const [first, initial] = dates[0] as [number, number];
  let radius = year < first ? 0 : initial;
  for (let i = 1; i < dates.length && year >= first; i++) {
    const [a, r] = dates[i - 1] as [number, number];
    const [b, end] = dates[i] as [number, number];
    const u = Math.min(1, (year - a) / (b - a));
    radius = r + (end - r) * u;
    if (year <= b) break;
  }
  // The city's Anglo-Saxon focus shifted west of the old walls.
  const shift = id === 'london' ? Math.max(0, Math.min(1, (year - 410) / 180, (900 - year) / 80)) : 0;
  if (id === 'london') {
    radius *= 1 - shift * 0.42;
    radius *= 1 - 0.94 * Math.max(0, Math.min(1, (year - 400) / 55, (660 - year) / 110));
    radius *= 1 - 0.68 * Math.max(0, Math.min(1, year - 60, (80 - year) / 19));
  }
  return {
    radius,
    centre: [
      row.ground[0] - shift * 0.029 + (id === 'london' ? 0.0025 * Math.max(0, (150 - year) / 103) : 0),
      row.ground[1] - shift * 0.002 - (id === 'london' ? 0.003 * Math.max(0, (150 - year) / 103) : 0),
    ] as Pair,
    first,
    motor: row.motor,
  };
}
export function area(row: Stop) {
  const region = regions[row.id];
  if (row.kind !== 'district' || !region) return;
  const start = region.years[0]?.[0] ?? Number(row.start);
  const width = Math.round(Math.max(4700, Math.min(13500, (region.years.at(-1)?.[1] ?? 0) * 1.42)));
  const period = `${start <= 0 ? `${1 - start} BC` : String(start)}–${row.end}`;
  return { start, width, period, ground: region.ground };
}
export type Layer = 'base' | 'transportation' | 'buildings';
export interface Request {
  key: string;
  z: number;
  x: number;
  y: number;
  layer: Layer;
  era?: string;
}
export function tileOrigin(row: Request, centre: Pair) {
  const n = 2 ** row.z;
  const cy = Math.asinh(Math.tan((centre[1] * Math.PI) / 180));
  const east = (n * (centre[0] + 180)) / 360;
  const south = (n * (1 - cy / Math.PI)) / 2;
  const size = circumference / n / Math.cosh(cy);
  const scale = size / (circumference / n / Math.cosh(Math.PI * (1 - (2 * (row.y + 0.5)) / n)));
  return { x: (row.x - east) * size, y: (row.y - south) * size, scale, size };
}
export function plan(centre: Pair, span: number, aspect: number): Request[] {
  const cos = Math.cos((centre[1] * Math.PI) / 180);
  const t = Math.max(9, Math.min(14, Math.round(Math.log2((1.95 * circumference * cos) / span))));
  const tasks: (Request & { score: number })[] = [];
  for (const [layer, z] of [
    ['base', Math.min(13, t)],
    ['transportation', t],
    ['buildings', t],
  ] as const) {
    const n = 2 ** z;
    const w = (n * span) / circumference / cos;
    const east = (n * (centre[0] + 180)) / 360;
    const south = (n * (1 - Math.asinh(Math.tan((centre[1] * Math.PI) / 180)) / Math.PI)) / 2;
    const dx = Math.min(3.2, w * Math.max(1, aspect) * 0.54);
    const dy = Math.min(3.2, w * Math.max(1, 1 / aspect) * (span < 3000 ? 0.83 : 0.59));
    for (let x = Math.floor(east - dx); x <= east + dx; x++)
      for (let y = Math.floor(south - dy); y <= south + dy; y++) {
        const score =
          Math.hypot(x + 0.5 - east, y + 0.5 - south) +
          (layer === 'base' ? 0 : layer === 'transportation' ? 0.18 : 0.27);
        tasks.push({ z, x, y, layer, key: [layer, z, x, y].join('/'), score });
      }
  }
  return tasks.sort((a, b) => a.score - b.score);
}

export function sourcesFor(rows: Request[], id: string, year: number) {
  if (id !== 'london') return rows;
  const historic = year >= 1450 && year < 1990;
  const ancient = year >= 47 && year < 465;
  return rows.flatMap((r): Request[] => {
    if (r.layer === 'base') return [r];
    if (r.layer === 'transportation') return year < 1200 ? [] : [r];
    const survey = (era: string) => ({ ...r, key: `${era}/${r.key}`, era });
    if (ancient) return [survey('roman')];
    if (historic && r.z >= 11) return year >= 1896 ? [survey('london-1895'), r] : [survey('london-1895')];
    return [r];
  });
}

/** Keep a loaded page through a resolution change. Never borrow from a different epoch,
 * a neighbouring area, or another class of geographic feature. */
export function holdLevel(previous: Request[], next: Request[], ready: (id: string) => boolean) {
  const group = (r: Request) => [r.layer, r.era ?? ''].join('/');
  const overlaps = (a: Request, b: Request) => {
    const scale = 2 ** (a.z - b.z);
    return (
      a.x < (b.x + 1) * scale && a.y < (b.y + 1) * scale && a.x + 1 > b.x * scale && a.y + 1 > b.y * scale
    );
  };
  const hidden = new Set<string>();
  const draw: Request[] = [];
  for (const old of previous) {
    if (!ready(old.key)) continue;
    const replaced = next.filter((r) => r.z !== old.z && group(r) === group(old) && overlaps(r, old));
    if (replaced.some((r) => !ready(r.key))) {
      draw.push(old);
      for (const r of replaced) hidden.add(r.key);
    }
  }
  return draw.concat(next.filter((r) => ready(r.key) && !hidden.has(r.key)));
}
