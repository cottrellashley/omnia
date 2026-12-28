import type { Faces, Standing, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { between, type Curve, dot, minus, type Place, partOf, way } from '../draw/places.ts';
import type { Stroke, Strokes } from '../draw/strokes.ts';

/** What was there before anybody came, and stays. */
export const ALWAYS: Standing = { life: [-1e6, 1e6], rise: [-1000, 2000], thing: 1 };

/** Colours of washes on white paper. */
export const WASHES = {
  paper: [0.992, 0.99, 0.975, 0.7],
  grass: [0.965, 0.972, 0.91, 0.7],
  meadow: [0.94, 0.957, 0.86, 0.75],
  corn: [0.98, 0.86, 0.56, 0.72],
  earth: [0.93, 0.83, 0.7, 0.6],
  sand: [0.98, 0.94, 0.85, 0.7],
  water: [0.8, 0.885, 0.935, 0.9],
  quay: [0.95, 0.92, 0.86, 0.8],
} as const satisfies Record<string, Wash>;

/** The way that the river runs through the town, and the way from it into the town. */
export const ALONG: Place = [Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6), 0];
export const INLAND: Place = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6), 0];

/** The middle of the river, as how far away it is at each place from left to right. */
export function riverAt(x: number): number {
  const far = 1 - Math.exp(-((x / 420) ** 2));
  return -0.577 * 640 * Math.tanh(x / 640) + far * (115 * Math.sin(x / 290 + 0.7) + 60 * Math.sin(x / 150));
}

/** Half of the width of the river, counted along the line from the eye. */
export function riverHalf(x: number): number {
  return 17 + 7 * (1 - Math.exp(-((x / 500) ** 2)));
}

/** The water lies this far under the quay. */
export const WATER = -2.6;

/** The height of the land over the quay, in metres. */
export function heightAt(x: number, y: number): number {
  const from = y - riverAt(x);
  const away = Math.max(0, Math.abs(from) - riverHalf(x));
  const flat = Math.exp(-((Math.hypot(x - 60, y - 70) / 260) ** 4));
  const hill = (cx: number, cy: number, wide: number, long: number, high: number) => {
    return high * Math.exp(-(((x - cx) / wide) ** 2) - ((y - cy) / long) ** 2);
  };
  const rolling = 6 * Math.sin(x / 210 + 1.3) * Math.sin(y / 260 + 0.4) + 3 * Math.sin(x / 97 + y / 130);
  const bank = 1 - Math.exp(-away / 160);
  const hills =
    hill(-640, 900, 520, 300, 95) +
    hill(260, 1240, 700, 330, 120) +
    hill(1240, 760, 420, 380, 88) +
    hill(-430, 330, 170, 120, 24) +
    hill(-1500, -260, 460, 380, 60) +
    hill(420, -900, 560, 300, 42) +
    hill(1500, -1150, 420, 300, 50);
  return bank * ((hills + rolling + 0.012 * away) * (1 - 0.92 * flat) + 1.6 * flat * bank);
}

/** The way that the land faces. */
export function slopeAt(x: number, y: number): Place {
  const step = 6;
  const dx = (heightAt(x + step, y) - heightAt(x - step, y)) / (2 * step);
  const dy = (heightAt(x, y + step) - heightAt(x, y - step)) / (2 * step);
  return way([-dx, -dy, 1]);
}

export function onLand(x: number, y: number): Place {
  return [x, y, heightAt(x, y)];
}

const EDGE_OF_LAND = 2200;
/** How far from the river the corners of the land lie, along the line from the eye. */
const OFFSETS = [
  ...[0, 2, 5, 10, 18, 30, 46, 66, 90, 115],
  ...Array.from({ length: 30 }, (_, nth) => 145 + 34 * nth),
  ...Array.from({ length: 16 }, (_, nth) => 1165 + 55 * nth),
];

function stations(): number[] {
  const xs: number[] = [];
  for (let x = -EDGE_OF_LAND; x <= EDGE_OF_LAND; x += Math.abs(x) < 300 ? 12.5 : 25) xs.push(x);
  return xs;
}

