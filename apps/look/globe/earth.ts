import { chances } from '../draw/packing.ts';
import { add, cross, minus, type Place, times, way } from '../draw/places.ts';
import { type Stroke, Strokes } from '../draw/strokes.ts';
import { ALPHABET } from '../letters/alphabet.ts';
import { bendsOf, contour, eased } from './lines.ts';
import {
  CITIES,
  COASTS,
  type EarthMap,
  ICE,
  LAKES,
  type Line,
  MAP,
  onBall,
  RIVERS,
  type Spot,
} from './map.ts';
import { RIDGES } from './ridges.ts';

/** The radius of the ball in metres. It is a model, and only its share of the picture counts. */
export const RADIUS = 500;

const EVER = { life: [-1e9, 1e9], rise: [-1e4, 2e4], thing: 1 } as const;

function lying(spot: Spot): Place {
  return times(onBall(spot), RADIUS);
}

/** All ink on the globe, as strokes that lie on the ball. A tiny globe has only its coasts and its names. */
export function inkTheEarth({ inland }: EarthMap, isTiny = false): Strokes {
  const strokes = new Strokes();
  for (const line of COASTS) inkCoast(strokes, line, inland);
  if (!isTiny) inkInland(strokes, inland);
  nameOnBall(strokes, 'ATLANTIC', [-37, 31.4], 2.1, 1.1, 'blue');
  nameOnBall(strokes, 'OCEAN', [-37, 26.6], 2.1, 1.1, 'blue');
  nameOnBall(strokes, 'INDIAN OCEAN', [71, -9], 2.1, 0.9, 'blue');
  nameOnBall(strokes, 'AFRICA', [16, 18.4], 2.6, 2, 'black');
  nameOnBall(strokes, 'EUROPE', [27, 53.4], 2, 1, 'black');
  return strokes;
}

/** Everything that is drawn between the coasts, on the land and through the water. */
function inkInland(strokes: Strokes, inland: Float32Array): void {
  for (const line of LAKES) inkClosed(strokes, line, { width: 1.5, ink: 'blue' });
  for (const line of ICE) inkClosed(strokes, line, { width: 1.1, ink: 'blue' });
  for (const { rank, line } of RIVERS) inkRiver(strokes, line, rank);
  for (const [nth, far] of [-42, -92, -152, -222].entries()) inkWater(strokes, contour(inland, far), nth);
  for (const [nth, { line, wide }] of RIDGES.entries()) inkRidge(strokes, line, wide, nth);
  for (const north of [0, 23.44, -23.44]) inkParallel(strokes, north);
  for (const { at, people } of CITIES) lightCity(strokes, at, people);
}

/** A coast is the boldest stroke on the map, and it is heavier where the land turns away from the light. */
function inkCoast(strokes: Strokes, line: Line, inland: Float32Array): void {
  const bends = bendsOf(line, true);
  const seaward = bends.reduce(
    (sum, { from, to }) => sum + (inlandAt(inland, beside(from, to, 0.35)) < 0 ? 1 : -1),
    0,
  );
  const isSmall = line.length < 9;
  for (const { from, bend, to } of bends) {
    const [a, b] = [lying(from), lying(to)];
    const outward = times(way(cross(minus(b, a), a)), seaward > 0 ? -1 : 1);
    strokes.add({
      ...{ ...EVER, from: a, bend: lying(bend), to: b, joined: [true, true] },
      ...{ facing: outward, width: isSmall ? 1.5 : 2.5, level: 0 },
    });
  }
}

/** A spot a little to the left of the middle of a piece, for one who goes along it. */
function beside(from: Spot, to: Spot, far: number): Spot {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
  return [
    (from[0] + to[0]) / 2 - ((to[1] - from[1]) / long) * far,
    (from[1] + to[1]) / 2 + ((to[0] - from[0]) / long) * far,
  ];
}

