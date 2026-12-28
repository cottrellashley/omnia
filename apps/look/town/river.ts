import type { Life, Standing, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, between, curveOver, type Place, times, within } from '../draw/places.ts';
import { addSolid, inkLine, inkShade, type Scene, type Side } from '../draw/solids.ts';
import { levelOf } from '../draw/strokes.ts';
import { WALLS } from './houses.ts';
import { chain, INLAND } from './land.ts';

const WATER_UNDER = 2.6;
const HULLS: readonly Wash[] = [
  [0.86, 0.7, 0.55, 0.95],
  [0.72, 0.8, 0.86, 0.95],
  [0.9, 0.62, 0.52, 0.95],
];
const DECK: Wash = [0.965, 0.9, 0.78, 0.9];
const SAIL: Wash = [0.99, 0.96, 0.87, 0.7];

/** How high the way over a bridge lies at a share of its length, over the banks. */
function humpAt(share: number): number {
  return 3.7 * Math.sin(Math.PI * Math.max(0, Math.min(1, share))) ** 1.25 + 0.05;
}

/** The bridge of the town: how long it is, in metres. */
export const BRIDGE = 30.8;

/** A place on the bridge of the town: so far over it, and so far to the right of its middle, in metres. */
export function onBridge(over: number, aside: number): Place {
  const at = within(times(INLAND, -BRIDGE / 2), INLAND);
  return at(over, aside, humpAt(over / BRIDGE));
}