/** The land on both sides of the river, the quays and the water. */
export function layLand(faces: Faces): void {
  const xs = stations();
  for (const side of [1, -1]) {
    const rows = xs.map((x) => {
      return OFFSETS.map((offset) => {
        const y = riverAt(x) + side * (riverHalf(x) + offset);
        const manner = { stuff: 'ground' } as const;
        return faces.corner(onLand(x, y), slopeAt(x, y), washOf(x, y), ALWAYS, manner);
      });
    });
    for (const [at, row] of rows.entries()) {
      const next = rows[at + 1];
      if (next === undefined) continue;
      for (let out = 0; out + 1 < row.length; out += 1) {
        const [a, b, c, d] = [row[out], next[out], next[out + 1], row[out + 1]] as [
          number,
          number,
          number,
          number,
        ];
        if (side > 0) faces.join(a, b, c, a, c, d);
        else faces.join(a, c, b, a, d, c);
      }
    }
  }
  for (const [at, x] of xs.entries()) {
    const to = xs[at + 1];
    if (to === undefined) continue;
    const bank = (across: number, side: number, z: number): Place => [
      across,
      riverAt(across) + side * riverHalf(across),
      z,
    ];
    faces.add(
      [bank(x, -1, WATER), bank(to, -1, WATER), bank(to, 1, WATER), bank(x, 1, WATER)],
      WASHES.water,
      ALWAYS,
      {
        stuff: 'water',
        isEven: true,
        rimmed: [false, false, false, false],
      },
    );
    const [high, highTo] = [heightAt(...flat(bank(x, 1, 0))), heightAt(...flat(bank(to, 1, 0)))];
    faces.add(
      [bank(x, 1, WATER), bank(to, 1, WATER), bank(to, 1, highTo), bank(x, 1, high)],
      WASHES.quay,
      ALWAYS,
      {
        isEven: true,
        rimmed: [false, false, false, false],
      },
    );
  }
}

function flat([x, y]: Place): [number, number] {
  return [x, y];
}

function washOf(x: number, y: number): Wash {
  const away = Math.abs(y - riverAt(x)) - riverHalf(x);
  const [a, b] = [WASHES.grass, WASHES.paper];
  const share = Math.max(0, Math.min(1, away / 260));
  const mix = (at: 0 | 1 | 2 | 3) => a[at] + (b[at] - a[at]) * share;
  return [mix(0), mix(1), mix(2), mix(3)];
}

/**
 * Joins places into one line without corners: curves that go over into each other, and that each bend at one of the
 * places.
 */
export function curvesThrough(places: readonly Place[]): readonly Curve[] {
  const last = places.length - 1;
  return places.slice(1, last).map((bend, nth) => {
    const [before, after] = [places[nth], places[nth + 2]] as [Place, Place];
    const from = nth === 0 ? before : between(before, bend, 0.5);
    return [from, bend, nth === last - 2 ? after : between(bend, after, 0.5)];
  });
}

/**
 * Draws one long curve as a chain of strokes. It can come out of another one, told by how far off each place lay there.
 */
export function chain(
  places: readonly Place[],
  strokes: Strokes,
  stroke: Omit<Stroke, 'from' | 'bend' | 'to' | 'out'>,
  off?: readonly Place[],
): void {
  const offs = off && curvesThrough(off);
  const curves = curvesThrough(places);
  for (const [nth, [from, bend, to]] of curves.entries()) {
    const out = offs?.[nth];
    const joined = [nth > 0, nth < curves.length - 1] as const;
    strokes.add({ ...stroke, from, bend, to, joined, ...(out && { out }) });
  }
}

/** Half of the way that leads over the river, with its walls, in metres. */
export const HALF_ROAD = 3.1;

/** What is left of a bank where the road to the bridge crosses it. */
function besideRoad(
  bank: readonly Curve[],
): readonly { curve: Curve; joined: readonly [boolean, boolean] }[] {
  const along = (place: Place) => dot(place, ALONG);
  return bank.flatMap((curve, nth) => {
    const joined = [nth > 0, nth < bank.length - 1] as const;
    const [start, end] = [along(curve[0]), along(curve[2])];
    if (start > HALF_ROAD || end < -HALF_ROAD) return [{ curve, joined }];
    // A piece of the bank is so short that it is as good as straight.
    const shareAt = (u: number) => (u - start) / (end - start);
    return [
      ...(start < -HALF_ROAD
        ? [{ curve: partOf(curve, 0, shareAt(-HALF_ROAD)), joined: [joined[0], false] as const }]
        : []),
      ...(end > HALF_ROAD
        ? [{ curve: partOf(curve, shareAt(HALF_ROAD), 1), joined: [false, joined[1]] as const }]
        : []),
    ];
  });
}

