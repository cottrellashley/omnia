// Transparent studies for the scale stops. Everything is drawn in the same 240-unit square.
type Ink = OffscreenCanvasRenderingContext2D;
type Colour = readonly [number, number, number];
const side = 240;
const turn = 2 * Math.PI;
const white: Colour = [1, 0.95, 0.85];
const gold: Colour = [1, 0.58, 0.23];
const ice: Colour = [0.44, 0.72, 1];
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function source() {
  let seed = 248278;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const field = Float32Array.from({ length: 16384 }, source());
function noise(x: number, y: number) {
  const a = Math.floor(x);
  const b = Math.floor(y);
  const u = (x - a) ** 2 * (3 - 2 * (x - a));
  const v = (y - b) ** 2 * (3 - 2 * (y - b));
  const i = a & 127;
  const j = (a + 1) & 127;
  const r = (b & 127) * 128;
  const s = ((b + 1) & 127) * 128;
  return (
    ((field[r + i] ?? 0) * (1 - u) + (field[r + j] ?? 0) * u) * (1 - v) +
    ((field[s + i] ?? 0) * (1 - u) + (field[s + j] ?? 0) * u) * v
  );
}
function clouds(x: number, y: number) {
  return (
    noise(x, y) * 0.48 +
    noise(2 * x, 2 * y) * 0.275 +
    noise(x * 4, y * 4) * 0.16 +
    noise(x * 8, y * 8) * 0.085
  );
}

// Simplified coastlines in degrees. Project the land mask onto a globe over the Atlantic.
function continents(p: Ink) {
  p.save();
  p.setTransform(1, 0, 0, -1, 165, 90);
  p.fill(
    new Path2D(`
    M-165 69 L-142 71 -125 69 -116 70 -114 76 -90 83 -70 82 -60 68 -74 64 -80 71 -94 68 -92 59
    -82 53 -78 62 -64 59 -56 52 -66 49 -53 47 -62 45 -71 43 -76 36 -81 32 -80 25 -84 29 -96 28
    -97 20 -91 19 -86 21 -88 16 -83 15 -81 9 -76 9 -79 7 -86 11 -94 16 -105 19 -117 32 -124 42
    -125 50 -135 58 -147 61 -162 56 -157 62Z
    M-78 8 L-71 12 -63 10 -53 5 -50 0 -35 -7 -40 -20 -48 -26 -55 -35 -65 -42 -66 -55 -74 -52 -72 -33
    -69 -18 -81 -6Z M-74 79 L-58 83 -24 82 -13 76 -23 70 -40 62 -46 59 -51 64 -55 73Z
    M-18 15 L-10 31 -5 36 11 37 14 32 24 32 35 30 43 11 50 11 42 -1 39 -15 31 -29 18 -35 11 -17 12 0
    8 5 -8 5Z M-10 37 L-8 44 0 44 -5 48 8 54 12 58 5 59 14 69 27 71 38 65 72 67 66 24 50 16 39 30
    26 41 18 39 12 45 12 38 4 43 1 37Z M-7 50L-4 59 1 51Z M-25 64L-18 67 -13 64Z M-85 23L-74 21 -77 19Z
  `),
  );
  p.restore();
  return p.getImageData(0, 0, side, side).data;
}

function globe(p: Ink, name: string) {
  const earth = name === 'earth';
  const land = earth ? continents(p) : undefined;
  const pixels = p.createImageData(side, side);
  const data = pixels.data;
  const random = source();
  const saturn = name === 'saturn';
  const stripe = /saturn|jupiter/.test(name);
  const tilt = Math.sqrt(1 - 0.37 ** 2);
  const colour: Colour =
    name === 'mars'
      ? [226, 119, 72]
      : name === 'neptune'
        ? [66, 130, 255]
        : name === 'uranus'
          ? [121, 218, 239]
          : /venus|jupiter|saturn/.test(name)
            ? [243, 195, 142]
            : [200, 197, 185];
  for (let i = 0; i < side * side; i++) {
    const x = ((i % side) - 120) / (saturn ? 55 : 102);
    const y = (Math.floor(i / side) - 120) / (saturn ? 55 : 102);
    const r = x * x + y * y;
    const k = 4 * i;
    if (r > 1) {
      if (earth && r < 1.17) {
        data.set([89, 174, 255, 228 * Math.exp((1 - r) * 25) * clamp(0.75 - y * 0.36 - x * 0.25)], k);
      }
      continue;
    }
    const z = Math.sqrt(1 - r);
    const light = 0.52 * z - 0.68 * x - 0.51 * y;
    const sun = 0.07 + 0.97 * Math.sqrt(clamp(light));
    const grain = random() - 0.5;
    if (land) {
      const a = Math.atan2(x, tilt * z + 0.37 * y) * 57.3 + 114;
      const b = 90 - Math.asin(0.37 * z - tilt * y) * 57.3;
      const rough = noise(0.7 * a, 0.7 * b);
      const coast =
        (land[4 * (Math.floor(b + 1.7 * rough - 0.85) * side + Math.floor(a + rough * 2 - 1)) + 3] ?? 0) /
        255;
      const terrain = clouds(a * 0.17, b * 0.17);
      const desert = clamp(1.8 - Math.abs(b - 66) * 0.12 + terrain - 0.52);
      const glint = 110 * Math.exp(-12 * ((x + 0.38) ** 2 + (y + 0.29) ** 2));
      const sea = 1 - coast;
      const red = coast * (36 + terrain * 116 + desert * 106) + sea * (3 + glint);
      const green = coast * (64 + terrain * 99 + desert * 50) + sea * (36 + terrain * 63 + glint);
      const blue = coast * (55 + terrain * 53 + desert * 32) + sea * (119 + terrain * 96 + glint);
      const swirl = noise(a * 0.085, b * 0.1);
      const vapour = clouds(0.21 * a + 2.6 * swirl, 0.37 * b + swirl * 3);
      const cloud = clamp((vapour + 0.12 * rough + 0.052 * grain - 0.54) * 4.6 + Math.max(0, 20 - b) * 0.09);
      const air = (1 - z) ** 3 * clamp(1.05 + light);
      const night = coast * clamp(-light * 9) * Math.max(0, grain - 0.39) * 1400;
      data[k] = (red * (1 - cloud) + cloud * 249) * sun + air * 105 + night;
      data[k + 1] = (green * (1 - cloud) + cloud * 252) * sun + air * 178 + night * 0.57;
      data[k + 2] = (blue * (1 - cloud) + cloud * 255) * sun + air * 222 + 8 + night * 0.16;
    } else {
      const relief = stripe ? noise(x * 1.6, (y + x * 0.28 + z * 0.08) * 36) : clouds(x * 7, y * 7);
      const lit = (0.59 + relief * 0.76 + grain * 0.12) * sun;
      data[k] = colour[0] * lit;
      data[k + 1] = colour[1] * lit;
      data[k + 2] = colour[2] * lit;
    }
    data[k + 3] = 255;
  }
  p.putImageData(pixels, 0, 0);
  if (saturn) {
    for (let r = 73; r < 111; r++) {
      if (r === 99 || r === 100) continue;
      p.strokeStyle = `rgba(247,218,175,${random() * 0.65 + 0.28})`;
      p.beginPath();
      p.ellipse(120, 120, r, r * 0.25, -0.3, -0.85, Math.PI + 0.85);
      p.stroke();
    }
  }
}

function space(p: Ink, kind: 'web' | 'spiral' | 'oort' | 'stars' | 'sun') {
  const random = source();
  const scatter = () => random() + random() + random() - 1.5;
  const film = p.createImageData(side, side);
  const light = new Float32Array(side * side * 3);
  function dust(x: number, y: number, c: Colour, q: number) {
    const i = Math.round(120 + x);
    const j = Math.round(120 + y);
    if (i < 0 || j < 0 || i >= side || j >= side) return;
    const k = 3 * (i + j * side);
    light[k] = (light[k] ?? 0) + q * c[0];
    light[k + 1] = (light[k + 1] ?? 0) + q * c[1];
    light[k + 2] = (light[k + 2] ?? 0) + q * c[2];
  }
  function star(x: number, y: number, c: Colour, r: number) {
    const reach = Math.ceil(8 * r);
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const d = (i * i + j * j) / (r * r);
        const rays = Math.exp(-Math.min(Math.abs(i), Math.abs(j)) * 2 - d / 20);
        dust(
          x + i,
          y + j,
          c,
          15 * Math.exp(-d) + 1.35 * Math.exp(-d / 7) + 0.24 * Math.exp(-d / 19) + rays * 3,
        );
      }
    }
  }
  if (kind === 'spiral') {
    for (let n = 0; n < 48000; n++) {
      const arm = n % 4;
      const r = 7 + 107 * random() ** 1.3;
      const angle = 2.42 * Math.log(r / 16) + (arm * turn) / 4 + 0.2 * Math.sin(0.08 * r + arm);
      const t = angle + ((n % 5 === 0 ? 36 : 14) * scatter()) / r;
      const x = r * Math.cos(t);
      const y = 0.56 * r * Math.sin(t) + 5 * scatter();
      const a = x * 0.88 + y * 0.47;
      const b = y * 0.88 - x * 0.47;
      const c = r < 22 ? gold : random() < 0.74 ? ice : white;
      const lane = t - angle - 0.135 + noise(x * 0.08, y * 0.08) * 0.15;
      const power =
        clamp((114 - r) / 22) * (arm % 2 === 0 ? 1 : 0.58) * (1 - 0.87 * Math.exp(-220 * lane * lane));
      dust(a, b, c, power * (0.28 + 1.38 * random() ** 7));
      if (n % 650 === 0) star(a, b, c, 0.55);
    }
    for (let n = 0; n < 10500; n++) {
      const x = 29 * scatter();
      dust(x, scatter() * 13 - x * 0.24, n % 5 === 0 ? white : gold, 0.46);
    }
  } else if (kind === 'web') {
    const knots = [
      [-94, 11],
      [-66, -49],
      [-35, -18],
      [-20, -87],
      [39, -72],
      [91, -29],
      [65, 7],
      [84, 56],
      [29, 80],
      [14, 20],
      [-28, 57],
      [-72, 48],
      [19, -22],
    ] as const;
    for (const [i, [x, y]] of knots.entries()) {
      for (const [j, [u, v]] of knots.entries()) {
        const d = Math.hypot(x - u, y - v);
        if (j <= i || d > 80) continue;
        const bend = 34 * scatter();
        for (let n = 0; n < 1180; n++) {
          const t = random();
          const shift = (Math.sin(t * Math.PI) * (bend + 7 * scatter())) / d;
          const s = n % 3 === 0 ? 11 : 2.8;
          dust(
            x + t * (u - x) + (y - v) * shift + s * scatter(),
            y + t * (v - y) + (u - x) * shift + s * scatter(),
            n % 6 ? gold : white,
            random() * 0.99,
          );
        }
      }
      star(x, y, i % 4 === 0 ? white : gold, i === 12 ? 3 : 1.5);
    }
  } else if (kind === 'oort') {
    for (let i = 0; i < 24000; i++) {
      const t = turn * random();
      const r = (93 + 15 * scatter()) * Math.sqrt(1 - random() ** 2);
      dust(r * Math.cos(t), r * Math.sin(t), i % 4 ? ice : white, 0.17 + random() ** 7 * 2.9);
      const a = (42 + 15 * scatter()) * Math.cos(t);
      dust(a, 9 * Math.sin(t) - 0.32 * a + 2 * scatter(), gold, 0.07);
    }
    star(0, 0, gold, 3.6);
  } else if (kind === 'stars') {
    for (let i = 0; i < 1200; i++) {
      const x = scatter() * 87;
      const y = scatter() * 77;
      if (x * x + y * y < 107 ** 2) dust(x, y, i % 3 ? ice : gold, random() * 2.2);
    }
    star(-62, 11, white, 3.7);
    star(-31, -65, gold, 3.9);
    star(45, -37, ice, 6.3);
    star(14, 21, white, 5.1);
    star(76, 41, gold, 2.4);
    star(-40, 70, ice, 3);
  } else {
    for (let y = -109; y < 110; y++)
      for (let x = -109; x < 110; x++) {
        const r = Math.hypot(x, y);
        const g = clouds(x * 0.12, y * 0.12);
        dust(x, y, [1, 0.37, 0.075], r < 88 ? 0.7 + 3.2 * g : Math.exp((88 - r) * 0.14) * 1.6 * g);
      }
  }
  for (let i = 0; i < side * side; i++) {
    const r = 1 - Math.exp(-(light[i * 3] ?? 0));
    const g = 1 - Math.exp(-(light[i * 3 + 1] ?? 0));
    const b = 1 - Math.exp(-(light[i * 3 + 2] ?? 0));
    const alpha = Math.max(r, g, b);
    if (alpha === 0) continue;
    film.data[i * 4] = (255 * r) / alpha;
    film.data[i * 4 + 1] = (255 * g) / alpha;
    film.data[i * 4 + 2] = (255 * b) / alpha;
    film.data[i * 4 + 3] = 255 * alpha;
  }
  p.putImageData(film, 0, 0);
}