/** A bridge of round arches from one bank to the other. `along` leads over the river, toward the town. */
export function buildBridge(
  scene: Scene,
  from: Place,
  along: Place,
  long: number,
  life: Life,
  thing: number,
): void {
  const at = within(from, along);
  const standing: Standing = { life, thing, rise: [-4, 9] };
  const half = 3;
  const pier = 2.4;
  const spans = [0.29, 0.42, 0.29].map((share) => share * (long - 2 * pier));
  const starts = [0, (spans[0] ?? 0) + pier, (spans[0] ?? 0) + (spans[1] ?? 0) + 2 * pier];
  // No arch reaches up to the way over it, which is low near the banks.
  const crowns = [3.3, 6.1, 3.3];
  const under = -WATER_UNDER - 0.4;
  const humped = (a: number) => humpAt(a / long);
  const wash = WALLS.stone;
  const { faces, strokes } = scene;

  // The right side of the bridge, as strips over each arch. Then the inside of each arch, which lies in deep shade.
  const pieces = 10;
  for (const [arch, start] of starts.entries()) {
    const [span, crown] = [spans[arch] ?? 0, crowns[arch] ?? 0];
    const place = (nth: number): readonly [number, number] => {
      const turn = Math.PI * (1 - nth / pieces);
      return [start + span / 2 + (span / 2) * Math.cos(turn), under + 0.3 + Math.sin(turn) * (crown - 0.3)];
    };
    for (let nth = 0; nth < pieces; nth += 1) {
      const [[a, low], [b, lowTo]] = [place(nth), place(nth + 1)];
      const [y, far] = [-half, half];
      const strip = [at(a, y, low), at(b, y, lowTo), at(b, y, humped(b) + 0.9), at(a, y, humped(a) + 0.9)];
      faces.add(strip, wash, standing, { isEven: true, rimmed: [true, false, true, false] });
      inkShade(strokes, { corners: strip, wash, rows: 0.24 }, standing);
      const inside: Side = {
        corners: [at(b, y, lowTo), at(a, y, low), at(a, far, low), at(b, far, lowTo)],
        wash,
        rows: 0.2,
        deep: true,
      };
      faces.add(inside.corners, [0.6, 0.62, 0.68, 1], standing, {
        isEven: true,
        rimmed: [false, false, false, false],
      });
      if (nth >= pieces / 2) inkShade(strokes, inside, standing);
    }
    for (const [p, q, r] of [
      [0, 2, 5],
      [10, 8, 5],
    ] as const) {
      const [a, b, c] = [place(p), place(q), place(r)];
      const [low, waist, crown] = [at(a[0], -half, a[1]), at(b[0], -half, b[1]), at(c[0], -half, c[1])];
      const bend = add(times(waist, 2), times(between(low, crown, 0.5), -1));
      inkLine(strokes, [low, bend, crown], standing, { width: 3 });
    }
    // The stones of the arch.
    for (let nth = 0; nth <= pieces * 2; nth += 1) {
      const [[a, low], [b, lowTo]] = [place(nth / 2), place(nth / 2 + 0.02)];
      const out: readonly [number, number] = [low - lowTo, b - a];
      const size = 0.55 / Math.hypot(...out);
      inkLine(
        strokes,
        [at(a, -half - 0.03, low), at(a + out[0] * size, -half - 0.03, low + out[1] * size)],
        standing,
        { width: 1.4 },
      );
    }
  }
  for (const start of starts.slice(1)) {
    const a = start - pier;
    const [y, low] = [-half, under];
    faces.add(
      [
        at(a, y, low),
        at(a + pier, y, low),
        at(a + pier, y, humped(a + pier) + 0.9),
        at(a, y, humped(a) + 0.9),
      ],
      wash,
      standing,
      {
        ...{ isEven: true, rimmed: [false, false, true, false] },
      },
    );
    inkShade(
      strokes,
      { corners: [at(a, y, low), at(a + pier, y, low), at(a + pier, y, 0.9), at(a, y, 0.9)], wash },
      standing,
    );
    // Each pier meets the water with a sharp edge.
    const nose = at(a + pier / 2, y - 1.7, low);
    const crest = (place: Place): Place => add(place, [0, 0, WATER_UNDER + 1.6]);
    const [p, q] = [at(a, y, low), at(a + pier, y, low)];
    addSolid(
      scene,
      [
        { corners: [p, nose, crest(nose), crest(p)], wash },
        { corners: [nose, q, crest(q), crest(nose)], wash },
        { corners: [crest(p), crest(nose), crest(q)], wash },
      ],
      standing,
      { outline: 2.8, crease: 2.2 },
    );
  }

  // The way over it, and the low walls on both sides.
  const steps = 12;
  for (let nth = 0; nth < steps; nth += 1) {
    const [a, b] = [(nth / steps) * long, ((nth + 1) / steps) * long];
    const [h, k] = [humped(a), humped(b)];
    const flat = { isEven: true, stuff: 'ground' } as const;
    faces.add(
      [at(a, -half + 0.4, h), at(a, half - 0.4, h), at(b, half - 0.4, k), at(b, -half + 0.4, k)].reverse(),
      WALLS.white,
      standing,
      {
        ...{ ...flat, rimmed: [false, false, false, false] },
      },
    );
    for (const [near, far] of [
      [-half, -half + 0.4],
      [half - 0.4, half],
    ] as const) {
      const top = [at(a, near, h + 0.9), at(b, near, k + 0.9), at(b, far, k + 0.9), at(a, far, h + 0.9)];
      faces.add(top, wash, standing, { isEven: true, rimmed: [true, false, true, false] });
      const back = [at(b, far, k), at(a, far, h), at(a, far, h + 0.9), at(b, far, k + 0.9)];
      faces.add(back, wash, standing, { isEven: true, rimmed: [false, false, true, false] });
      const front = [at(a, near, h - 0.4), at(b, near, k - 0.4), at(b, near, k + 0.9), at(a, near, h + 0.9)];
      if (near > 0) faces.add(front, wash, standing, { isEven: true, rimmed: [false, false, true, false] });
    }
  }
  const bow = (y: number, up: number, width: number, level = 0) => {
    const places = Array.from({ length: 9 }, (_, nth) =>
      at((nth / 8) * long, y, humped((nth / 8) * long) + up),
    );
    chain(places, strokes, { ...standing, width, level, sort: 'plain', over: 0.25 });
  };
  bow(-half, 0.9, 3.8);
  bow(-half + 0.4, 0.9, 2.2, levelOf(0.9));
  bow(-half, -0.1, 1.8, levelOf(1.6));
  bow(half - 0.4, 0.9, 2.4, levelOf(2));
  bow(half, 0.9, 2.6, levelOf(1.4));
  bow(half - 0.4, 0, 1.6, levelOf(1.4));
}

