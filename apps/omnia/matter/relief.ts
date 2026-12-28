/** A small patch repeats on both axes. Each layer adds features at a physical scale in metres. */
const FORMS = ['split', 'round', 'angular', 'bond', 'seam', 'brushed', 'pores', 'glaze'] as const;
type Form = (typeof FORMS)[number];

export interface Layer {
  readonly form: Form;
  /** Width of the whole patch. */
  readonly metres: number;
  /** Strength of the relief and of the pigment, respectively. */
  readonly relief: number;
  readonly strength: number;
}

export interface MatterAsset {
  readonly name: string;
  readonly shadow: string;
  readonly body: string;
  readonly light: string;
  readonly layers: readonly Layer[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Read a small artist's palette and a descending sequence of patches. */
export function readMatter(value: unknown): MatterAsset {
  if (!isRecord(value) || typeof value.name !== 'string' || value.name.trim() === '') {
    throw new Error('Give the material a name.');
  }
  const colour = (key: string) => {
    const word = value[key];
    if (typeof word !== 'string' || !/^#[a-f0-9]{6}$/i.test(word)) {
      throw new Error(`Give "${value.name}" a ${key} colour like #ac805b.`);
    }
    return word;
  };
  if (!Array.isArray(value.layers) || !value.layers.length || value.layers.length > 8) {
    throw new Error(`Give "${value.name}" from one to eight layers, largest first.`);
  }
  let wider = Infinity;
  const layers = value.layers.map((layer: unknown, index): Layer => {
    const at = `Layer ${index + 1} of "${value.name}"`;
    if (!isRecord(layer) || !FORMS.some((form) => layer.form === form)) {
      throw new Error(`${at} needs one of these forms: ${FORMS.join(', ')}.`);
    }
    const { metres, relief, strength } = layer;
    if (typeof metres !== 'number' || !(metres > 0 && metres < wider)) {
      throw new Error(`${at} needs a positive width in metres, smaller than the layer above.`);
    }
    wider = metres;
    if (
      typeof relief !== 'number' ||
      !(relief >= 0 && relief <= 1) ||
      typeof strength !== 'number' ||
      !(strength > 0 && strength <= 1)
    ) {
      throw new Error(`${at} needs relief from zero to one and strength above zero up to one.`);
    }
    return { form: layer.form as Form, metres, relief, strength };
  });
  return { name: value.name, shadow: colour('shadow'), body: colour('body'), light: colour('light'), layers };
}

const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const smooth = (n: number) => n * n * (3 - 2 * n);

function random(seed: number): () => number {
  let x = seed | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    return (x >>> 0) / 4294967296;
  };
}

/** Offset the patch once for a given surface, in shares of its width. The window always grows about that point. */
export function centre(seed: number, index: number): [number, number] {
  const next = random(Math.imul(seed, 32719) ^ Math.imul(index + 1, 7907));
  return [next(), next()];
}

/** Each octave wraps, so every seam has the same neighbours for both lighting and pigment. */
function cloud(size: number, next: () => number): Float32Array {
  const values = new Float32Array(size * size);
  for (let count = 4, strength = 1; count < size; count *= 2, strength *= 0.62) {
    const corners = Float32Array.from({ length: count * count }, () => next() - 0.5);
    const sample = (x: number, y: number) => corners[(y % count) * count + (x % count)] as number;
    for (let y = 0; y < size; y++) {
      const row = (y * count) / size;
      const iy = Math.floor(row);
      const v = smooth(row - iy);
      for (let x = 0; x < size; x++) {
        const column = (x * count) / size;
        const ix = Math.floor(column);
        const u = smooth(column - ix);
        const a = sample(ix, iy) * (1 - u) + sample(ix + 1, iy) * u;
        const b = sample(ix, iy + 1) * (1 - u) + sample(ix + 1, iy + 1) * u;
        const i = y * size + x;
        values[i] = (values[i] as number) + strength * (a * (1 - v) + b * v);
      }
    }
  }
  return values;
}

function rgb(s: string): [number, number, number] {
  const colour = Number.parseInt(s.slice(1), 16);
  return [colour >> 16, (colour >> 8) & 255, colour & 255];
}

/** Deposit grains in a range of sizes. A large stone covers the smaller ones below its silhouette.
 * The top is a weathered ellipsoid cut by planes, with a separate inclination for each stone.
 * Scratch marks and inclusions use the same periodic addresses, so lighting crosses a tile edge.
 */
function detail(
  size: number,
  layer: Layer,
  next: () => number,
  noise: Float32Array,
  heights: Float32Array,
  pigments: Float32Array,
) {
  const { form, relief } = layer;
  const at = (x: number, y: number) => ((y + size) % size) * size + ((x + size) % size);
  if (form === 'glaze') {
    // Weathering at the outer face: hairline scratches catch the light on one edge.
    const density = clamp(0.1 / Math.sqrt(layer.metres));
    for (let k = 0; k < 4 + 45 * density; k++) {
      const a = next() * Math.PI;
      const vx = Math.cos(a),
        vy = Math.sin(a);
      const px = next() * size,
        py = next() * size;
      const extent = size * (0.015 + next() ** 3 * 0.37);
      const bend = next() * 0.09 - 0.045;
      const strength = (0.05 + next() * 0.17) * density;
      for (let t = 0; t < extent; t += 0.67) {
        const along = t / extent;
        const curve = bend * along * t;
        const x = Math.round(px + t * vx - curve * vy),
          y = Math.round(py + t * vy + curve * vx);
        const i = at(x, y),
          j = at(x - Math.round(vy), y + Math.round(vx));
        const glint = strength * Math.sin(Math.PI * along) * (0.5 + next() * 0.5);
        pigments[i] = (pigments[i] as number) + glint;
        pigments[j] = (pigments[j] as number) - glint * 0.45;
      }
    }
    // The dark inner edge of an inclusion sits opposite its caustic. Vary the plane of focus.
    for (let k = 0; k < 550 * density; k++) {
      const px = next() * size,
        py = next() * size;
      const radius = Math.max(0.55, size * (0.001 + next() ** 10 * 0.014));
      const focus = 0.15 + 0.85 * next() ** 2;
      const range = Math.ceil(radius * 1.45);
      for (let y = -range; y <= range; y++)
        for (let x = -range; x <= range; x++) {
          const i = at(Math.floor(px) + x, Math.floor(py) + y);
          const u = (x + 0.5 - (px % 1)) / radius,
            v = (y + 0.5 - (py % 1)) / radius;
          const d = Math.sqrt(u * u + v * v);
          if (d > 1.45) continue;
          const edge = Math.exp(-((d - 0.86) ** 2) * (8 + 40 * focus));
          const spark = Math.exp(-((u + 0.31) ** 2 + (v + 0.34) ** 2) * 14);
          const glint = focus * (0.62 * spark - 0.11 * edge + 0.36 * edge * (u + v));
          pigments[i] = (pigments[i] as number) + glint;
          heights[i] = (heights[i] as number) + relief * radius * edge * 0.24;
        }
    }
    return;
  }
  if (form !== 'round' && form !== 'angular') return;
  const angular = form === 'angular';
  for (let j = 0; j < 1800; j++) {
    const px = next() * size,
      py = next() * size;
    const a = next() * Math.PI,
      cs = Math.cos(a),
      sn = Math.sin(a);
    const radius = size * (0.004 + 0.044 * (j / 1800) ** 7) * (0.64 + 0.72 * next());
    const aspect = 0.46 + 0.53 * next();
    const rough = angular ? 0.16 : 0.095;
    const amount = radius * relief * (0.54 + 0.35 * next());
    const cut = angular ? 0.64 : 0.88;
    const tilt = (next() - 0.5) * 0.65;
    const tone = (next() - 0.5) * 0.68;
    const range = Math.ceil(radius * 1.15);
    for (let y = -range; y <= range; y++)
      for (let x = -range; x <= range; x++) {
        const dx = (x + 0.5 - (px % 1)) / radius,
          dy = (y + 0.5 - (py % 1)) / radius;
        const i = at(Math.floor(px) + x, Math.floor(py) + y);
        const grain = noise[i] as number;
        const u = cs * dx + sn * dy + grain * rough;
        const v = (cs * dy - sn * dx) / aspect;
        const d = 1 - u * u - v * v + grain * rough;
        if (d <= 0) continue;
        const face = Math.min(
          Math.sqrt(d),
          cut + tilt * u - 0.13 * v,
          cut + 0.18 - 0.5 * u + 0.32 * v,
          cut + 0.23 + 0.26 * u + 0.39 * v,
        );
        const z = amount * (face + 0.1 + rough * grain);
        if (z < (heights[i] as number)) continue;
        heights[i] = z;
        pigments[i] = tone + 0.22 * grain + (next() - 0.5) * 0.15;
      }
  }
}

/** Make one tile of a height field, then light it from its slopes. No dependence on the camera or the date. */
export function patch(asset: MatterAsset, index: number, size: number): Uint8ClampedArray<ArrayBuffer> {
  const layer = asset.layers[index];
  if (!layer || !Number.isInteger(size) || size < 16 || size > 1024)
    throw new RangeError('Invalid material patch.');
  const { form, relief } = layer;
  const next = random(23891 + 16423 * index + 7389 * FORMS.indexOf(form));
  const heights = new Float32Array(size * size);
  const pigments = new Float32Array(size * size);
  const noise = cloud(size, next);
  const count = form === 'split' ? 5 : form === 'pores' ? 18 : form === 'round' ? 16 : 12;
  const cell = size / count;
  const points = Array.from({ length: count * count }, () => ({
    x: 0.08 + next() * 0.84,
    y: 0.08 + next() * 0.84,
    tone: next() - 0.5,
  }));
  const point = (u: number, v: number) =>
    points[((v + count) % count) * count + ((u + count) % count)] as (typeof points)[number];
  const line = Float32Array.from({ length: size }, () => next() - 0.5);
  const edge = (n: number) => Math.abs(n - Math.round(n));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const n = noise[i] as number;
      const m = noise[x * size + y] as number;
      const speck = next() - 0.5;
      let height = 0;
      let tone = 0;
      if (form === 'bond') {
        const row = (y * 12) / size + m * 0.047;
        const column = (x * 4) / size + (Math.floor(row) & 1) * 0.5 + n * 0.018;
        const seam = Math.min(3 * edge(column), edge(row));
        const face = smooth(clamp((seam - 0.032) * 15));
        const fired = point((Math.floor(column) + 4) % 4, (Math.floor(row) + 12) % 12).tone;
        height = face * 0.34;
        tone = 0.19 * (1 - face) + face * (fired * 0.48 + n * 0.14);
      } else if (form === 'glaze') {
        // Soft reflections in a lightly rippled pane. Small inclusions live at finer levels.
        const haze = smooth(clamp(0.47 + 1.28 * n + 0.59 * m));
        const reflection = smooth(clamp((m + 0.19 * n - 0.14) * 4.5));
        height = 0.072 * m + 0.074 * n;
        tone = 0.42 * (haze - 0.5) + 0.17 * reflection - 0.04;
      } else if (form === 'round' || form === 'angular') {
        height = 0.008;
        tone = n * 0.21 - 0.34;
      } else if (form === 'seam') {
        const seam = edge((x * 4) / size);
        height = smooth(clamp(1 - seam * 22)) * 0.58;
        tone = 0.13 * Math.cos((8 * Math.PI * x) / size) + n * 0.08;
      } else if (form === 'brushed') {
        const scratch = line[y] as number;
        height = scratch * 0.08 + m * 0.07;
        tone = scratch * 0.28 + m * 0.18 + 0.17 * Math.sin((y * 6 * Math.PI) / size + n * 0.25);
      } else {
        // Scratch the contour before finding the nearest two granules.
        const warp = form === 'split' ? 0.44 : 0.15;
        const u = x / cell + warp * n;
        const v = y / cell + warp * m;
        const ix = Math.floor(u);
        const iy = Math.floor(v);
        let first = Infinity;
        let second = Infinity;
        let sample = point(ix, iy);
        for (let b = iy - 1; b <= iy + 1; b++) {
          for (let a = ix - 1; a <= ix + 1; a++) {
            const p = point(a, b);
            const dx = a + p.x - u;
            const dy = b + p.y - v;
            const d = dx * dx + dy * dy;
            if (d < first) {
              second = first;
              first = d;
              sample = p;
            } else if (d < second) second = d;
          }
        }
        const band = Math.sqrt(second) - Math.sqrt(first);
        if (form === 'split') {
          const crack = clamp(1 - band * 25) * clamp(0.45 + n * 1.9);
          height = n * 0.12 - crack * 0.16;
          tone = 0.15 * sample.tone + 0.26 * n - 0.37 * crack;
        } else {
          const pit = smooth(clamp((0.055 + sample.tone * 0.15 - first) * 18));
          height = -pit * 0.33;
          tone = n * 0.22 - pit * 0.39 + sample.tone * 0.09;
        }
      }
      heights[i] = cell * relief * (height + n * 0.052 + speck * 0.019);
      pigments[i] = tone + speck * (form === 'glaze' ? 0.035 : 0.16);
    }
  }

  detail(size, layer, next, noise, heights, pigments);
  const low = rgb(asset.shadow);
  const mid = rgb(asset.body);
  const high = rgb(asset.light);
  const colours = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)] as number;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.5;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.5;
      const light = (0.61 * dx + 0.53 * dy + 0.59) / Math.sqrt(1 + dx * dx + dy * dy);
      const z = at(x, y);
      const occluded = clamp(
        Math.max((at(x - 2, y - 2) - z) * 0.37 - 0.22, (at(x - 5, y - 4) - z) * 0.21 - 0.46),
      );
      const glint = Math.max(0, light - 0.84);
      const k =
        (pigments[i] as number) + 0.8 * (Math.max(0, light) - 0.56) + glint * glint * 10 - occluded * 0.38;
      const end = k < 0 ? low : high;
      const blend = clamp(Math.abs(k) * 1.45);
      colours[4 * i] = mid[0] + (end[0] - mid[0]) * blend;
      colours[4 * i + 1] = mid[1] + (end[1] - mid[1]) * blend;
      colours[4 * i + 2] = mid[2] + (end[2] - mid[2]) * blend;
      colours[4 * i + 3] = 255;
    }
  }
  return colours;
}