function orbits(p: Ink, atom: boolean) {
  const ball = (x: number, y: number, r: number, colour: string) => {
    const paint = p.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0, x, y, r);
    paint.addColorStop(0, '#fff3d6');
    paint.addColorStop(0.5, colour);
    paint.addColorStop(1, '#2a384a');
    p.fillStyle = paint;
    p.beginPath();
    p.arc(x, y, r, 0, turn);
    p.fill();
  };
  p.translate(120, 120);
  for (let i = 0; i < (atom ? 3 : 5); i++) {
    p.save();
    p.rotate(atom ? (i * Math.PI) / 3 - 0.5 : -0.5);
    const r = atom ? 108 : 34 + 19 * i;
    const b = r * (atom ? 0.37 : 0.58);
    p.strokeStyle = i % 2 ? '#ecbf88b8' : '#a5c9eeb8';
    p.lineWidth = 1.8;
    p.beginPath();
    p.ellipse(0, 0, r, b, 0, 0, turn);
    p.stroke();
    if (!atom && i === 2) {
      const random = source();
      p.fillStyle = '#f2cd9288';
      for (let n = 0; n < 430; n++) {
        const t = turn * random();
        const d = 79 + 5 * random();
        p.fillRect(d * Math.cos(t), 0.58 * d * Math.sin(t), 1.1, 1.1);
      }
    }
    const t = atom ? i * 1.5 : 1.2 + 2.5 * i;
    ball(r * Math.cos(t), b * Math.sin(t), atom ? 10 : 5 + 1.5 * i, i % 2 ? '#c87141' : '#4284c9');
    if (!atom && i === 3) {
      p.strokeStyle = '#f7d296';
      p.lineWidth = 2;
      p.beginPath();
      p.ellipse(r * Math.cos(t), b * Math.sin(t), 20, 4, 0.09, -1.03, Math.PI + 1.03);
      p.stroke();
    }
    p.restore();
  }
  if (atom) {
    for (let n = 0; n < 10; n++) {
      const r = 8 * Math.sqrt(9 - n);
      ball(r * Math.cos(n * 2.4), r * Math.sin(n * 2.4), 12, n % 2 ? '#ff904b' : '#5498df');
    }
  } else {
    const g = p.createRadialGradient(0, 0, 0, 0, 0, 38);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.31, '#fff2a7');
    g.addColorStop(0.44, '#ffa542');
    g.addColorStop(0.47, '#fd842482');
    g.addColorStop(1, '#fc602100');
    p.fillStyle = g;
    p.fillRect(-38, -38, 76, 76);
  }
}