export interface Boat {
  readonly middle: Place;
  /** The way that its bow points. */
  readonly along: Place;
  readonly long: number;
  readonly life: Life;
  readonly thing: number;
  readonly rig: 'none' | 'furled' | 'sail';
}

/** A river boat: a hull like a slim leaf, a deck, and perhaps a mast with its sail. */
export function buildBoat(scene: Scene, { middle, along, long, life, thing, rig }: Boat): void {
  const at = within(middle, along);
  const next = chances(thing);
  const standing: Standing = { life, thing, rise: [middle[2] - 1, 40] };
  const beam = long * 0.13;
  const steps = 10;
  const shape = (share: number): readonly [number, number] => {
    const turn = 2 * share - 1;
    return [turn * (long / 2), beam * (1 - Math.abs(turn) ** 2.6)];
  };
  const [low, high] = [-0.1, 0.85];
  const rise = (share: number) => high + 0.75 * Math.abs(2 * share - 1) ** 3;
  const hull = HULLS[thing % HULLS.length] as Wash;
  const { faces, strokes } = scene;
  const rim = (nth: number, side: number, up: number): Place => {
    const [a, half] = shape(nth / steps);
    return at(a, side * half * (up < 0.2 ? 0.82 : 1), up < 0.2 ? up : rise(nth / steps));
  };
  for (let nth = 0; nth < steps; nth += 1) {
    for (const side of [-1, 1]) {
      const [a, b] = side < 0 ? [nth, nth + 1] : [nth + 1, nth];
      const wall = [rim(a, side, low), rim(b, side, low), rim(b, side, high), rim(a, side, high)];
      faces.add(wall, hull, standing, { isEven: true, rimmed: [true, false, true, false] });
      inkShade(strokes, { corners: wall, wash: hull, rows: 0.2 }, standing);
    }
    const inner = (share: number, side: number): Place => {
      const [a, half] = shape(share);
      return at(a, side * half * 0.82, rise(share) - 0.3);
    };
    const [s, t] = [nth / steps, (nth + 1) / steps];
    for (const side of [-1, 1]) {
      // Above the deck the inside of the hull shows.
      const [a, b] = side < 0 ? [nth + 1, nth] : [nth, nth + 1];
      const [c, d] = [inner(a / steps, side), inner(b / steps, side)];
      faces.add([c, d, rim(b, side, high), rim(a, side, high)], DECK, standing, {
        ...{ isEven: true, rimmed: [false, false, false, false] },
      });
    }
    faces.add([inner(s, -1), inner(t, -1), inner(t, 1), inner(s, 1)], DECK, standing, {
      ...{ isEven: true, rimmed: [true, false, true, false] },
    });
    if (nth > 1 && nth < steps - 1) {
      inkLine(strokes, [inner(s, -1), inner(s, 1)], standing, {
        width: 1.3,
        level: levelOf(long / steps),
        ink: 'rust',
        sort: 'plain',
      });
    }
  }
  const edge = (from: number, to: number, side: number, up: number, stroke: { readonly width: number }) => {
    const curve = curveOver(rim(from, side, up), rim((from + to) / 2, side, up), rim(to, side, up));
    inkLine(strokes, curve, standing, { over: 0.6, ...stroke });
  };
  for (const [from, to] of [
    [0, steps / 2],
    [steps / 2, steps],
  ] as const) {
    edge(from, to, -1, high, { width: 3.2 });
    edge(from, to, 1, high, { width: 2.6 });
    edge(from, to, -1, low, { width: 2.2 });
    edge(from, to, 1, low, { width: 2.2 });
  }
  for (const end of [0, steps]) {
    inkLine(strokes, [rim(end, 1, high), rim(end, 1, low)], standing, { width: 2.6, over: 0.6 });
  }
  if (rig === 'none') {
    // Bales and barrels under a cloth.
    const load = 0.6 + 0.7 * next();
    const [a, b, c] = [-long * 0.2, long * 0.14, beam * 0.62];
    const ridge = high + load + 0.3;
    addSolid(
      scene,
      [
        {
          corners: [at(a, -c, high - 0.3), at(b, -c, high - 0.3), at(b, 0, ridge), at(a, 0, ridge)],
          wash: SAIL,
        },
        {
          corners: [at(b, c, high - 0.3), at(a, c, high - 0.3), at(a, 0, ridge), at(b, 0, ridge)],
          wash: SAIL,
        },
        { corners: [at(b, -c, high - 0.3), at(b, c, high - 0.3), at(b, 0, ridge)], wash: SAIL },
        { corners: [at(a, c, high - 0.3), at(a, -c, high - 0.3), at(a, 0, ridge)], wash: SAIL },
      ],
      standing,
      { outline: 2.4, crease: 1.8 },
    );
    return;
  }
  const mast = long * 0.86;
  const foot = at(long * 0.08, 0, high - 0.2);
  inkLine(strokes, [add(foot, [0, 0, mast]), foot], standing, { width: 2.8, sort: 'plain' });
  for (const end of [rim(0, -1, high), rim(steps, -1, high)]) {
    inkLine(strokes, [add(foot, [0, 0, mast]), end], standing, {
      width: 1,
      sort: 'plain',
      level: levelOf(long / 5),
    });
  }
  if (rig === 'furled') {
    const [a, b] = [add(foot, [0, 0, mast * 0.2]), at(-long * 0.36, 0, high + mast * 0.36)];
    inkLine(strokes, [a, b], standing, { width: 4.2, sort: 'plain', ink: 'rust' });
    return;
  }
  // The sail stands across the wind, full on one side.
  const yard = mast * 0.94;
  const wide = long * 0.24;
  const sail = (across: number, up: number): Place => {
    const full = 1.1 * Math.sin((Math.PI * up) / yard) + 0.35 * (1 - across * across) * (1 - up / yard);
    return add(at(long * 0.08 + 0.35 + full, across * wide * (1 + 0.16 * (1 - up / yard)), high), [
      0,
      0,
      1 + up * 0.92,
    ]);
  };
  const cells = 4;
  for (let i = 0; i < cells; i += 1) {
    for (let j = 0; j < cells; j += 1) {
      const [s, t] = [(2 * i) / cells - 1, (2 * (i + 1)) / cells - 1];
      const [p, q] = [(j / cells) * yard, ((j + 1) / cells) * yard];
      const corners = [sail(s, p), sail(t, p), sail(t, q), sail(s, q)];
      for (const side of [corners, [...corners].reverse()]) {
        faces.add(side, SAIL, standing, { isEven: true, rimmed: [false, false, false, false] });
      }
    }
  }
  const ropes: readonly (readonly [Place, Place, Place, number])[] = [
    [sail(-1, 0), sail(0, 0), sail(1, 0), 2.2],
    [sail(-1, yard), sail(0, yard), sail(1, yard), 3],
    [sail(-1, yard), sail(-1, yard / 2), sail(-1, 0), 2.4],
    [sail(1, yard), sail(1, yard / 2), sail(1, 0), 2.4],
  ];
  for (const [from, middle, to, width] of ropes) {
    inkLine(strokes, curveOver(from, middle, to), standing, { width, sort: 'plain', over: 0.8 });
  }
  for (const share of [-0.5, 0, 0.5]) {
    const seam = curveOver(sail(share, yard * 0.96), sail(share, yard * 0.5), sail(share, 0.3));
    inkLine(strokes, seam, standing, {
      ...{ width: 1.1, sort: 'plain', over: 0.8, level: levelOf(long / 9), ink: 'ochre' },
    });
  }
}
