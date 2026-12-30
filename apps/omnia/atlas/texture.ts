import type { Pair } from '../../../contract/places.ts';
import { projectOnGlobe } from '../../../engine/act/geography.ts';
import type { Shown } from '../../../engine/act/notices.ts';

type Field = 'ash' | 'storm' | 'plume' | 'ice' | 'inlet' | 'flood' | 'lake' | 'scar' | 'lava' | 'soil';
const atlas = new Map<Field, HTMLCanvasElement>();
const table = new Float32Array(256 * 256);
let seed = 5313;
for (let i = 0; i < table.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  table[i] = seed / 4294967296;
}
const s = (t: number) => t * t * (3 - 2 * t);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const tile = (x: number, y: number) => table[(x & 255) + 256 * (y & 255)] as number;
function noise(x: number, y: number) {
  const u = Math.floor(x),
    v = Math.floor(y);
  const dx = s(x - u),
    dy = s(y - v);
  return (
    ((1 - dx) * tile(u, v) + dx * tile(u + 1, v)) * (1 - dy) +
    ((1 - dx) * tile(u, v + 1) + dx * tile(u + 1, v + 1)) * dy
  );
}
function grain(x: number, y: number) {
  return (
    noise(x, y) * 0.5 +
    noise(x * 2.16 + 27, y * 2.16) * 0.26 +
    noise(x * 4.45, y * 4.45 + 60) * 0.14 +
    noise(x * 9, y * 9) * 0.1
  );
}
/** Make each reusable field once. Locations, bearings and dated dimensions come from the observations. */
function make(field: Field) {
  const canvas = document.createElement('canvas');
  const n = 336;
  canvas.width = n;
  canvas.height = n;
  const p = canvas.getContext('2d');
  if (!p) return canvas;
  const pixels = p.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const x = (((i % n) + 0.5) / n) * 2.5 - 1.25;
    const y = ((Math.floor(i / n) + 0.5) / n) * 2.5 - 1.25;
    const u = x + 0.06 * Math.sin(y * 5) + 0.035 * Math.sin(y * 9 - 1);
    const r = Math.sqrt(x * x + y * y);
    const m = grain(x * 6 + 3, y * 6 + 1) - 0.5;
    const f = grain(x * 31, y * 31 + 8) - 0.5;
    const detail = noise(140 * x, 140 * y) - 0.5;
    let red = 0,
      green = 0,
      blue = 0,
      alpha = 0;
    if (field === 'storm') {
      const a = Math.atan2(y, x) + 3.9 * r + 1.2 * m + 0.23 * f;
      const bent = grain(19 + Math.cos(a) * 3.2, 16 + Math.sin(a) * 3.2 + r * 1.4);
      const bands = Math.abs(Math.sin(2 * a + 0.45 * Math.cos(a) + 0.2 * Math.sin(5 * a)));
      const density = clamp(
        1.22 - 1.25 * r + 1.45 * (bent - 0.52) + 0.37 * (bands - 0.5) + 0.65 * f + 0.17 * detail,
      );
      const eye = s(clamp((r - 0.052 + m * 0.012) * 32));
      const rim = clamp(1 - Math.abs(r - 0.105) * 9);
      alpha = (0.12 + 0.86 * density) * s(clamp((1.15 - r + 0.4 * m) * 3.4)) * (0.28 + 0.72 * eye);
      const light = 158 + 83 * density + 38 * f + 29 * detail + 13 * rim;
      red = light - 8;
      green = light + 2;
      blue = light + 11;
      if (eye < 0.5) {
        red = 21;
        green = 58;
        blue = 71;
      }
    } else if (field === 'ice' || field === 'inlet') {
      const edge = Math.abs(u) + 0.1 * Math.cos(y * 6 + 1) + 0.12 * m + 0.065 * f;
      const distance = Math.max(
        edge - 0.78,
        Math.abs(y + 0.06 * Math.sin(4 * x) + m * 0.08) - 0.97 + 0.15 * x * x,
      );
      alpha = clamp(0.5 - distance * 37) * 0.91;
      const stripes = grain(u * 12 + 22 + 0.37 * m, y * 3.8);
      if (field === 'ice') {
        const ridge = noise(u * 39 + 6 + 0.38 * f, y * 7);
        const seam = Math.abs(Math.sin(y * 63 + x * 3 + 5 * m + 2 * f));
        const crevasse = clamp((seam - 0.83) * 6) * clamp((f + 0.24) * 2) * 0.6;
        const value =
          179 +
          47 * stripes +
          14 * f +
          19 * detail -
          77 * crevasse -
          108 * clamp((edge - 0.53) * 3) * (0.24 + ridge) -
          16 * ridge;
        red = value - 13;
        green = value + 18;
        blue = value + 29;
      } else {
        const v = 10 * m + 24 * f + 12 * detail + 22 * edge;
        red = 23 + v;
        green = 86 + v;
        blue = 122 + v;
        alpha *= 0.81;
      }
    } else if (field === 'plume') {
      alpha = s(clamp((1.05 - r + 0.65 * m + 0.45 * f) * 1.1)) * 0.83;
      red = 190 + 47 * m;
      green = 177 + 42 * m;
      blue = 163 + 45 * m;
    } else {
      const streaks = grain(u * 8 + 1.1 * m, y * 5 + 14) - 0.5;
      const river = Math.hypot(u * 1.2, y) + 0.47 * m + 0.25 * streaks + 0.2 * f;
      const margin = field === 'flood' ? river : r + 0.78 * m + 0.3 * f + 0.06 * detail;
      const coast = clamp(1 - Math.abs(margin - 0.89) * 13);
      alpha = clamp((0.94 - margin) * 24) * (0.74 + 0.14 * m + 0.12 * detail);
      const light = 15 * detail + 22 * f + 23 * streaks + 14 * m;
      if (field === 'flood' || field === 'lake') {
        red = 17 + light + 24 * coast;
        green = 89 + light + 65 * coast;
        blue = 123 + light + 50 * coast;
        alpha *= 0.96 - 0.19 * clamp(streaks * 4);
      } else {
        const heat = field !== 'lava' ? 0 : clamp(2.2 * m + 2.7 * f + 0.6 * coast);
        const soil = field === 'soil' ? 65 : field === 'ash' ? 42 : 0;
        red = 78 + light + soil + heat * 165;
        green = 55 + light + soil * 0.75 + heat * 63;
        blue = 47 + light + soil * 0.3;
      }
    }
    const index = i * 4;
    pixels.data[index] = red;
    pixels.data[index + 1] = green;
    pixels.data[index + 2] = blue;
    pixels.data[index + 3] = 255 * clamp(alpha) * clamp((1.25 - Math.max(Math.abs(x), Math.abs(y))) * 15);
  }
  p.putImageData(pixels, 0, 0);
  return canvas;
}
/** A local tangent stamp only. Vanish edge-on. Long paths and mapped outlines use spherical clipping. */
export function stamp(
  p: CanvasRenderingContext2D,
  shown: Shown,
  width: number,
  height: number,
  here: (at: readonly [number, number]) => Pair,
  field: Field,
  alpha: number,
  angle = 0,
  hand = 1,
) {
  const position = (x: number, y: number) =>
    projectOnGlobe(shown, 'block:cosmos/earth', here([x, y]), width, height);
  const o = position(0, 0),
    a = position(0.1, 0),
    b = position(0, -0.1);
  if (!a || !b || !o || !alpha) return false;
  const xx = (a.x - o.x) * 10,
    xy = (a.y - o.y) * 10,
    yx = (b.x - o.x) * 10,
    yy = (b.y - o.y) * 10;
  const wide = 1.24 * Math.hypot(xx, yx),
    high = 1.24 * Math.hypot(xy, yy);
  if (o.x + wide < 0 || o.y + high < 0 || o.x - wide > width || o.y - high > height) return false;
  const texture = atlas.get(field) ?? make(field);
  atlas.set(field, texture);
  p.save();
  p.globalAlpha = clamp(alpha);
  p.transform(xx, xy, yx, yy, o.x, o.y);
  p.rotate(angle);
  p.scale(hand, 1);
  p.drawImage(texture, -1.25, -1.25, 2.5, 2.5);
  p.restore();
  return true;
}