function city(p: Ink, kind: 'skyline' | 'district' | 'house' | 'brick') {
  const random = source();
  function tower(x: number, y: number, w: number, h: number, warm: boolean) {
    const split = 0.66 * w;
    const pane = warm ? w / 6 : 3.6;
    for (let side = 0; side < 2; side++) {
      const left = x + (side ? split : 0);
      const width = side ? w - split : split;
      const wall = p.createLinearGradient(0, y, 0, y + h);
      wall.addColorStop(0, warm ? (side ? '#734032' : '#dc9567') : side ? '#425b78' : '#dbebf5');
      wall.addColorStop(1, warm ? (side ? '#311e20' : '#794436') : side ? '#172030' : '#506a85');
      p.fillStyle = wall;
      p.fillRect(left, y, width, h);
      if (warm) {
        p.fillStyle = '#351e2138';
        for (let v = y; v < y + h; v += 4) p.fillRect(left, v, width, 1.2);
      }
      p.fillStyle = warm ? '#ffdab7' : '#fff3dc';
      p.fillRect(left, y, width, warm ? 4 : 1.4);
      for (let u = left + pane * 0.32; u < left + width - 0.75 * pane; u += pane) {
        for (let v = y + pane * 0.75; v < y + h - pane; v += pane * 1.38) {
          p.fillStyle = random() < 0.19 ? '#ffce75' : '#122338bc';
          p.fillRect(u, v, pane * 0.66, pane * 0.96);
          if (warm) {
            p.fillStyle = '#a6846d';
            p.fillRect(u, v + pane * 0.4, pane * 0.66, 1.2);
            p.fillRect(u + pane * 0.33, v, 1.1, pane * 0.96);
            p.fillStyle = '#f7c08e';
            p.fillRect(u - 1, v + pane * 0.96, pane * 0.66 + 2, 1.7);
          }
        }
      }
    }
  }
  if (kind === 'brick') {
    p.fillStyle = '#95412d';
    p.fill(new Path2D('M14 94L157 38 226 75 226 145 83 202 14 164Z'));
    p.fillStyle = '#ec9660';
    p.fill(new Path2D('M14 94L157 38 226 75 83 132Z'));
    p.fillStyle = '#632718';
    p.fill(new Path2D('M14 94L83 132V202L14 164Z'));
    const texture = p.getImageData(0, 0, side, side);
    for (let i = 0; i < texture.data.length; i += 4) {
      if (!texture.data[i + 3]) continue;
      const delta = 55 * (random() - 0.5);
      for (let k = 0; k < 3; k++) texture.data[i + k] = (texture.data[i + k] ?? 0) + delta;
    }
    p.putImageData(texture, 0, 0);
    return;
  }
  if (kind !== 'skyline') {
    if (kind === 'house') {
      tower(49, 40, 142, 175, true);
      tower(42, 32, 155, 13, true);
      p.fillStyle = '#402d27';
      p.fillRect(42, 43, 154, 4);
      p.fillRect(55, 18, 16, 15);
      p.fillRect(161, 21, 14, 11);
      p.lineWidth = 2.4;
      p.strokeStyle = '#221c1f';
      for (let n = 0; n < 3; n++) {
        const y = 79 + n * 33;
        p.strokeRect(75, y - 9, 53, 9);
        p.beginPath();
        p.moveTo(75, y);
        p.lineTo(115, y + 32);
        p.moveTo(83, y);
        p.lineTo(123, y + 32);
        p.stroke();
      }
      p.fillStyle = '#2b1c20';
      p.fillRect(76, 171, 22, 40);
    } else {
      for (let i = 0; i < 6; i++) {
        const height = 90 + random() * 95;
        tower(16 + i * 35, 208 - height, 36, height, true);
      }
    }
    return;
  }
  for (let i = 0; i < 15; i++) {
    const height = 36 + random() * 94 * (1 - (0.46 * Math.abs(i - 7)) / 7);
    tower(14 + i * 14, 198 - height, 16, height, false);
  }
  tower(93, 76, 40, 126, false);
  tower(98, 61, 30, 28, false);
  tower(103, 44, 20, 20, false);
  tower(109, 30, 8, 17, false);
  tower(112, 10, 2, 21, false);
  tower(158, 65, 24, 135, false);
  tower(167, 39, 3, 27, false);
  for (let i = 0; i < 18; i++) {
    const height = 12 + random() * 53;
    tower(13 + i * 12, 204 - height, 12, height, false);
  }
  for (let i = 0; i < 320; i++) {
    p.fillStyle = i % 4 ? '#6596ba75' : '#edbb737b';
    p.fillRect(21 + random() * 190, 206 + random() * 15, random() * 12, 1.2);
  }
}