function inlandAt(inland: Float32Array, [x, y]: Spot): number {
  const column = Math.floor((((x + 540) % 360) / 360) * MAP.width);
  const row = Math.max(0, Math.min(MAP.height - 1, Math.floor(((90 - y) / 180) * MAP.height)));
  return inland[row * MAP.width + column] ?? 0;
}

function inkClosed(strokes: Strokes, line: Line, pen: Pick<Stroke, 'width' | 'ink'>): void {
  for (const { from, bend, to } of bendsOf(line, true)) {
    const joined = [true, true] as const;
    strokes.add({
      ...EVER,
      from: lying(from),
      bend: lying(bend),
      to: lying(to),
      joined,
      sort: 'plain',
      level: 0,
      ...pen,
    });
  }
}

/** A river is thin at its source and broad at its mouth. */
function inkRiver(strokes: Strokes, line: Line, rank: number): void {
  const bends = bendsOf(line, false);
  for (const [nth, { from, bend, to }] of bends.entries()) {
    const width = (2.5 - 0.28 * rank) * (0.6 + 0.4 * ((nth + 1) / bends.length));
    const joined = [nth > 0, nth + 1 < bends.length] as const;
    strokes.add({
      ...EVER,
      from: lying(from),
      bend: lying(bend),
      to: lying(to),
      joined,
      sort: 'plain',
      ink: 'blue',
      level: 0,
      width,
    });
  }
}

/** Strokes that follow the shore through the water. They grow thinner and are broken more often further out. */
function inkWater(strokes: Strokes, lines: readonly Line[], nth: number): void {
  const next = chances(700 + nth);
  for (const line of lines) {
    if (line.length < 24) continue;
    const bends = bendsOf(eased(line, 3 + nth), false);
    let left = 0;
    for (const { from, bend, to } of bends) {
      left -= 1;
      if (left < 0) left = Math.round(3 + (16 - 3.4 * nth) * next());
      if (left === 0) continue;
      const pen = { sort: 'plain', ink: 'blue', level: 0, width: [1.45, 1.2, 1, 0.85][nth] ?? 1 } as const;
      strokes.add({
        ...EVER,
        from: lying(from),
        bend: lying(bend),
        to: lying(to),
        joined: [left > 1, left > 1],
        ...pen,
      });
    }
  }
}

/**
 * A range is a crest, with short strokes that run down the slope that leans away from the light, and few on the other.
 */
