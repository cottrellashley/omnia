// Draw the atlas sheet once per edition. Every view uses the same projection,
// even the thumbnail on a lesson. Heights and coasts are mnemonic, not data.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

type Summit = [x: number, y: number, rx: number, ry: number, ink: string, tint: string];
const summits: Record<string, Summit> = {
  mathematics: [141, 106, 121, 91, '#39497e', '#8a9ecd'],
  logic: [309, 94, 85, 65, '#504282', '#a9a2d4'],
  philosophy: [226, 220, 155, 82, '#61437e', '#bc9ac7'],
  computing: [489, 92, 90, 75, '#305774', '#81b4c3'],
  arts: [681, 79, 113, 62, '#9e402d', '#ed9672'],
  economics: [877, 108, 104, 83, '#84441d', '#e5a65c'],
  language: [533, 205, 112, 71, '#873945', '#df948e'],
  society: [778, 209, 125, 78, '#8d4924', '#e1b075'],
  psychology: [400, 301, 115, 62, '#79485a', '#d39096'],
  history: [639, 308, 110, 68, '#94452b', '#d59a75'],
  chemistry: [159, 381, 125, 70, '#1c6465', '#69b6ae'],
  life: [490, 427, 185, 66, '#326234', '#8ab478'],
  earth: [832, 405, 139, 96, '#315f4e', '#87b5a0'],
  physics: [340, 526, 316, 67, '#24527c', '#7aafcf'],
};
const destination = process.argv[2];
if (!destination) throw new Error('Give a destination folder for the map');
const places = Object.fromEntries(
  Object.entries(summits).map(([id, [x, y, , , color]]) => [id, { x, y, color }]),
);

// Winding ridges and coves give each domain a distinctive silhouette. No
// random seeds or layout forces can move a landmark as the reader navigates.
const hills = Object.values(summits);
function spur(name: string, x: number, y: number, rx: number, ry: number) {
  const base = summits[name];
  if (base) hills.push([x, y, rx, ry, base[4], base[5]]);
}
spur('physics', 737, 549, 175, 45);
spur('physics', 914, 527, 59, 39);
spur('mathematics', 70, 218, 40, 63);
spur('chemistry', 64, 413, 41, 39);
spur('computing', 404, 175, 36, 53);
spur('society', 927, 250, 47, 58);
spur('earth', 776, 341, 52, 39);
spur('life', 298, 420, 48, 42);
spur('life', 608, 396, 53, 43);
const waves = new Float32Array(65536);
let seed = 8032;
for (let i = 0; i < waves.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) | 0;
  waves[i] = seed / 2147483648;
}
const sample = (x: number, y: number) => waves[(x & 255) + (y & 255) * 256] ?? 0;
function noise(x: number, y: number, scale: number) {
  const u = x / scale + 10,
    v = y / scale + 10,
    i = Math.floor(u),
    j = Math.floor(v);
  const a = u - i,
    b = v - j,
    s = a * a * (3 - 2 * a),
    t = b * b * (3 - 2 * b);
  return (
    ((1 - s) * sample(i, j) + s * sample(i + 1, j)) * (1 - t) +
    ((1 - s) * sample(i, j + 1) + s * sample(i + 1, j + 1)) * t
  );
}
const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const wave = (x: number, y: number) =>
  noise(x, y, 48) * 19 + noise(x, y, 16) * 7 + noise(x, y, 5) * 3 + noise(x, y, 1.7) * 1.05;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const beds = hills.map(([cx, cy, rx, ry, , color]) => ({
  cx,
  cy,
  rx: rx * 0.896,
  ry: ry * 0.855,
  tones: rgb(color),
}));
const sea = rgb('#eaf1ed'),
  shore = rgb('#fdf7db');
const width = 2000,
  height = 1220;
const page = new PNG({ width, height });
const heights = new Float32Array(width * height);
const tint = new Uint8Array(width * height);
for (let j = 0; j < height; j++) {
  const y = j / 2;
  const row = beds.filter((b) => Math.abs(y - b.cy) < b.ry * 1.25 + 46);
  for (let i = 0; i < width; i++) {
    const x = i / 2,
      index = j * width + i;
    const u = x + wave(x, y),
      v = y + wave(y + 13, x + 90) * 0.82;
    let h = -2,
      second = -2,
      shade = 0;
    for (const b of row) {
      const t = 1 - ((u - b.cx) / b.rx) ** 2 - ((v - b.cy) / b.ry) ** 2;
      if (t > h) {
        second = h;
        h = t;
        shade = beds.indexOf(b);
      } else if (t > second) second = t;
    }
    const rough =
      noise(u, v, 29) * 0.21 + noise(u, v, 12) * 0.108 + noise(u, v, 4.5) * 0.048 + noise(u, v, 1.5) * 0.014;
    heights[index] = Math.min(
      h + Math.max(0, 0.21 - 1.1 * (h - second)) + rough,
      Math.min(x, y, 1000 - x, 610 - y) / 26 - 0.59 + rough,
    );
    tint[index] = shade;
  }
}
for (let index = 0; index < heights.length; index++) {
  const h = heights[index] ?? -1;
  const land = h > 0;
  const diff = (heights[index + 1] ?? h) - (heights[index - 1] ?? h);
  const rise = (heights[index + width] ?? h) - (heights[index - width] ?? h);
  const slope = Math.min(0.12, Math.hypot(diff, rise)) + 0.001;
  const contour = (d: number, w: number) => clamp(1.25 - Math.abs(d) / slope / w);
  const coast = contour(h, 1.35);
  const amount = land ? clamp(0.07 + Math.floor(h * 10) * 0.09) : clamp(0.4 + h * 0.9);
  const engraving = land
    ? contour(h - Math.round(h * 10) * 0.1, 0.66) * 17
    : (contour(h + 0.14, 0.7) + contour(h + 0.28, 0.5)) * 21;
  const light = land ? Math.max(-33, Math.min(29, 335 * (diff + rise))) : 0;
  const pigment = light - engraving - 80 * coast;
  const base = land ? shore : sea;
  const tones = land ? beds[tint[index] ?? 0]?.tones : [144, 194, 202];
  for (let k = 0; k < 3; k++)
    page.data[4 * index + k] = Math.max(
      0,
      Math.min(255, Math.round((base[k] ?? 0) * (1 - amount) + (tones?.[k] ?? 0) * amount + pigment)),
    );
  page.data[4 * index + 3] = 255;
}
// Prefer the site's compact WebP format. A build with only the project's
// dependencies can carry the same sheet losslessly in the places script.
const pixels = PNG.sync.write(page, { colorType: 2 });
const result = spawnSync('cwebp', ['-quiet', '-q', '93', '-o', join(destination, 'relief.webp'), '--', '-'], {
  input: pixels,
});
const image = result.status === 0 ? 'relief.webp' : `data:image/png;base64,${pixels.toString('base64')}`;
writeFileSync(
  join(destination, 'places.js'),
  `window.omniaPlaces=${JSON.stringify(places)};window.omniaRelief=${JSON.stringify(image)};`,
);
