import type { Life, Standing, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, between, long, minus, type Place, times } from '../draw/places.ts';
import { inkLine, type Scene } from '../draw/solids.ts';
import { levelOf, levelOfRow } from '../draw/strokes.ts';
import { ALONG, HALF_ROAD, INLAND } from './land.ts';
import { inTown, onQuay } from './lots.ts';
import { roadsNear } from './roads.ts';

type Spot = readonly [number, number];

export const GREEN: Wash = [0.905, 0.94, 0.8, 0.85];
const FOREVER = 1e6;

function lying(life: Life): Standing {
  return { life, rise: [-50, 400], thing: 2 };
}

/** A patch of wash on the ground of the town, between two corners. Its edge wanders, as the edge of wet colour does. */
export function patch(
  scene: Scene,
  [a, b]: Spot,
  [c, d]: Spot,
  wash: Wash,
  life: Life,
  next: () => number,
): void {
  const count = 22;
  const place = (nth: number, share: number): Place => {
    const turn = (nth / count) * 2 * Math.PI;
    // Between a circle and a square, with an edge that wanders.
    const round = Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))) ** -0.8 * share;
    return inTown(
      (a + c) / 2 + Math.cos(turn) * round * ((c - a) / 2),
      (b + d) / 2 + Math.sin(turn) * round * ((d - b) / 2),
    );
  };
  const reach = Array.from({ length: count }, () => 0.9 + 0.14 * next());
  for (let nth = 0; nth < count; nth += 1) {
    const there = (nth + 1) % count;
    const corners = [place(0, 0), place(nth, reach[nth] ?? 1), place(there, reach[there] ?? 1)];
    scene.faces.add(corners, wash, lying(life), {
      ...{ nearer: 0.4, stuff: 'ground', isEven: true, rimmed: [false, true, false], size: d - b },
    });
  }
}

/** Gardens, the quay and the marks that feet and wheels have left. */
export function layGround(scene: Scene): void {
  const next = chances(29);
  const gardens: readonly { readonly from: Spot; readonly to: Spot; readonly born: number }[] = [
    { from: [-118, 21.5], to: [-8, 32.5], born: 1200 },
    { from: [8, 21.5], to: [112, 32.5], born: 1220 },
    { from: [-104, 62], to: [-27, 77], born: 1260 },
    { from: [60, 62], to: [100, 76], born: 1330 },
    { from: [-88, 105], to: [-20, 118], born: 1400 },
  ];
  for (const { from, to, born } of gardens) {
    const [[a, b], [c, d]] = [from, to];
    // One long green strip is laid in pieces, because each garden has its own colour.
    for (let u = a; u < c - 2; ) {
      const wide = Math.min(c - u, 7 + 6 * next());
      const life: Life = [born + 1.4 * Math.abs(u) + 40 * next(), FOREVER];
      const wash: Wash = [
        GREEN[0] - 0.05 * next(),
        GREEN[1] - 0.02 * next(),
        GREEN[2] - 0.09 * next(),
        0.5 + 0.5 * next(),
      ];
      patch(scene, [u - 0.5, b - 1], [u + wide + 0.5, d + 1], wash, life, next);
      fence(scene, [u + wide, b], [u + wide, d], life);
      beds(scene, u + 0.8, b + 1, u + wide - 0.8, d - 1, life, next);
      u += wide;
    }
  }
  patch(scene, [-14, 112], [62, 134], GREEN, [1230, FOREVER], next);
  layQuay(scene, next);
  pave(scene, next);
}

function fence(scene: Scene, [a, b]: Spot, [c, d]: Spot, life: Life): void {
  const lift: Place = [0, 0, 1];
  const [from, to] = [inTown(a, b), inTown(c, d)];
  inkLine(scene.strokes, [add(from, lift), add(to, lift)], lying(life), { width: 1.7, level: levelOf(4) });
  const posts = Math.floor(long(minus(to, from)) / 1.1);
  for (let nth = 0; nth <= posts; nth += 1) {
    const foot = between(from, to, nth / posts);
    inkLine(scene.strokes, [add(foot, lift), foot], lying(life), { width: 1.2, level: levelOf(0.7) });
  }
}