function inkRidge(strokes: Strokes, line: Line, wide: number, seed: number): void {
  const next = chances(900 + seed);
  const crest = bendsOf(line, false).flatMap(({ from, bend, to }) => {
    return Array.from({ length: 24 }, (_, step): Spot => {
      const t = step / 24;
      const mix = (axis: 0 | 1) =>
        (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * bend[axis] + t * t * to[axis];
      // The crest goes from shoulder to shoulder, so it is never one clean curve.
      const aside = 0.13 * wide * Math.sin(step * 0.55 + seed);
      return [mix(0) + aside * 0.6, mix(1) + aside * 0.5];
    });
  });
  const pull = (place: Place) => times(way(place), RADIUS);
  let gone = 0;
  for (const [nth, spot] of crest.entries()) {
    const after = crest[nth + 1];
    if (after === undefined) break;
    const here = lying(spot);
    const along = minus(lying(after), here);
    gone += Math.hypot(...along);
    if (gone < 0.0042 * RADIUS) continue;
    gone = 0;
    const share = nth / crest.length;
    const shoulder = 0.55 + 0.5 * Math.abs(Math.sin(nth * 0.24 + seed));
    const tall = wide * Math.sin(Math.PI * Math.min(1, 0.1 + share * 0.88)) ** 0.6 * shoulder;
    for (const side of [1, -1]) {
      const down = times(way(cross(here, along)), -side);
      const lean = times(way(along), 0.25 + 0.3 * (next() - 0.5));
      const long = ((tall * Math.PI) / 180) * RADIUS * (0.6 + 0.3 * next());
      const start = add(here, times(down, long * 0.04));
      const end = add(here, times(add(down, lean), long));
      const middle = add(times(add(start, end), 0.5), times(way(along), -0.1 * long));
      strokes.add({
        ...{ ...EVER, from: pull(start), bend: pull(middle), to: pull(end), sort: 'hill', level: 0 },
        ...{ facing: way(add(times(way(here), 0.66), times(down, 0.75))), width: 1.5, ink: 'black' },
      });
    }
  }
  for (let nth = 0; nth + 4 < crest.length; nth += 4) {
    const [from, bend, to] = [0, 2, 4].map((step) => lying(crest[nth + step] as Spot)) as [
      Place,
      Place,
      Place,
    ];
    strokes.add({
      ...EVER,
      from,
      bend,
      to,
      joined: [nth > 0, true],
      sort: 'plain',
      ink: 'black',
      width: 1.2,
      level: 0,
    });
  }
}

/** The equator and the two tropics, as fine dashes. */
function inkParallel(strokes: Strokes, north: number): void {
  for (let east = -180; east < 180; east += 2.4) {
    const [from, bend, to] = [0, 0.8, 1.6].map((step) => lying([east + step, north])) as [
      Place,
      Place,
      Place,
    ];
    strokes.add({
      ...EVER,
      from,
      bend,
      to,
      sort: 'plain',
      ink: 'blue',
      width: north === 0 ? 1.25 : 0.95,
      level: 0,
    });
  }
}

/** A city is a lamp that keeps its size on the screen. The largest have four short points. */
function lightCity(strokes: Strokes, spot: Spot, people: number): void {
  const at = lying(spot);
  const size = 0.9 + 0.36 * Math.sqrt(people);
  const lamp = { ...EVER, from: at, sort: 'letter', ink: 'light', level: 0, over: 1e5, root: 0 } as const;
  strokes.add({ ...lamp, bend: [-size / 2, 0, 0], to: [0, size / 2, 0], width: size });
  if (people < 60) return;
  const arm = 2.1 * size;
  strokes.add({ ...lamp, bend: [-arm, 0, 0], to: [0, arm, 0], width: 1 });
  strokes.add({ ...lamp, bend: [0, -arm, 0], to: [0, 0, arm], width: 1 });
}

/** Writes a name on the ball itself, along a parallel, with its letters set wide. */
function nameOnBall(
  strokes: Strokes,
  text: string,
  spot: Spot,
  high: number,
  apart: number,
  ink: 'blue' | 'black',
): void {
  const signs = [...text];
  const step = (sign: string) => (sign === ' ' ? 1.1 : (ALPHABET[sign]?.wide ?? 0)) + apart;
  const wide = signs.reduce((sum, sign) => sum + step(sign), -apart);
  const middle = onBall(spot);
  const east = way(cross([0, 0, 1], middle));
  const north = cross(middle, east);
  const lean = ink === 'blue' ? 0.22 : 0;
  // The name is written on a flat sheet that touches the ball, and is then laid down on it.
  const laid = (x: number, y: number): Place => {
    const [u, v] = [((x - wide / 2 + lean * y) * high * Math.PI) / 180, ((y - 0.5) * high * Math.PI) / 180];
    return times(way(add(middle, add(times(east, u), times(north, v)))), RADIUS);
  };
  let x = 0;
  for (const sign of signs) {
    for (const pull of ALPHABET[sign]?.pulls ?? []) {
      const [a = 0, b = 0] = pull;
      const [c = 0, d = 0] = pull.slice(-2);
      const [e = 0, f = 0] = pull.length === 6 ? pull.slice(2, 4) : [(a + c) / 2, (b + d) / 2];
      const thick = 0.55 + 0.6 * Math.abs(Math.sin(Math.atan2(d - b, c - a) - 0.55));
      strokes.add({
        ...{ ...EVER, from: laid(x + a, b), bend: laid(x + e, f), to: laid(x + c, d), joined: [true, true] },
        ...{ sort: 'plain', ink, width: 3 * thick, level: 0 },
      });
    }
    x += step(sign);
  }
}