/** Draw an isolated stop in the caller's square, preserving transparent margins and the backing resolution. */
export function paintStop(canvas: HTMLCanvasElement, name: string, width: number): void {
  const output = canvas.getContext('2d');
  if (!output) return;
  const plate = new OffscreenCanvas(side, side);
  const p = plate.getContext('2d');
  if (!p) return;
  const key = name
    .trim()
    .toLowerCase()
    .replace(/^(the|a|an) /, '');
  if (/universe|cosmic web|supercluster/.test(key) || width >= 1e24) space(p, 'web');
  else if (/milky way|galaxy|magellanic/.test(key) || width >= 1e19) space(p, 'spiral');
  else if (/oort|comet/.test(key)) space(p, 'oort');
  else if (/solar system/.test(key)) orbits(p, false);
  else if (/nearest stars|nearby stars/.test(key) || width >= 1e13) space(p, 'stars');
  else if (/sun|centauri|sirius|star/.test(key)) space(p, 'sun');
  else if (/earth|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto/.test(key) || width > 1e6)
    globe(p, key);
  else if (/brick/.test(key)) city(p, 'brick');
  else if (/house/.test(key)) city(p, 'house');
  else if (/new york|manhattan/.test(key) || width > 5100) city(p, 'skyline');
  else if (width > 1) city(p, 'district');
  else orbits(p, true);
  output.save();
  output.resetTransform();
  output.clearRect(0, 0, canvas.width, canvas.height);
  output.drawImage(plate, 0, 0, canvas.width, canvas.height);
  output.restore();
}