/** Rows of green in a garden. */
function beds(
  scene: Scene,
  a: number,
  b: number,
  c: number,
  d: number,
  life: Life,
  next: () => number,
): void {
  if (next() < 0.35) return;
  const upTo = b + (d - b) * (0.4 + 0.4 * next());
  for (let row = 0; b + row * 0.8 < upTo; row += 1) {
    const v = b + row * 0.8;
    for (let u = a; u < c - 0.5; ) {
      const run = 0.5 + 1.1 * next();
      const [from, to] = [inTown(u, v), inTown(Math.min(c, u + run), v)];
      inkLine(scene.strokes, [from, add(between(from, to, 0.5), [0, 0, 0.25]), to], lying(life), {
        ...{ width: 1.5, ink: 'green', sort: 'plain', level: levelOfRow(row, 0.8) + 0.4 * next(), over: 0.6 },
      });
      u += run + 0.25;
    }
  }
}

/** Whether a stretch of the quay meets the road that comes over the bridge. */
function isOnRoad(from: number, to: number): boolean {
  return from < HALF_ROAD && to > -HALF_ROAD;
}

/** The stones along the edge of the quay, and posts to tie boats to. */
function layQuay(scene: Scene, next: () => number): void {
  const life: Life = [1290, FOREVER];
  const standing = lying(life);
  for (const [off, width, level] of [
    [1.05, 1.7, levelOf(1.6)],
    [6.4, 1.1, levelOf(1.2)],
  ] as const) {
    for (let u = -150; u < 150; ) {
      const run = 5 + 9 * next();
      if (isOnRoad(u, u + run)) {
        u += 1;
        continue;
      }
      const bend = minus(
        times(onQuay(u + run / 2, off), 2),
        between(onQuay(u, off), onQuay(u + run, off), 0.5),
      );
      inkLine(scene.strokes, [onQuay(u, off), bend, onQuay(u + run, off)], standing, {
        width,
        level,
        sort: 'plain',
        over: 0.5,
      });
      u += run + 0.6 + (off > 2 ? 6 * next() : 0);
    }
  }
  for (let u = -140; u < 140; u += 1.35 + 0.5 * next()) {
    if (isOnRoad(u, u)) continue;
    inkLine(scene.strokes, [onQuay(u, 0.05), onQuay(u, 0.95)], standing, {
      width: 1.1,
      level: levelOf(0.95),
      sort: 'plain',
      over: 0.5,
    });
  }
  for (let u = -132; u < 140; u += 11 + 5 * next()) {
    const foot = onQuay(u, 1.65);
    for (const [side, width] of [
      [-0.16, 1.8],
      [0.16, 2.3],
    ] as const) {
      inkLine(scene.strokes, [add(foot, [side, 0, 0.9]), add(foot, [side, 0, 0])], standing, {
        width,
        level: levelOf(0.8),
      });
    }
    inkLine(
      scene.strokes,
      [add(foot, [-0.2, 0, 0.9]), add(foot, [0, 0, 1.15]), add(foot, [0.2, 0, 0.9])],
      standing,
      {
        ...{ width: 1.8, level: levelOf(0.8) },
      },
    );
  }
}

/** Stones of the square and of the streets: only here and there, as a pen hints at them. */
function pave(scene: Scene, next: () => number): void {
  const standing = lying([1330, FOREVER]);
  const row = (u: number, v: number, count: number, way: Place, aside: Place) => {
    for (let nth = 0; nth < count; nth += 1) {
      const from = add(add(inTown(u, v), times(way, nth * 0.42)), times(aside, 0.06 * next()));
      const to = add(from, times(way, 0.3));
      const bend = add(between(from, to, 0.5), times(aside, 0.12));
      // A road lies a little in front of the land. Where there is none, a stone that lay so far behind a wall would
      // show.
      const over = roadsNear([bend[0], bend[1]], 0).length > 0 ? 0.5 : 0.1;
      inkLine(scene.strokes, [from, bend, to], standing, {
        ...{ width: 1.15, level: levelOf(0.42) + 0.5 * next(), ink: 'grey', sort: 'plain', over },
      });
    }
  };
  for (let nth = 0; nth < 330; nth += 1) {
    const isSquare = nth < 230;
    const [u, v] = isSquare ? [-12 + 57 * next(), 53 + 43 * next()] : [-104 + 208 * next(), 45 + 5 * next()];
    // The middle of the square is left bare, because the light falls there.
    const far = Math.hypot((u - 17) / 30, (v - 74) / 22);
    if (isSquare && next() > 0.12 + 0.8 * far * far) continue;
    for (let line = 0; line < 2 + Math.floor(3 * next()); line += 1) {
      row(u + 0.2 * line, v + 0.42 * line, 3 + Math.floor(6 * next()), ALONG, INLAND);
    }
  }
}
