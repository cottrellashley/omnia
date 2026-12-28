import earth from './earth.json' with { type: 'json' };

/** Longitude and latitude in degrees. */
export type Spot = readonly [number, number];
export type Line = readonly Spot[];

/** The outlines of the Earth, thinned from Natural Earth 5.1.2, which is in the public domain. */
export const COASTS = earth.coasts.map(spotsOf);
export const LAKES = earth.lakes.map(spotsOf);
export const ICE = earth.ice.map(spotsOf);
/** Each river has a rank, from 1 for the largest. */
export const RIVERS = earth.rivers.map(([rank = 5, ...line]) => ({ rank, line: spotsOf(line) }));
/** Each city has its number of people, in hundreds of thousands. */
export const CITIES = Array.from({ length: earth.cities.length / 3 }, (_, nth) => {
  const [x = 0, y = 0, people = 0] = earth.cities.slice(3 * nth, 3 * nth + 3);
  return { at: [x / 100, y / 100] as Spot, people };
});

function spotsOf(numbers: readonly number[]): Line {
  return Array.from({ length: numbers.length / 2 }, (_, nth): Spot => {
    return [(numbers[2 * nth] ?? 0) / 100, (numbers[2 * nth + 1] ?? 0) / 100];
  });
}

/**
 * A map of the whole ball. Its rows go from the north to the south, and its columns from 180 degrees west to the east.
 */
export const MAP = { width: 1536, height: 768 } as const;
/** The map tells how far it is to the coast up to this many kilometres. */
export const FARTHEST = 600;

/** Where it is dry and where it is wooded: a place, how far that reaches in degrees, and how much. */
const COVER: readonly (readonly [number, number, number, number])[] = [
  ...([
    [-8, 21, 9, 1],
    [4, 24, 10, 1],
    [16, 23, 10, 1],
    [27, 24, 9, 1],
    [35, 20, 5, 0.8],
    [46, 23, 8, 1],
  ] as const),
  ...([
    [52, 20, 6, 1],
    [43, 30, 6, 0.9],
    [57, 33, 7, 0.9],
    [68, 28, 6, 0.8],
    [62, 41, 8, 0.8],
    [83, 39, 8, 1],
  ] as const),
  ...([
    [104, 42, 9, 0.9],
    [45, 6, 6, 0.8],
    [18, -25, 7, 0.8],
    [23, -22, 6, 0.6],
    [127, -24, 9, 1],
    [138, -27, 8, 0.9],
  ] as const),
  ...([
    [120, -27, 5, 0.7],
    [-69, -23, 4, 1],
    [-68, -44, 6, 0.7],
    [-112, 34, 6, 0.8],
    [-104, 27, 5, 0.7],
    [-3, 38, 4, 0.5],
  ] as const),
  ...([
    [-62, -5, 12, -1],
    [-52, -3, 7, -0.8],
    [-70, 1, 8, -0.9],
    [20, 0, 8, -1],
    [12, 3, 5, -0.8],
    [-6, 7, 5, -0.5],
  ] as const),
  ...([
    [102, 2, 8, -0.9],
    [114, 0, 7, -1],
    [140, -5, 7, -1],
    [100, 18, 7, -0.6],
    [-88, 15, 6, -0.6],
    [10, 50, 10, -0.35],
  ] as const),
  ...([
    [28, 60, 12, -0.5],
    [60, 60, 14, -0.5],
    [100, 60, 16, -0.5],
    [-80, 50, 14, -0.5],
    [-120, 54, 10, -0.5],
  ] as const),
  ...([
    [-82, 36, 8, -0.4],
    [128, 46, 8, -0.45],
    [138, 37, 5, -0.5],
    [110, 28, 9, -0.35],
    [80, 21, 6, 0.15],
  ] as const),
];

export interface EarthMap {
  /**
   * For each place: how far to the coast (more than a half on land), how dry, how much ice, how much light at night.
   */
  readonly pixels: Uint8Array<ArrayBuffer>;
  /** The same distance to the coast in kilometres, more than 0 on land. */
  readonly inland: Float32Array;
}

