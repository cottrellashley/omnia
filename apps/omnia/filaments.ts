type Colour = readonly [red: number, green: number, blue: number];
type Point = readonly [x: number, y: number];

const opal: Colour = [0.54, 0.84, 1];
const blue: Colour = [0.23, 0.43, 0.85];
const pearl: Colour = [1, 0.94, 0.82];
const honey: Colour = [1, 0.61, 0.26];
const ember: Colour = [1, 0.26, 0.085];
const turn = 2 * Math.PI;

/** A small photographic plate. Add the light of each grain before exposing the whole image. */
export function paintSpace(
  p: CanvasRenderingContext2D,
  w: number,
  h: number,
  subject: 'web' | 'spiral' | 'stars' | 'orbits' | 'matter',
): void {
  if (w <= 0 || h <= 0) return;
  const width = Math.min(Math.ceil(w * 2), 1200);
  const height = Math.min(Math.ceil((width * h) / w), 960);
  const plate = new OffscreenCanvas(width, height);
  const pen = plate.getContext('2d');
  if (!pen) return;
  const light = new Float32Array(width * height * 3);
  const size = Math.min(height, width * 0.61);
  const left = width * 0.64;
  const top = height * 0.47;
  let seed = 37917;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const scatter = () => (random() + random() + random() + random() - 2) * 1.73;
  const pick = () => (random() < 0.5 ? opal : random() < 0.55 ? pearl : honey);
  const bell = (x: number) => Math.exp(-x * x);

  function add(i: number, colour: Colour, energy: number) {
    light[i] = (light[i] ?? 0) + energy * colour[0];
    light[i + 1] = (light[i + 1] ?? 0) + energy * colour[1];
    light[i + 2] = (light[i + 2] ?? 0) + energy * colour[2];
  }

  /** Subpixel grains remain continuous even along the thinnest, shallowest arc. */
  function dust(x: number, y: number, colour: Colour, lightness: number) {
    const u = left + x * size;
    const v = top + y * size;
    if (u < 0 || u >= width - 1 || v < 0 || v >= height - 1) return;
    const a = u - Math.floor(u);
    const b = v - Math.floor(v);
    const i = 3 * (Math.floor(v) * width + Math.floor(u));
    const power = lightness * (size / 400) ** 2;
    add(i, colour, power * (1 - a) * (1 - b));
    add(i + 3, colour, power * a * (1 - b));
    add(i + 3 * width, colour, power * (1 - a) * b);
    add(i + 3 * width + 3, colour, power * a * b);
  }

  // The Gaussian separates into a row and a column. Reuse the row for every pass of the brush.
  const brush = new Float32Array(width);
  function glow(x: number, y: number, r: number, colour: Colour, energy: number, ry = r) {
    const u = left + x * size;
    const v = top + y * size;
    const a = Math.max(0.7, size * r);
    const b = Math.max(0.7, size * ry);
    const start = Math.max(0, Math.floor(u - a * 2.3));
    const end = Math.min(width, Math.ceil(u + a * 2.3));
    for (let i = start; i < end; i++) brush[i] = bell((i - u) / a);
    for (let j = Math.max(0, Math.floor(v - b * 2.3)); j < Math.min(height, v + b * 2.3); j++) {
      const row = energy * bell((j - v) / b);
      for (let i = start; i < end; i++) add(3 * (j * width + i), colour, row * (brush[i] ?? 0));
    }
  }

  function star(x: number, y: number, colour: Colour, r: number) {
    glow(x, y, r * 7, colour, 26);
    glow(x, y, r * 2.6, colour, 94);
    if (r > 0.004) {
      glow(x, y, r * 8, colour, 155, 0.0012);
      glow(x, y, 0.0012, colour, 155, r * 11);
    }
    glow(x, y, r, pearl, 1300);
  }

  /** A seeded, continuous field for clouds, ragged ionisation fronts and planetary surfaces. */
  const grain = Float32Array.from({ length: 256 * 256 }, () => 2 * random() - 1);
  function noise(x: number, y: number) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const a = x - ix;
    const b = y - iy;
    const u = a * a * (3 - 2 * a);
    const v = b * b * (3 - 2 * b);
    const i = ix & 255;
    const j = (ix + 1) & 255;
    const r = (iy & 255) * 256;
    const s = ((iy + 1) & 255) * 256;
    return (
      ((grain[r + i] ?? 0) * (1 - u) + (grain[r + j] ?? 0) * u) * (1 - v) +
      ((grain[s + i] ?? 0) * (1 - u) + (grain[s + j] ?? 0) * u) * v
    );
  }
  function cloud(x: number, y: number) {
    let sum = 0;
    for (let k = 0.5; k > 0.02; k *= 0.55) {
      sum += k * noise(x, y);
      [x, y] = [1.81 * x - 0.96 * y + 7, 0.96 * x + 1.81 * y];
    }
    return sum;
  }

  function web() {
    const knots: Point[] = [
      [-1.02, 0.34],
      [-0.68, 0.08],
      [-0.4, 0.18],
      [-0.3, -0.14],
      [-0.1, -0.41],
      [0.01, -0.025],
      [0.23, -0.21],
      [0.43, -0.01],
      [0.25, 0.24],
      [-0.13, 0.53],
      [0.72, -0.48],
      [0.87, 0.27],
      [-0.72, -0.54],
      [0.51, 0.57],
    ];
    // Many fine, slightly diverging streams share the same two gravitational wells.
    const threads: [number, number, number][] = [
      [0, 1, 0.05],
      [1, 2, 0.04],
      [1, 3, -0.04],
      [2, 3, -0.07],
      [2, 5, -0.08],
      [3, 4, 0.05],
      [3, 5, 0.08],
      [4, 5, -0.065],
      [4, 6, 0.085],
      [5, 6, 0.044],
      [5, 7, -0.07],
      [5, 8, 0.085],
      [5, 9, -0.07],
      [6, 7, 0.06],
      [7, 8, 0.04],
      [8, 9, 0.08],
      [2, 9, -0.04],
      [6, 10, 0.07],
      [7, 10, -0.064],
      [7, 11, 0.07],
      [8, 11, -0.045],
      [3, 12, 0.085],
      [8, 13, -0.05],
      [0, 2, 0.04],
    ];
    for (const [from, to, bend] of threads) {
      const start = knots[from];
      const end = knots[to];
      if (!start || !end) continue;
      const [x, y] = start;
      const [u, v] = end;
      const length = Math.hypot(u - x, v - y);
      const main = from === 5 || to === 5;
      for (let stream = 0; stream < 12; stream++) {
        const arc = bend + scatter() * (stream < 6 ? 0.012 : 0.047);
        const wave = 0.015 * scatter();
        const colour = random() < (bend > 0 ? 0.53 : 0.12) ? honey : opal;
        for (let i = 0; i < (main ? 840 : 410); i++) {
          const t = random();
          const fan = Math.sin(Math.PI * t);
          const cross = fan * (arc + wave * Math.sin(turn * t) + 0.004 * noise(13 * t, x * 80));
          const fuzz = stream % 3 === 0 ? 0.023 : 0.0015 + 0.006 * random();
          const a = x + (u - x) * t + (cross * (v - y)) / length + fuzz * scatter();
          const b = y + (v - y) * t - (cross * (u - x)) / length + fuzz * scatter();
          const hot = random() < 0.045;
          dust(a, b, hot ? pick() : colour, (hot ? 235 : 25) * (main ? 1.45 : 0.7));
          if (i % 38 === 0) glow(a, b, 0.033, colour, main ? 2.05 : 0.99);
        }
      }
    }
    for (const [i, [x, y]] of knots.entries()) {
      const r = i === 5 ? 0.06 : 0.025 + 0.012 * random();
      glow(x, y, r * 2.6, i % 3 === 0 ? honey : blue, 59);
      glow(x, y, r * 0.65, honey, 143);
      for (let n = 0; n < 960; n++) {
        const d = r * random();
        dust(x + d * scatter(), y + d * scatter(), pick(), random() * 210);
      }
      star(x, y, pearl, r * (i === 5 ? 0.19 : 0.13));
    }
  }

  function spiral() {
    // A tilted disk with a barred bulge, young blue clusters and two older, warmer spurs.
    for (let i = 0; i < 128000; i++) {
      const arm = i % 4;
      const r = 0.041 + 0.58 * random() ** 1.22;
      const a = (arm * Math.PI) / 2 + 2.45 * Math.log(r / 0.105) + 0.16 * Math.sin(21 * r + arm);
      const spread = (i % 5 === 0 ? 0.124 : 0.038) * scatter();
      const t = a + spread / (r + 0.04);
      const x = r * Math.cos(t);
      const y = r * Math.sin(t) * 0.47 + 0.01 * scatter();
      const u = 0.92 * x + 0.39 * y;
      const v = -0.39 * x + 0.92 * y;
      const colour = r < 0.13 ? honey : random() < 0.75 ? opal : pick();
      const strength = (arm % 2 === 0 ? 1 : 0.48) * Math.min(1, (0.625 - r) * 5);
      dust(u, v, colour, strength * (random() < 0.04 ? 196 : 40));
      if (i % 43 === 0) glow(u, v, 0.033, colour, 2.55 * strength);
      if (i % 601 === 0) star(u, v, random() < 0.3 ? ember : opal, 0.0014 + random() * 0.0016);
    }
    // Dark lanes trace the inner edge of each arm. Dust absorbs more blue than red.
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const u = (i - left) / size;
        const v = (j - top) / size;
        const x = 0.92 * u - 0.39 * v;
        const y = (0.39 * u + 0.92 * v) / 0.47;
        const r = Math.sqrt(x * x + y * y);
        if (r < 0.07 || r > 0.66) continue;
        const arm = Math.atan2(y, x) - 2.45 * Math.log(r / 0.105);
        const phase = arm + 0.16 + 0.64 * cloud(11 * x, 11 * y);
        const opacity = bell(4 * Math.sin(2 * phase)) * 0.92;
        const k = 3 * (j * width + i);
        light[k] = (light[k] ?? 0) * (1 - 0.67 * opacity);
        light[k + 1] = (light[k + 1] ?? 0) * (1 - 0.83 * opacity);
        light[k + 2] = (light[k + 2] ?? 0) * (1 - opacity);
      }
    }
    glow(0, 0, 0.19, honey, 66, 0.088);
    glow(0, 0, 0.085, honey, 254, 0.046);
    glow(0, 0, 0.046, pearl, 530, 0.024);
    for (let i = 0; i < 20000; i++) {
      const x = scatter() * 0.123;
      dust(x, scatter() * 0.049 - 0.18 * x, pick(), 75 * random());
    }
  }

  function nursery() {
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const x = (i - left) / size;
        const y = (j - top) / size;
        const k = (j * width + i) * 3;
        const drift = cloud(2.9 * x, 3 * y + 2);
        const detail = cloud(7 * x + drift, 6 * y - 1.3 * drift);
        const veil = cloud(x * 15 - 2 * detail, y * 18 + 1.5 * drift);
        const radius = Math.sqrt(x * x * 0.54 + y * y);
        const edge = radius - 0.184 + 0.22 * drift + 0.086 * detail + 0.038 * veil;
        const centre = bell(radius * 2.15);
        const intensity = (0.92 + detail) * (1.08 + veil * 0.72) * centre;
        add(k, blue, 95 * bell((edge + 0.095) * 9) * intensity);
        add(k, ember, 170 * bell((edge - 0.066) * 8) * intensity);
        add(k, honey, 176 * bell(edge * 31) * intensity);
        add(k, pearl, 82 * bell(edge * 104) * intensity);
      }
    }
    for (let i = 0; i < 162; i++) {
      const d = 0.05 + 0.38 * random();
      star(d * scatter(), d * scatter() * 0.7, pick(), 0.0014 + 0.0023 * random());
    }
    glow(0, 0, 0.12, opal, 62);
    star(-0.032, 0.044, opal, 0.011);
    star(0.056, -0.014, pearl, 0.0068);
    star(-0.36, -0.14, honey, 0.005);
  }

  function tracks(atom: boolean) {
    const radii = atom ? [0.49, 0.44, 0.43] : [0.115, 0.17, 0.245, 0.31, 0.48, 0.64, 0.84, 1.04];
    const bodies: Point[] = [];
    for (const [i, r] of radii.entries()) {
      const tilt = atom ? (i * Math.PI) / 3 - 0.45 : -0.36;
      const a = Math.cos(tilt);
      const b = Math.sin(tilt);
      const squash = atom ? 0.36 : 0.42;
      const colour = atom && i === 1 ? honey : opal;
      const at = (t: number, d = r): Point => {
        const x = d * Math.cos(t);
        const y = d * Math.sin(t) * squash;
        return [a * x - b * y, b * x + a * y];
      };
      const where = atom ? i * 2.4 + 0.3 : ([2.8, 4.5, 0.8, 1.73, -0.82, 3.75, 2.66, 5.08][i] ?? 0);
      bodies.push(at(where));
      const steps = Math.ceil(turn * r * size * 2);
      for (let n = 0; n < steps; n++) {
        const t = (turn * n) / steps;
        const [x, y] = at(t);
        dust(x, y, colour, ((atom ? 50 : 37) * (0.83 + 0.37 * Math.sin(t)) * 400) / size);
      }
      if (atom) {
        for (let n = 0; n < 15200; n++) {
          const t = where - turn * random() ** 1.7;
          const [x, y] = at(t, r + 0.038 * scatter());
          dust(x, y + 0.011 * scatter(), colour, random() * 75);
        }
      }
    }
    if (atom) {
      for (const [i, [x, y]] of bodies.entries()) {
        glow(x, y, 0.065, i === 1 ? honey : opal, 136);
        star(x, y, pearl, 0.011);
      }
      glow(0, 0, 0.15, honey, 84);
      for (let i = 0; i < 12000; i++) {
        dust(scatter() * 0.12, scatter() * 0.12, pick(), 85 * random());
      }
      for (let i = 0; i < 18; i++) {
        const d = 0.025 * Math.sqrt(17 - i);
        const x = d * Math.cos(i * 2.4);
        const y = d * Math.sin(i * 2.4);
        glow(x, y, 0.025, i % 2 ? ember : blue, 318);
        glow(x - 0.006, y - 0.009, 0.013, i % 2 ? honey : opal, 580);
      }
      return;
    }

    for (let i = 0; i < 7800; i++) {
      const t = turn * random();
      const r = 0.393 + 0.024 * scatter();
      const a = Math.cos(t) * r;
      const b = Math.sin(t) * r * 0.42;
      dust(a * 0.936 + b * 0.352, b * 0.936 - a * 0.352, pick(), random() * 154);
    }
    glow(0, 0, 0.26, ember, 78);
    glow(0, 0, 0.106, honey, 151);
    glow(0, 0, 0.053, honey, 645);
    glow(0, 0, 0.032, pearl, 970);
    for (const [i, [x, y]] of bodies.entries()) {
      const radius = [0.007, 0.014, 0.016, 0.01, 0.044, 0.034, 0.023, 0.021][i] ?? 0.02;
      const colour = [pearl, honey, opal, ember, pearl, honey, opal, blue][i] ?? opal;
      const length = Math.hypot(x, y);
      const span = Math.ceil(radius * size);
      const ring = (side: number) => {
        if (i !== 5) return;
        for (let n = 0; n < 5000; n++) {
          const t = Math.PI * side * random();
          const r = radius * (1.35 + random() * 0.84);
          if (r > 1.81 * radius && r < 1.9 * radius) continue;
          const u = r * Math.cos(t);
          const v = 0.21 * r * Math.sin(t);
          dust(x + 0.89 * u + 0.45 * v, y + 0.89 * v - 0.45 * u, pearl, 44);
        }
      };
      ring(-1);
      for (let j = -span; j <= span; j++) {
        for (let k = -span; k <= span; k++) {
          const u = k / (radius * size);
          const v = j / (radius * size);
          const z = 1 - u * u - v * v;
          if (z < 0) continue;
          const px = Math.round(left + x * size) + k;
          const py = Math.round(top + y * size) + j;
          if (px < 0 || px >= width || py < 0 || py >= height) continue;
          const index = (py * width + px) * 3;
          const lit = Math.max(0, (u * x + v * y) / -length + Math.sqrt(z) * 0.48);
          const band = i === 4 ? noise(0.4 * u, 11 * v + 2 * u) : noise(u * 4, v * 4);
          light.fill(0, index, index + 3);
          add(index, colour, 17 + lit * (292 + 104 * band));
        }
      }
      ring(1);
    }
  }

  glow(0, 0, 0.52, blue, 23, 0.33);
  const shift = { web: 0.42, spiral: 0.21, stars: 0.09, orbits: 0.73, matter: 0.82 }[subject];
  for (let i = 0; i < 1380; i++) {
    const x = (((random() + shift) % 1) * width - left) / size;
    const y = (random() * height - top) / size;
    if (i < 34) star(x, y, pick(), 0.001 + 0.0024 * random());
    else dust(x, y, pick(), 55 + 408 * random() ** 5);
  }
  if (subject === 'web') web();
  else if (subject === 'spiral') spiral();
  else if (subject === 'stars') nursery();
  else tracks(subject === 'matter');

  const image = pen.createImageData(width, height);
  const film = image.data;
  const base = [9, 19, 31];
  for (let y = 0; y < height; y++) {
    const shade = 1 - (y / height) ** 5;
    for (let x = 0; x < width; x++) {
      const t = Math.min(1, (x / width + (0.41 * y) / height) * 1.68);
      const exposure = (t * t * (3 - 2 * t) * shade) / 240;
      const i = y * width + x;
      const texture = (random() - 0.5) * 4;
      for (let k = 0; k < 3; k++) {
        const dark = base[k] ?? 0;
        film[4 * i + k] = 255 - (255 - dark) * Math.exp(-(light[3 * i + k] ?? 0) * exposure) + texture;
      }
      film[4 * i + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  p.drawImage(plate, 0, 0, w, h);
}
