import type { Pair } from '../../../contract/places.ts';
import type { Theme } from '../../../contract/theme.ts';
import { projectArea, projectLine } from '../../../engine/act/geography.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import type { Episode, Knot } from './records.ts';
import { stamp } from './texture.ts';

const tau = Math.PI * 2;
const radians = tau / 360;
const radius = 6_371_000;
const wave = (t: number) =>
  0.05 * Math.sin(7 * t + 1.13) +
  0.026 * Math.sin(19 * t + 2) +
  0.02 * Math.sin(31 * t) +
  0.012 * Math.sin(61 * t);
export const earth = 'block:cosmos/earth';
export function offset([lon, lat]: Pair, east: number, north: number): Pair {
  const angle = Math.atan2(east, north),
    arc = Math.hypot(east, north) / radius;
  const phi = lat * radians;
  const y = Math.sin(phi) * Math.cos(arc) + Math.cos(phi) * Math.sin(arc) * Math.cos(angle);
  const x = Math.atan2(Math.sin(angle) * Math.sin(arc) * Math.cos(phi), Math.cos(arc) - Math.sin(phi) * y);
  return [((lon + x / radians + 540) % 360) - 180, Math.asin(Math.max(-1, Math.min(1, y))) / radians];
}
type P = readonly [number, number];
function local(k: Knot) {
  const a = k.bearing * radians,
    c = Math.cos(a),
    s = Math.sin(a);
  return ([x, y]: P) =>
    offset(k.centre, (x * k.breadth * c + y * k.length * s) / 2, (y * k.length * c - x * k.breadth * s) / 2);
}
function trace(n: number, f: (t: number) => P) {
  return Array.from({ length: n + 1 }, (_, i) => f(i / n));
}
function contour(scale: number, style: 'ice' | 'water' | 'cloud' | 'ground', phase = 0) {
  const bend = (t: number) => (style === 'ice' ? Math.sign(t) * Math.sqrt(Math.abs(t)) : t);
  return trace(108, (q) => {
    const t = q * tau;
    const r = scale * (1 + wave(t + phase) * (style === 'ice' ? 0.52 : style === 'cloud' ? 0.9 : 1.7));
    const y = r * bend(Math.sin(t));
    return [r * bend(Math.cos(t)) + (style === 'water' ? Math.sin(y * 4) * 0.22 : 0), y];
  }).slice(0, -1);
}
export interface Mark {
  row: Episode;
  current: Knot;
  knots: readonly Knot[];
  weight: number;
}
export function draw(
  p: CanvasRenderingContext2D,
  shown: Shown,
  width: number,
  height: number,
  theme: Theme,
  { row, current: k, knots, weight }: Mark,
) {
  if (weight <= 0 || shown.surface?.thing !== earth) return;
  let painted = false;
  const here = local(k);
  const unit = Math.min(width, height) / shown.view.width;
  const line = (points: readonly Pair[], ink: string, size: number, alpha: number) => {
    if (points.length < 2 || alpha <= 0) return;
    const paths = projectLine(shown, earth, points, width, height);
    if (paths.length) painted = true;
    p.beginPath();
    for (const path of paths)
      for (const [i, v] of path.entries())
        if (i === 0) p.moveTo(v.x, v.y);
        else p.lineTo(v.x, v.y);
    p.strokeStyle = ink;
    p.lineWidth = size;
    p.globalAlpha = weight * Math.min(1, alpha);
    p.stroke();
  };
  const fill = (points: readonly Pair[], ink: string, alpha: number) => {
    if (alpha <= 0) return;
    p.beginPath();
    for (const path of projectArea(shown, earth, points, width, height)) {
      painted = true;
      for (const [i, v] of path.entries())
        if (i === 0) p.moveTo(v.x, v.y);
        else p.lineTo(v.x, v.y);
      p.closePath();
    }
    p.fillStyle = ink;
    p.globalAlpha = weight * Math.min(1, alpha);
    p.fill('evenodd');
  };
  const ribbon = (points: P[], ink: string, size: number, alpha: number) =>
    line(points.map(here), ink, size, alpha);
  const wash = (points: P[], ink: string, alpha: number) => fill(points.map(here), ink, alpha);
  const frost = theme === 'nocturne' ? '#9fdaf6' : '#e4f6f8';
  const coast = theme === 'sunbeam' ? '#55ead0' : '#66d7e2';
  const water = theme === 'diorama' ? '#328d97' : '#196692';
  const intensity = k.strength;
  const start = knots[0] as Knot;
  const last = knots[knots.length - 1] as Knot;
  const progress = (k.at - start.at) / (last.at - start.at);
  const size = Math.max(0.65, Math.min(3.6, (unit * k.breadth) / 110));
  p.lineJoin = 'round';
  p.lineCap = 'round';
  if (row.kind === 'cyclone-track') {
    const spine = [...knots.filter((n) => n.at < k.at).map((n) => n.centre), k.centre];
    line(spine, '#284453', 3, 0.68);
    line(spine, '#f9d290', 1.35, 0.95);
    const rotation = (k.at - start.at) * 1.12;
    const hand = k.centre[1] < 0 ? -1 : 1;
    return (
      stamp(
        p,
        shown,
        width,
        height,
        here,
        'storm',
        weight * (0.64 + 0.36 * intensity),
        -hand * rotation,
        hand,
      ) || painted
    );
  }
  if (intensity <= 0) return;
  const ice = row.kind === 'ice-calving' || row.kind === 'glacier-front';
  const smoke = row.kind === 'aerosol-plume';
  const hot = row.kind === 'burn-scar' || row.kind === 'lava-field';
  const fracture = row.kind === 'ground-displacement' || row.kind === 'plate-motion';
  const crater = row.kind === 'impact-crater' || row.kind === 'volcanic-collapse';
  const waterway =
    row.kind === 'river-channel' ||
    row.kind === 'shoreline-change' ||
    row.kind === 'lake-level' ||
    row.kind === 'flood-extent';
  const ink = ice ? frost : smoke ? '#c8b7a6' : hot ? '#753a29' : waterway ? water : '#c6945c';
  const edge = ice ? '#97dbf0' : hot ? '#ffb057' : waterway ? coast : '#ffd48f';
  if (row.outline) {
    fill(row.outline, ink, 0.65 * intensity);
    const first = row.outline[0];
    if (first) line([...row.outline, first], edge, size, 0.9 * intensity);
    return painted;
  }
  if (row.path) {
    const end = (fracture ? 1 : progress) * (row.path.length - 1),
      i = Math.floor(end);
    const a = row.path[i],
      b = row.path[i + 1];
    const trail = row.path.slice(0, i + 1);
    if (a && b) trail.push([a[0] + (b[0] - a[0]) * (end - i), a[1] + (b[1] - a[1]) * (end - i)]);
    const wide = Math.max(1.4, Math.min(50, k.breadth * unit));
    if (fracture) {
      line(trail, '#d79070', Math.min(40, wide * 3 + 10), 0.16 * intensity);
      line(trail, '#78494a', Math.min(20, wide * 1.6 + 5), 0.33 * intensity);
      line(trail, '#391f30', 1.4, 0.95 * intensity);
      return painted;
    }
    line(trail, ink, wide, 0.65 * intensity);
    line(trail, edge, Math.min(3, wide * 0.45), 0.9 * intensity);
    return painted;
  }
  if (row.kind === 'tsunami' || crater) {
    if (crater) wash(contour(0.87, 'ground'), '#402d27', 0.45 * intensity);
    for (let band = 0; band < 5; band++) {
      const loop = contour(1 - band * 0.09, 'cloud');
      const first = loop[0];
      if (first)
        ribbon(
          [...loop, first],
          crater ? edge : frost,
          size * (band === 0 ? 1.7 : 0.8),
          intensity * (0.85 - 0.14 * band),
        );
    }
    return painted;
  }
  if (fracture) {
    const seam = trace(80, (t) => [wave(t * 4), t * 2 - 1]);
    ribbon(seam, '#291e24', size * 3, intensity * 0.7);
    ribbon(seam, edge, size, intensity);
    for (const sign of [-1, 1])
      for (let j = 0; j < 5; j++) {
        const y = j * 0.38 - 0.8,
          tip = sign * (0.3 + 0.56 * (row.motion === 'converging' ? 1 - progress : progress));
        const head = row.motion === 'converging' ? -sign : sign;
        ribbon(
          [
            [sign * (row.motion === 'converging' ? 0.98 : 0.16), y],
            [tip, y],
            [tip - head * 0.15, y + 0.04],
            [tip, y],
            [tip - head * 0.15, y - 0.04],
          ],
          frost,
          1.5,
          0.85 * intensity,
        );
      }
    return painted;
  }
  if (ice) {
    if (row.kind === 'glacier-front' && k.length < start.length)
      painted = stamp(p, shown, width, height, local(start), 'inlet', weight * intensity);
    painted = stamp(p, shown, width, height, here, 'ice', weight * intensity) || painted;
    if (row.kind === 'ice-calving') {
      for (let i = 0; i < 23; i++) {
        const x = 0.94 * Math.sin(i * 8.73),
          y = -0.88 - (0.15 + progress * 0.5) * Math.abs(Math.cos(i * 1.73));
        wash(
          contour(0.018 + (0.058 * (1 + Math.sin(i * 1.27))) / 2, 'ice', i)
            .filter((_, j) => j % 14 === 0)
            .map(([a, b]) => [x + a, y + b]),
          frost,
          intensity * 0.82,
        );
      }
    }
    return painted;
  }
  if (row.kind === 'river-channel') {
    for (const phase of [0, progress]) {
      const stream = trace(82, (t) => [
        0.54 * Math.sin(t * 11 + phase * 0.8) + 0.18 * Math.sin(t * 23 + phase * 1.4),
        2 * t - 1,
      ]);
      const span = Math.max(2, Math.min(56, unit * k.breadth * 0.16));
      ribbon(stream, phase === 0 ? '#cfbb91' : coast, span + 2, intensity * (phase === 0 ? 0.4 : 0.8));
      ribbon(stream, water, span, intensity * (phase === 0 ? 0.36 : 0.94));
    }
    return painted;
  }
  const field =
    row.cover === 'sediment'
      ? 'soil'
      : row.kind === 'ash-deposit'
        ? 'ash'
        : smoke
          ? 'plume'
          : row.kind === 'flood-extent'
            ? 'flood'
            : waterway
              ? 'lake'
              : hot
                ? row.kind === 'lava-field'
                  ? 'lava'
                  : 'scar'
                : 'soil';
  return stamp(p, shown, width, height, here, field, weight * intensity);
}
