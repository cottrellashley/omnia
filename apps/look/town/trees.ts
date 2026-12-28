import type { Life, Standing, Sure, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import {
  add,
  between,
  type Curve,
  cross,
  long,
  minus,
  type Place,
  partOf,
  times,
  way,
} from '../draw/places.ts';
import type { Scene } from '../draw/solids.ts';
import { levelOf, type Stroke } from '../draw/strokes.ts';

export const LEAVES = {
  sage: [0.84, 0.895, 0.75, 0.9],
  lime: [0.925, 0.935, 0.71, 0.9],
  deep: [0.75, 0.85, 0.76, 0.9],
  gold: [0.98, 0.88, 0.6, 0.9],
} as const satisfies Record<string, Wash>;

export interface Tree {
  /** Where it stands on the ground. */
  readonly foot: Place;
  /** Half of the width of its crown, half of the height of it, and how high the middle of the crown is, in metres. */
  readonly round: number;
  readonly tall: number;
  readonly high: number;
  readonly leaves: Wash;
  readonly life: Life;
  readonly thing: number;
  /** How often its outline is broken into smaller scallops as the eye comes near. */
  readonly depth: number;
  /** Whether other crowns stand all round it. From afar only their edge is drawn whole, so a wood is one mass. */
  readonly isInWood?: boolean;
  readonly sure?: Sure;
}

const RIGHT: Place = [1, 0, 0];
const TOWARD: Place = [0, -Math.SQRT1_2, Math.SQRT1_2];
const FAR = 1e4;
/** The outline starts this far out on the crown, because its scallops bulge outward from there. */
const INSIDE = 0.9;

/** A crown as a ball that is stretched and a little lumpy, laid out round the line of sight. */
interface Crown {
  /**
   * The place at a share of the way from the middle of the crown to its outline, at an angle, on the near or far side.
   */
  place(share: number, angle: number, isNear?: boolean): Place;
  facing(share: number, angle: number, isNear?: boolean): Place;
}

function crownOf({ foot, round, tall, high }: Tree, next: () => number): Crown {
  const middle = add(foot, [0, 0, high]);
  // The outline that the eye sees is a circle round this axis on the ball, before the ball is stretched.
  const axis = way([TOWARD[0] / round, TOWARD[1] / round, TOWARD[2] / tall]);
  const up = cross(axis, RIGHT);
  const [a, b, c] = [6.28 * next(), 6.28 * next(), 6.28 * next()];
  const lump = (angle: number) => {
    return (
      1 + 0.06 * Math.sin(2 * angle + a) + 0.055 * Math.sin(3 * angle + b) + 0.035 * Math.sin(5 * angle + c)
    );
  };
  const onBall = (share: number, angle: number, isNear: boolean): Place => {
    const rest = Math.sqrt(Math.max(0, 1 - share * share)) * (isNear ? 1 : -1);
    const flat = add(times(RIGHT, share * Math.cos(angle)), times(up, share * Math.sin(angle)));
    return add(flat, times(axis, rest));
  };
  return {
    place(share, angle, isNear = true) {
      const [x, y, z] = times(onBall(share, angle, isNear), lump(angle));
      return add(middle, [x * round, y * round, z * tall]);
    },
    facing(share, angle, isNear = true) {
      const [x, y, z] = onBall(share, angle, isNear);
      return way([x / round, y / round, z / tall]);
    },
  };
}

export function plant(scene: Scene, tree: Tree): void {
  const { foot, round, tall, high, life, thing, sure } = tree;
  const next = chances(thing * 977);
  const crown = crownOf(tree, next);
  const standing: Standing = { life, thing, rise: [foot[2] - 1, high + tall + 1], ...(sure && { sure }) };
  layCrown(scene, tree, crown, standing);
  outline(scene, tree, crown, standing, next);
  leaf(scene, tree, crown, standing, next);
  if (tree.depth < 2) return;
  // The stem is seen only where the crown does not hide it.
  const thick = 0.05 * round + 0.04;
  for (const [side, width] of [
    [-1, 1.8],
    [1, 2.4],
  ] as const) {
    const aside = side * thick;
    const length = high - tall * 0.6;
    scene.strokes.add({
      ...{
        ...standing,
        from: add(foot, [aside, 0, 0]),
        to: add(foot, [aside * 0.8, 0, length]),
        width,
        over: 0.3,
      },
      ...{ level: levelOf(side < 0 ? thick * 6 : length), facing: [side * 0.7, -0.7, 0] },
    });
  }
}

/** The ball of the crown, for its wash and its shadow. */
function layCrown({ faces }: Scene, tree: Tree, crown: Crown, standing: Standing): void {
  // The outline hides that the ball has corners, so it needs few of them.
  const isFine = tree.depth > 1;
  const [around, rings] = isFine ? [12, 3] : [8, 2];
  // The crown has its full size before the first stroke of its outline is drawn.
  const size = Math.min(tree.round, tree.tall);
  const manner = { stuff: 'leaves', level: Math.max(0, firstArc(size) - 0.85), size: 2 * size } as const;
  const ring = (share: number, isNear: boolean) => {
    return Array.from({ length: around }, (_, nth) => {
      const angle = (nth / around) * 2 * Math.PI;
      const away = [(1 - share) * tree.round, FAR, FAR, FAR];
      return faces.corner(
        crown.place(share, angle, isNear),
        crown.facing(share, angle, isNear),
        tree.leaves,
        standing,
        manner,
        away,
      );
    });
  };
  const shares = Array.from({ length: rings }, (_, nth) => Math.sin(((nth + 1) / rings) * (Math.PI / 2)));
  const middle = (isNear: boolean) => {
    const away = [tree.round, FAR, FAR, FAR];
    return faces.corner(
      crown.place(0, 0, isNear),
      crown.facing(0, 0, isNear),
      tree.leaves,
      standing,
      manner,
      away,
    );
  };
  // Of a small bush only the side toward the eye is laid. The far side of a tree is a plain cone, for its shadow.
  for (const isNear of isFine ? [true, false] : [true]) {
    const heart = middle(isNear);
    const rows = (isNear ? shares : [1]).map((share) => ring(share, isNear));
    for (const [at, row] of rows.entries()) {
      for (let nth = 0; nth < around; nth += 1) {
        const after = (nth + 1) % around;
        const [a, b] = (isNear ? [row[nth], row[after]] : [row[after], row[nth]]) as [number, number];
        const inner = rows[at - 1];
        if (inner === undefined) faces.join(heart, a, b);
        else faces.join(inner[nth] as number, a, b, inner[nth] as number, b, inner[after] as number);
      }
    }
  }
}

/** The level at which the four arcs of a crown begin. */
function firstArc(round: number): number {
  return Math.max(0, levelOf(1.72 * INSIDE * round) - 0.35);
}

/** The outline: four plain arcs, which break into scallops that bulge out of them, and those into smaller ones. */
function outline({ strokes }: Scene, tree: Tree, crown: Crown, standing: Standing, next: () => number): void {
  const { round, tall } = tree;
  const start = 6.28 * next();
  const middle = add(tree.foot, [0, 0, tree.high]);
  const base = { ...standing, width: tree.isInWood ? 2 : 2.5, over: 0.5 } as const;
  // Inside a wood the first arcs are drawn as a hill is: hardly at all toward the lamp, and boldly away from it. Many
  // crowns have none until the eye is closer, so from afar a wood is mostly wash.
  const waits = tree.isInWood && next() < 0.6 ? 0.5 + 0.5 * next() : 0;
  const first = tree.isInWood ? ({ width: 1.3, sort: 'hill' } as const) : {};
  const bulge = (arc: Curve, level: number, left: number, out?: Stroke['out']) => {
    const [from, bend, to] = arc;
    const length = long(minus(to, from));
    const facing = way(minus(between(from, to, 0.5), middle));
    // Its scallops take its place all at once, so the outline never has a hole. The chip counts this in sixteenths.
    const retires = Math.ceil(16 * Math.max(levelOf((length / 3) * 1.15), level + 0.8)) / 16;
    strokes.add({
      ...{ ...base, from, bend, to, facing, level },
      ...(out ? { out } : { ...first, joined: [true, true] as const }),
      ...(left > 0 && { retires }),
    });
    if (left === 0) return;
    // Three scallops lie on the arc to begin with, one after the other, and then each bulges out of it.
    const cuts = [0, 0.3 + 0.08 * next(), 0.63 + 0.08 * next(), 1];
    for (let nth = 0; nth < 3; nth += 1) {
      const [s, t] = [cuts[nth], cuts[nth + 1]] as [number, number];
      const [p, flat, q] = partOf(arc, s, t);
      const outward = way(minus(between(p, q, 0.5), middle));
      const own = add(flat, times(outward, long(minus(q, p)) * (0.42 + 0.22 * next())));
      bulge([p, own, q], retires, left - 1, [[0, 0, 0], minus(flat, own), [0, 0, 0]]);
    }
  };
  const begins = waits + firstArc(Math.min(round, tall));
  for (let nth = 0; nth < 4; nth += 1) {
    const [a, b] = [start + (nth * Math.PI) / 2, start + ((nth + 1) * Math.PI) / 2];
    const [from, half, to] = [
      crown.place(INSIDE, a),
      crown.place(INSIDE, (a + b) / 2),
      crown.place(INSIDE, b),
    ];
    bulge([from, minus(times(half, 2), between(from, to, 0.5)), to], begins, tree.depth);
  }
}

/** Small curves on the crown: many where it lies in shade, and a few where the light is. */
function leaf({ strokes }: Scene, tree: Tree, crown: Crown, standing: Standing, next: () => number): void {
  const { round, tall } = tree;
  const size = Math.sqrt(round * tall);
  const layers = [
    { count: tree.depth > 1 ? 9 : 4, long: size * 0.42, width: 1.7 },
    { count: 16, long: size * 0.24, width: 1.5 },
    { count: 44, long: size * 0.13, width: 1.4 },
    { count: 110, long: size * 0.07, width: 1.3 },
  ].slice(0, Math.max(1, tree.depth > 1 ? tree.depth + 1 : 1));
  for (const { count, long: length, width } of layers) {
    for (let nth = 0; nth < count; nth += 1) {
      // Spread evenly over the crown, as the seeds of a sunflower lie.
      const share = 0.93 * Math.sqrt((nth + 0.3 + 0.6 * next()) / count);
      const angle = nth * 2.39996 + 0.5 * next();
      const reach = length / (size * Math.max(0.25, share));
      const [a, b] = [angle - reach / 2, angle + reach / 2];
      const [from, to] = [crown.place(share, a), crown.place(share, b)];
      const flat = crown.place(Math.min(0.99, share + (0.5 * length) / size), angle);
      const isPlain = nth % 7 === 3;
      strokes.add({
        ...{ ...standing, from, bend: flat, to, width: width * (0.85 + 0.4 * next()), over: 0.45 },
        ...{ level: levelOf(length * 0.9) + 0.5 * next(), facing: crown.facing(share, angle) },
        ...{ sort: isPlain ? 'plain' : 'shade', ink: next() < 0.55 ? 'black' : 'green' },
      });
    }
  }
}
