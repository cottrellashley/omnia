import { facingOf, type Standing, type Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import type { Place, Within } from '../draw/places.ts';
import { inkLine, type Scene } from '../draw/solids.ts';
import { type Ink, levelOf } from '../draw/strokes.ts';

/** Colours of cut stone: every block came from another layer of the quarry. */
const LAYERS: readonly Wash[] = [
  [0.985, 0.925, 0.81, 0.9],
  [0.975, 0.885, 0.76, 0.9],
  [0.985, 0.95, 0.875, 0.9],
  [0.95, 0.875, 0.79, 0.9],
  [0.985, 0.94, 0.85, 0.7],
  [0.885, 0.905, 0.915, 0.9],
  [0.96, 0.92, 0.86, 0.9],
];
/** How high a row of blocks is, and half of the mortar between two of them, in metres. */
const [COURSE, MORTAR] = [0.47, 0.011];

export interface Wall {
  /** Places on the wall: along it, into it, and up. */
  readonly from: Within;
  readonly left: number;
  readonly right: number;
  readonly low: number;
  readonly high: number;
  /** Where the wall opens first. */
  readonly middle: readonly [number, number];
  /** Windows and doors, where no block lies: from the left, from below, to the right and to the top. */
  readonly holes: readonly (readonly [number, number, number, number])[];
}

/**
 * The blocks of a wall, and what is inside each of them. The wall opens from its middle, block by block. A pixel
 * belongs either to the wall or to the cut stone, and the edge between them runs along the joints.
 */
export function layStone(scene: Scene, wall: Wall, standing: Standing): void {
  const { from, left, right, low, high, middle, holes } = wall;
  const next = chances(standing.thing * 3 + 1);
  const facing = facingOf([from(0, 0, 0), from(1, 0, 0), from(1, 0, 1)]);
  for (let row = 0; low + (row + 1) * COURSE <= high; row += 1) {
    const [bottom, top] = [low + row * COURSE, low + (row + 1) * COURSE];
    for (let a = left - (row % 2) * 0.45; a < right; ) {
      const wide = 0.72 + 0.62 * next();
      const [b, c] = [Math.max(left, a), Math.min(right, a + wide)];
      a += wide;
      const inHole = holes.some(([p, q, r, s]) => b < r && c > p && bottom < s && top > q);
      if (c - b < 0.15 || inHole) continue;
      const heart: readonly [number, number] = [(b + c) / 2, (bottom + top) / 2];
      const opens = Math.hypot(heart[0] - middle[0], (heart[1] - middle[1]) * 0.8) + 0.5 * next();
      // The joints belong to the wall and to the cut stone alike.
      const joint = { width: 1.35, facing, sort: 'plain', over: 0.3 } as const;
      if (next() < 0.8)
        inkLine(scene.strokes, [from(b, -0.03, bottom), from(c, -0.03, bottom)], standing, {
          ...joint,
          level: levelOf(COURSE) + 0.5 * next(),
        });
      if (next() < 0.8)
        inkLine(scene.strokes, [from(c, -0.03, top), from(c, -0.03, bottom)], standing, {
          ...joint,
          level: levelOf(COURSE) + 0.6 * next(),
        });
      cutBlock(scene, from, { b, c, bottom, top, opens }, standing, facing, next);
    }
  }
}

interface Block {
  readonly b: number;
  readonly c: number;
  readonly bottom: number;
  readonly top: number;
  /** How far the wall has to have opened, in metres, before this block does. */
  readonly opens: number;
}

/** The inside of one block: its layers, and the shells that lived where it was laid down. */
function cutBlock(
  scene: Scene,
  from: Within,
  { b, c, bottom, top, opens }: Block,
  standing: Standing,
  facing: Place,
  next: () => number,
): void {
  const [wide, tall] = [c - b, top - bottom];
  const [middle, up] = [(b + c) / 2, (bottom + top) / 2];
  const wash = LAYERS[Math.floor(next() * LAYERS.length)] as Wash;
  // It lies so little in front of the wall that it hides no edge of it.
  const heart = from(middle, -0.01, up);
  const { x, z } = { x: from(1, 0, 0), z: from(0, 0, 0) };
  const along: Place = [x[0] - z[0], x[1] - z[1], 0];
  // The mortar is not cut. It stays as thin strips of the wall between the blocks.
  const [aside, above] = [wide / 2 - MORTAR, tall / 2 - MORTAR];
  const corners = (
    [
      [-aside, -above],
      [aside, -above],
      [aside, above],
      [-aside, above],
    ] as const
  ).map(([a, h]): Place => [heart[0] + along[0] * a, heart[1] + along[1] * a, heart[2] + h]);
  // For a block of cut stone the two years hold when it opens, and the way back to its middle is kept with its rise.
  scene.faces.addCut(
    corners,
    heart,
    wash,
    { ...standing, life: [opens, 1e6] },
    { nearer: 0.05, stuff: 'stone' },
  );

  const cut = { life: [opens, 1e6] as const, rise: standing.rise, thing: standing.thing, age: 9 };
  const line = (places: readonly (readonly [number, number])[], width: number, ink: Ink, later = 0) => {
    const [p, q, r] = places.map(([a, h]) => from(middle + a, -0.05, up + h)) as [
      Place,
      Place,
      Place | undefined,
    ];
    inkLine(scene.strokes, r ? [p, q, r] : [p, q], cut, {
      width,
      ink,
      facing,
      sort: 'cut',
      over: 0.4,
      level: 6.4 + later,
    });
  };
  const beds = 2 + Math.floor(3 * next());
  for (let nth = 0; nth < beds; nth += 1) {
    const h = -tall / 2 + (tall * (nth + 0.6 + 0.4 * next())) / (beds + 0.4);
    const ink: Ink = next() < 0.4 ? 'ochre' : next() < 0.5 ? 'rust' : 'grey';
    for (let a = -wide / 2 + 0.03 + 0.1 * next(); a < wide / 2 - 0.12; ) {
      const run = Math.min(wide / 2 - 0.03 - a, 0.16 + 0.5 * next());
      line(
        [
          [a, h],
          [a + run / 2, h + 0.05 * (next() - 0.5)],
          [a + run, h + 0.012 * (next() - 0.5)],
        ],
        1.35,
        ink,
        0.6 * next(),
      );
      a += run + 0.05 + 0.12 * next();
    }
  }
  const kind = next();
  const [cx, cy] = [(next() - 0.5) * wide * 0.5, (next() - 0.5) * tall * 0.3];
  if (kind < 0.13)
    spiral(line, cx, cy, tall * (0.16 + 0.27 * next() ** 2), 6.28 * next(), next() < 0.5 ? 1 : -1);
  else if (kind < 0.24) stem(line, cx, cy, 0.16 + 0.12 * next(), 3.1 * next());
  else if (kind < 0.52)
    for (let nth = 0; nth < 2 + 3 * next(); nth += 1)
      shell(
        line,
        (next() - 0.5) * wide * 0.8,
        (next() - 0.5) * tall * 0.6,
        0.045 + 0.05 * next(),
        6.28 * next(),
      );
  // Grains, close by.
  for (let nth = 0; nth < 14; nth += 1) {
    const [a, h] = [(next() - 0.5) * wide * 0.92, (next() - 0.5) * tall * 0.85];
    line(
      [
        [a, h],
        [a + 0.012 + 0.012 * next(), h + 0.006],
      ],
      1.7,
      next() < 0.5 ? 'rust' : 'black',
      0.9 + 0.8 * next(),
    );
  }
}

type Line = (places: readonly (readonly [number, number])[], width: number, ink: Ink, later?: number) => void;

/** A piece of a sea lily: a stem of small rings. */
function stem(line: Line, x: number, y: number, long: number, turn: number): void {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const place = (a: number, b: number): readonly [number, number] => [
    x + a * cos - b * sin,
    y + a * sin + b * cos,
  ];
  const half = 0.016;
  line([place(-long / 2, half), place(0, half * 1.4), place(long / 2, half)], 1.5, 'black', 0.4);
  line([place(-long / 2, -half), place(0, -half * 0.6), place(long / 2, -half)], 1.7, 'black', 0.4);
  for (let a = -long / 2; a <= long / 2; a += 0.017)
    line([place(a, half), place(a + 0.004, 0), place(a, -half)], 1.1, 'rust', 0.9);
}

/** A shell that is rolled up, with its ribs. */
function spiral(line: Line, x: number, y: number, round: number, start: number, hand: 1 | -1): void {
  const place = (turn: number, share = 1): readonly [number, number] => {
    const far = round * share * (0.16 + 0.84 * (turn / 15.7) ** 1.25);
    return [x + Math.cos(start + hand * turn) * far, y + Math.sin(start + hand * turn) * far];
  };
  const step = 0.785;
  for (let turn = 0; turn < 15.6; turn += step) {
    const [p, q, r] = [place(turn), place(turn + step / 2), place(turn + step)];
    line([p, [2 * q[0] - (p[0] + r[0]) / 2, 2 * q[1] - (p[1] + r[1]) / 2], r], 2, 'black', 0.3);
  }
  for (let turn = 6.4; turn < 15.6; turn += 0.3)
    line([place(turn, 0.98), place(turn + 0.09, 0.72)], 1.2, 'rust', 0.7);
}

/** One half of a small shell, as a fan of ribs under a curve. */
function shell(line: Line, x: number, y: number, round: number, turn: number): void {
  const place = (angle: number, share: number): readonly [number, number] => {
    return [x + Math.cos(turn + angle) * round * share, y + Math.sin(turn + angle) * round * share];
  };
  line([place(-1, 1), place(-0.55, 1.12), place(0, 1.04)], 1.7, 'black', 0.4);
  line([place(0, 1.04), place(0.55, 1.12), place(1, 1)], 1.7, 'black', 0.4);
  line([place(-1, 1), [x, y]], 1.4, 'black', 0.5);
  line([place(1, 1), [x, y]], 1.4, 'black', 0.5);
  for (let angle = -0.66; angle < 0.8; angle += 0.33)
    line([place(angle, 0.95), place(angle, 0.3)], 1, 'rust', 1);
}