/** The banks and the water between them. */
export function inkLand(strokes: Strokes): void {
  const next = chances(5);
  const xs = stations().filter((x) => Math.abs(x) < 2050);
  for (const side of [1, -1]) {
    const bank = xs.map((x): Place => {
      const y = riverAt(x) + side * riverHalf(x);
      return [x, y, heightAt(x, y)];
    });
    for (const { curve, joined } of besideRoad(curvesThrough(bank))) {
      const [from, bend, to] = curve;
      const stroke = { ...ALWAYS, width: 2.4, level: 0, over: 1.2, sort: 'plain' } as const;
      strokes.add({ ...stroke, from, bend, to, joined });
    }
    // Strokes along the bank, closer together near it, as old maps draw water.
    for (const [nth, [off, width, level]] of (
      [
        [1.6, 1.3, 1],
        [3.8, 1.1, 1.6],
        [6.8, 0.9, 2.4],
        [10.4, 0.8, 3],
      ] as const
    ).entries()) {
      const line = xs.map((x): Place => [x, riverAt(x) + side * (riverHalf(x) - off), WATER]);
      for (let at = 1; at + 6 < line.length; at += 5 + Math.floor(4 * next())) {
        const piece = line.slice(at, at + 3 + Math.floor(3 * next()));
        if (nth > 1 && next() < 0.25) continue;
        chain(piece, strokes, { ...ALWAYS, width, level, ink: 'blue', over: 0.6, sort: 'plain' });
      }
    }
  }
  // The foot of the quay, which draws away from its upper edge.
  const foot = xs.map((x): Place => [x, riverAt(x) + riverHalf(x) - 0.02, WATER]);
  const off = foot.map((place): Place => {
    const [x, y] = place;
    return minus([x, y, heightAt(x, y)], place);
  });
  chain(foot, strokes, { ...ALWAYS, width: 1.4, level: 2.4, over: 0.5, sort: 'plain' }, off);
  // The river runs in short strokes, some blue and some black.
  for (let at = 0; at < 900; at += 1) {
    const x = -1900 + 3800 * next();
    const share = (2 * next() - 1) * 0.72;
    const span = 7 + 16 * next();
    const place = (across: number): Place => [across, riverAt(across) + share * riverHalf(across), WATER];
    strokes.add({
      ...ALWAYS,
      ...{ from: place(x - span / 2), bend: place(x), to: place(x + span / 2) },
      ...{ width: 0.8 + 0.5 * next(), level: 1.2 + 2 * next(), ink: next() < 0.7 ? 'blue' : 'black' },
      ...{ over: 0.6, sort: 'flow', root: 0.5 },
    });
  }
}

/** Hachures: strokes that run down the hills in rows, longer and bolder where the land is steep. */
export function inkHills(strokes: Strokes, isField: (x: number, y: number) => boolean): void {
  const next = chances(9);
  for (const { step, level, width, share } of [
    { step: 40, level: 0, width: 1.9, share: 1 },
    { step: 23, level: 1.3, width: 1.6, share: 0.75 },
  ]) {
    for (let x = -2050; x < 2050; x += step * 0.62) {
      for (let y = -1800; y < 1800; y += step) {
        const [px, py] = [x + step * 0.5 * (next() - 0.5), y + step * 0.7 * (next() - 0.5)];
        if (Math.abs(py - riverAt(px)) < riverHalf(px) + 30) continue;
        const facing = slopeAt(px, py);
        const steep = Math.hypot(facing[0], facing[1]);
        if (steep < 0.065 + 0.07 * next() || next() > share || isField(px, py)) continue;
        // They grow short and thin as the land levels out, so a hill has no edge.
        const down = way([facing[0], facing[1], 0]);
        const firm = Math.max(0.3, Math.min(1, 0.3 + 7 * (steep - 0.075)));
        const long = step * Math.min(1.15, 0.25 + 4.6 * (steep - 0.06)) * (0.75 + 0.5 * next());
        const place = (along: number, aside: number) => {
          return onLand(
            px + down[0] * along * long - down[1] * aside * long,
            py + down[1] * along * long + down[0] * aside * long,
          );
        };
        strokes.add({
          ...{ ...ALWAYS, from: place(-0.5, 0), bend: place(0, 0.1 * (next() - 0.5)), to: place(0.5, 0) },
          ...{
            width: width * firm * (0.8 + 0.4 * next()),
            level: level + 0.4 * next(),
            facing,
            over: 5,
            sort: 'hill',
          },
        });
      }
    }
  }
}