/** Works out the map from the outlines alone. */
export function mapOfTheEarth(): EarthMap {
  const { width, height } = MAP;
  const land = filled(COASTS);
  const ice = filled(ICE);
  const inland = distances(land);
  const lights = lightsOf();
  const dryness = drynessOf();
  const pixels = new Uint8Array(4 * width * height);
  for (let y = 0; y < height; y += 1) {
    const south = 90 - ((y + 0.5) / height) * 180;
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x;
      const share = Math.max(-1, Math.min(1, (inland[at] ?? 0) / FARTHEST));
      pixels[4 * at] = Math.round(127.5 + 127.5 * share);
      pixels[4 * at + 1] = Math.round(127.5 + 127.5 * dryness(x, y));
      pixels[4 * at + 2] = ice[at] === 1 || south < -66 ? 255 : 0;
      pixels[4 * at + 3] = Math.round(255 * Math.min(1, lights[at] ?? 0));
    }
  }
  return { pixels, inland };
}

/** The dryness changes slowly, so it is worked out at every fourth place, and lies evenly between those. */
const APART = 4;

function drynessOf(): (x: number, y: number) => number {
  const { width, height } = MAP;
  const [across, down] = [width / APART + 1, height / APART + 1];
  const known = Float32Array.from({ length: across * down }, (_, at) => {
    const [x, y] = [(at % across) * APART, Math.floor(at / across) * APART];
    return drynessAt([(x / width) * 360 - 180, 90 - (y / height) * 180]);
  });
  return (x, y) => {
    const [a, b] = [Math.floor(x / APART), Math.floor(y / APART)];
    const [s, t] = [x / APART - a, y / APART - b];
    const at = (i: number, j: number) => known[(b + j) * across + a + i] ?? 0;
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
  };
}

function drynessAt([x, y]: Spot): number {
  let sum = 0;
  for (const [a, b, far, much] of COVER) {
    const across = (((x - a + 540) % 360) - 180) * Math.cos((y * Math.PI) / 180);
    const away = (across * across + (y - b) * (y - b)) / (far * far);
    if (away < 6) sum += much * Math.exp(-away);
  }
  return Math.max(-1, Math.min(1, sum));
}

/** Marks what lies inside closed lines, row by row. A hole in one of them stays free. */
function filled(rings: readonly Line[]): Uint8Array {
  const { width, height } = MAP;
  const inside = new Uint8Array(width * height);
  const crossings: number[][] = Array.from({ length: height }, () => []);
  for (const ring of rings) {
    for (const [nth, from] of ring.entries()) {
      const to = ring[(nth + 1) % ring.length] as Spot;
      const [low, high] = from[1] < to[1] ? [from, to] : [to, from];
      const first = Math.max(0, Math.ceil(((90 - high[1]) / 180) * height - 0.5));
      const last = Math.min(height - 1, Math.ceil(((90 - low[1]) / 180) * height - 0.5) - 1);
      for (let y = first; y <= last; y += 1) {
        const at = 90 - ((y + 0.5) / height) * 180;
        const x = low[0] + ((at - low[1]) / (high[1] - low[1])) * (high[0] - low[0]);
        crossings[y]?.push(((x + 180) / 360) * width - 0.5);
      }
    }
  }
  for (const [y, row] of crossings.entries()) {
    row.sort((a, b) => a - b);
    for (let pair = 0; pair + 1 < row.length; pair += 2) {
      const [from, to] = [Math.ceil(row[pair] ?? 0), Math.floor(row[pair + 1] ?? -1)];
      for (let x = Math.max(0, from); x <= Math.min(width - 1, to); x += 1) inside[y * width + x] = 1;
    }
  }
  return inside;
}

export function onBall([x, y]: Spot): readonly [number, number, number] {
  const [a, b] = [(x * Math.PI) / 180, (y * Math.PI) / 180];
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
}

/** Whether a piece of an outline is only the edge of the flat map that it was drawn on. */
export function isEdgeOfMap(from: Spot, to: Spot): boolean {
  return (Math.abs(from[0]) > 179.8 && Math.abs(to[0]) > 179.8) || Math.max(from[1], to[1]) < -85;
}

