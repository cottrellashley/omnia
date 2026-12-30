import catalogue from './landmarks.json' with { type: 'json' };
import { circumference } from './region.ts';
import type { Feature } from './source.ts';

type LandmarkModel = (typeof catalogue)[number];
interface Site {
  model: LandmarkModel;
  x: number;
  y: number;
  units: number;
}

// The index is built once per worker. Only correct footprints which fit inside
// a tile at every supported zoom. Cross-tile landmarks require a shared source id.
const index = new Map<number, Site[]>();
const key = (n: number, x: number, y: number) => (n * n - 1) / 3 + n * y + x;
for (const model of catalogue) {
  const [lon, lat] = model.ground as [number, number];
  const phi = (lat * Math.PI) / 180;
  for (let z = 11; z <= 14; z++) {
    const n = 2 ** z;
    const u = (n * (180 + lon)) / 360,
      v = (n * (1 - Math.asinh(Math.tan(phi)) / Math.PI)) / 2;
    const x = Math.floor(u),
      y = Math.floor(v),
      id = key(n, x, y);
    // Do not split a replacement across tiles that may not be loaded yet.
    const units = (4096 * n) / (circumference * Math.cos(phi));
    if (Math.min(u - x, 1 - u + x, v - y, 1 - v + y) * 4096 < Math.max(...model.outside) * 0.52 * units)
      continue;
    const rows = index.get(id) ?? [];
    rows.push({
      model,
      x: (u - x) * 4096,
      y: (v - y) * 4096,
      units,
    });
    index.set(id, rows);
  }
}

// Low zoom vector tiles omit identifiers. Require a single solid outline,
// enclosing the specified anchor, with the expected size in metres. Keep any
// richer future observation (e.g. an actual courtyard) untouched.
function matches(f: Feature, site: Site) {
  const r = f.rings[0];
  if (f.kind !== 'building' || f.rings.length !== 1 || !r) return false;
  const { x, y, model, units } = site;
  const [length, width] = model.outside as [number, number];
  if (Math.abs((r[0] as number) - x) > length * units || Math.abs((r[1] as number) - y) > length * units)
    return false;
  let inside = false,
    area = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const a = (r[i] as number) - x,
      b = (r[i + 1] as number) - y;
    const c = (r[j] as number) - x,
      d = (r[j + 1] as number) - y;
    if (b > 0 !== d > 0 && a - (b * (c - a)) / (d - b) > 0) inside = !inside;
    area += a * d - b * c;
  }
  const ratio = Math.abs(area) / (2 * units * units * length * width);
  return inside && ratio > 0.49 && ratio < 0.88;
}

function arena(site: Site, z: number, source: Feature) {
  const { model, units, x, y } = site;
  const [w, h] = model.outside as [number, number],
    [a, b] = model.opening as [number, number];
  const angle = (model.degreesClockwiseFromEast * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const result: Feature[] = [];
  const xy = (radius: number, t: number) => {
    const u = (a + radius * (w - a)) * units * 0.5 * Math.cos(t);
    const v = (b + radius * (h - b)) * units * 0.5 * Math.sin(t);
    return [x + c * u - s * v, y + s * u + c * v];
  };
  function course(r: number, end: number, top: number, from: number, to: number, style: number) {
    // Each detailed arcade bay is one span of masonry. A vertex through
    // its centre would restart the wall UVs halfway through every arch.
    const mid = (from + to) / 2;
    const rings = [
      [
        ...xy(r, from),
        ...(z < 14 ? xy(r, mid) : []),
        ...xy(r, to),
        ...xy(end, to),
        ...(z < 14 ? xy(end, mid) : []),
        ...xy(end, from),
      ],
    ];
    result.push({ ...source, size: model.height * top, style, rings });
  }
  const [start, finish] = model.outerArcDegrees as [number, number];
  const sectors = z >= 14 ? model.bays : Math.ceil(model.bays / 4);
  for (let i = 0; i < sectors; i++) {
    const t = (i * 2 * Math.PI) / sectors,
      d = (2 * Math.PI) / sectors;
    const degrees = (360 * (i + 0.5)) / sectors;
    const exterior = degrees >= start && degrees < finish;
    if (exterior) {
      course(1, 0.76, 1, t, t + d, 11);
      if (z >= 14) course(1.02, 0.99, 1, t, t + d * 0.21, 11);
    }
    if (z < 14) course(0.76, 0, 0.56, t, t + d, 12);
    else {
      const gap = i % 4 === 0 ? 0.014 : 0.001;
      course(0.76, 0.57, 0.66, t + gap, t + d, exterior ? 12 : 11);
      course(0.57, 0.38, 0.46, t + gap, t + d, 12);
      course(0.38, 0.19, 0.3, t + gap, t + d, 12);
      course(0.19, 0, 0.13, t + gap, t + d, 12);
    }
  }
  return result;
}

export function landmarks(features: Feature[], z: number, x: number, y: number) {
  const rows = index.get(key(2 ** z, x, y));
  if (!rows) return features;
  let result = features;
  for (const row of rows) {
    if (row.model.shape !== 'arena') continue;
    const at = result.findIndex((f) => matches(f, row));
    if (at < 0) continue;
    result = result.toSpliced(at, 1, ...arena(row, z, result[at] as Feature));
  }
  return result;
}