/** How far each place is from the nearest coast, found by handing the nearest point on from neighbour to neighbour. */
function distances(land: Uint8Array): Float32Array {
  const { width, height } = MAP;
  const points: number[] = [];
  const nearest = new Int32Array(width * height).fill(-1);
  const places = new Float32Array(3 * width * height);
  for (let at = 0; at < width * height; at += 1) {
    const spot: Spot = [
      (((at % width) + 0.5) / width) * 360 - 180,
      90 - ((Math.floor(at / width) + 0.5) / height) * 180,
    ];
    places.set(onBall(spot), 3 * at);
  }
  const away = (at: number, point: number): number => {
    const x = (places[3 * at] ?? 0) - (points[3 * point] ?? 0);
    const y = (places[3 * at + 1] ?? 0) - (points[3 * point + 1] ?? 0);
    const z = (places[3 * at + 2] ?? 0) - (points[3 * point + 2] ?? 0);
    return x * x + y * y + z * z;
  };
  const offer = (at: number, point: number) => {
    const held = nearest[at] ?? -1;
    if (point >= 0 && point !== held && (held < 0 || away(at, point) < away(at, held))) nearest[at] = point;
  };
  for (const ring of COASTS) {
    for (const [nth, from] of ring.entries()) {
      const to = ring[(nth + 1) % ring.length] as Spot;
      if (isEdgeOfMap(from, to)) continue;
      const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.08));
      for (let step = 0; step < steps; step += 1) {
        const spot: Spot = [
          from[0] + ((to[0] - from[0]) * step) / steps,
          from[1] + ((to[1] - from[1]) * step) / steps,
        ];
        points.push(...onBall(spot));
        const x = Math.min(width - 1, Math.max(0, Math.floor(((spot[0] + 180) / 360) * width)));
        const y = Math.min(height - 1, Math.max(0, Math.floor(((90 - spot[1]) / 180) * height)));
        offer(y * width + x, points.length / 3 - 1);
      }
    }
  }
  const pass = (rows: readonly number[], step: 1 | -1) => {
    for (const y of rows) {
      const start = step > 0 ? 0 : width - 1;
      for (let nth = 0; nth < 2 * width; nth += 1) {
        const x = (start + step * nth + 2 * width) % width;
        const at = y * width + x;
        const before = y - step;
        offer(at, nearest[y * width + ((x - step + width) % width)] ?? -1);
        if (before < 0 || before >= height || nth >= width) continue;
        for (const side of [-1, 0, 1])
          offer(at, nearest[before * width + ((x + side + width) % width)] ?? -1);
      }
      for (let x = 0; x < width; x += 1) {
        offer(y * width + x, nearest[y * width + ((x + step + width) % width)] ?? -1);
      }
    }
  };
  const down = Array.from({ length: height }, (_, y) => y);
  for (let round = 0; round < 2; round += 1) {
    pass(down, 1);
    pass([...down].reverse(), -1);
  }
  return Float32Array.from(nearest, (point, at) => {
    const far = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(away(at, point)) / 2));
    return land[at] === 1 ? far : -far;
  });
}

/** How much light lies over the land at night, as a soft shine round every large city. */
function lightsOf(): Float32Array {
  const { width, height } = MAP;
  const lights = new Float32Array(width * height);
  for (const { at, people } of CITIES) {
    const reach = 1.1 + 0.16 * Math.sqrt(people);
    const bright = 0.18 + 0.05 * Math.sqrt(people);
    const wide = Math.ceil(((3 * reach) / 180) * height);
    const [cx, cy] = [((at[0] + 180) / 360) * width, ((90 - at[1]) / 180) * height];
    const squeeze = Math.max(0.2, Math.cos((at[1] * Math.PI) / 180));
    for (let y = Math.max(0, Math.floor(cy) - wide); y < Math.min(height, cy + wide); y += 1) {
      for (let x = Math.floor(cx - wide / squeeze); x < cx + wide / squeeze; x += 1) {
        const [a, b] = [((x + 0.5 - cx) / width) * 360 * squeeze, ((y + 0.5 - cy) / height) * 180];
        const place = y * width + ((x + width) % width);
        lights[place] = (lights[place] ?? 0) + bright * Math.exp(-(a * a + b * b) / (0.32 * reach * reach));
      }
    }
  }
  return lights;
}
