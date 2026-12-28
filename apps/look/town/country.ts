import type { Life, Standing, Wash } from '../draw/faces.ts';
import { chances } from '../draw/packing.ts';
import { add, between, long, minus, type Place, times, way, within } from '../draw/places.ts';
import { addSolid, inkLine, type Scene } from '../draw/solids.ts';
import { levelOfRow } from '../draw/strokes.ts';
import { spire } from './church.ts';
import { buildHouse } from './houses.ts';
import { ALWAYS, heightAt, inkHills, onLand, riverAt, riverHalf } from './land.ts';
import { avenue, fromBridge, layRoads, roadsNear, type Spot } from './roads.ts';
import { LEAVES, plant, type Tree } from './trees.ts';

const FOREVER = 1e6;

const CROPS: readonly { readonly wash: Wash; readonly pen: 'ochre' | 'green' | 'grey' }[] = [
  { wash: [0.99, 0.905, 0.68, 0.8], pen: 'ochre' },
  { wash: [0.985, 0.945, 0.81, 0.8], pen: 'ochre' },
  { wash: [0.905, 0.94, 0.81, 0.8], pen: 'green' },
  { wash: [0.945, 0.962, 0.885, 0.8], pen: 'green' },
  { wash: [0.97, 0.93, 0.87, 0.8], pen: 'grey' },
  { wash: [0.99, 0.985, 0.96, 0.5], pen: 'grey' },
  { wash: [0.99, 0.985, 0.96, 0.5], pen: 'ochre' },
];

/** A place in the country, by how far along the river it lies and how far from its bank. */
function away(p: number, o: number, side: number): Spot {
  return [p + side * 0.45 * o, riverAt(p) + side * (riverHalf(p) + 0.9 * o)];
}

/** Whether a place belongs to the town, where no field may lie. */
function isTown(spot: Spot): boolean {
  const [u, v] = fromBridge(spot);
  return u > -178 && u < 186 && v > -36 && v < 142;
}

/** Fields in long strips, with a hedge round some of them. Gives back a test of whether a place lies in a field. */
function layFields(scene: Scene): (x: number, y: number) => boolean {
  const next = chances(97);
  const fields: (readonly Spot[])[] = [];
  for (const side of [1, -1]) {
    let near = side > 0 ? 24 : 16;
    while (near < 1500) {
      const deep = 86 + 70 * next() + near * 0.05;
      let p = -1900 + 90 * next();
      while (p < 1900) {
        const wide = 95 + 95 * next();
        const corners: readonly Spot[] = [
          away(p, near, side),
          away(p + wide, near, side),
          away(p + wide, near + deep, side),
          away(p, near + deep, side),
        ];
        const middle = away(p + wide / 2, near + deep / 2, side);
        const isSteep =
          heightAt(...middle) > 34 ||
          long(minus(onLand(...(corners[0] as Spot)), onLand(...(corners[2] as Spot)))) < 1;
        const isInTown = [...corners, middle].some(isTown);
        const isOut = Math.abs(middle[0]) > 1950 || Math.abs(middle[1]) > 1650;
        if (!isSteep && !isInTown && !isOut && next() < 0.8) {
          field(scene, { p: p + 4, near: near + 4, wide: wide - 8, deep: deep - 8, side }, next);
          fields.push(side > 0 ? corners : [...corners].reverse());
        } else if (!isInTown && !isOut && next() < 0.4) {
          lonelyTree(scene, middle, next);
        }
        p += wide;
      }
      near += deep + 6;
    }
  }
  return (x, y) => fields.some((corners) => isWithin(corners, x, y));
}

/** Whether a place lies in a shape without hollows, whose corners go round it against the clock. */
function isWithin(corners: readonly Spot[], x: number, y: number): boolean {
  return corners.every(([ax, ay], nth) => {
    const [bx, by] = corners[(nth + 1) % corners.length] as Spot;
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
  });
}

interface Field {
  readonly p: number;
  readonly near: number;
  readonly wide: number;
  readonly deep: number;
  readonly side: number;
}

/** The number of the first thing outside the town. Each thing has a number of its own. */
const FIRST = 20000;
let thing = FIRST;

/** Lays everything that lies round the town: roads, hills, fields, woods, villages and a mill. */
export function buildCountry(scene: Scene): void {
  thing = FIRST;
  layRoads(scene);
  plantAvenue(scene);
  inkHills(scene.strokes, layFields(scene));
  plantWoods(scene);
  buildVillages(scene);
  buildMill(scene);
}

function field(scene: Scene, { p, near, wide, deep, side }: Field, next: () => number): void {
  // The land was cleared bit by bit, first round the town.
  const [x, y] = away(p, near, side);
  const born = 1040 + 0.3 * Math.hypot(x, y) + 190 * next();
  const life: Life = [born, FOREVER];
  const standing: Standing = { life, rise: [-1000, 2000], thing: 3 };
  const strips = 2 + Math.floor(4 * next());
  const isAlong = next() < 0.5;
  const spot = (a: number, b: number): Spot => {
    return isAlong ? away(p + b * wide, near + a * deep, side) : away(p + a * wide, near + b * deep, side);
  };
  const length = isAlong ? wide : deep;
  const across = isAlong ? deep : wide;
  const pieces = Math.max(2, Math.round(length / 34));
  for (let strip = 0; strip < strips; strip += 1) {
    const { wash, pen } = CROPS[Math.floor(next() * CROPS.length)] as (typeof CROPS)[number];
    const [a, b] = [strip / strips, (strip + 1) / strips - 0.012];
    // The brush was fuller at one end of the strip than at the other.
    const [full, empty] = [0.55 + 0.6 * next(), 0.25 + 0.6 * next()];
    for (let nth = 0; nth < pieces; nth += 1) {
      const [s, t] = [nth / pieces, (nth + 1) / pieces];
      const corners = [spot(a, s), spot(b, s), spot(b, t), spot(a, t)].map(([px, py]) => onLand(px, py));
      const isTurned = side > 0 === isAlong;
      const laid = (share: number): Wash => [
        wash[0],
        wash[1],
        wash[2],
        wash[3] * (full + (empty - full) * share),
      ];
      const washes = [laid(s), laid(s), laid(t), laid(t)];
      const manner = { nearer: 2.5, stuff: 'ground' } as const;
      const rimmed = [nth === 0, true, nth === pieces - 1, true];
      if (!isTurned) scene.faces.add(corners, wash, standing, { ...manner, rimmed, washes });
      else {
        const turned = [nth === pieces - 1, true, nth === 0, true];
        scene.faces.add([...corners].reverse(), wash, standing, {
          ...manner,
          rimmed: turned,
          washes: [...washes].reverse(),
        });
      }
    }
    // Furrows run the length of the strip, and are broken off here and there. A road that cuts the field cuts them too.
    const roads = roadsNear(spot(0.5, 0.5), Math.hypot(wide, deep) / 2);
    const apart = 3.4;
    const rows = Math.floor(((b - a) * across) / apart);
    for (let row = 1; row < rows; row += 1) {
      const at = a + ((b - a) * row) / rows;
      const isFree = (share: number) => roadsNear(spot(at, share), 0.4, roads).length === 0;
      let from = 0.03 * next();
      while (from < 0.95) {
        const to = Math.min(0.985, from + 0.2 + 0.7 * next());
        const asides = [next(), next(), next()].map((chance) => 0.004 * (chance - 0.5));
        const level = levelOfRow(row, apart) + 0.5 * next();
        for (const [s, t] of roads.length === 0 ? [[from, to] as const] : freeParts(from, to, isFree)) {
          const [start, middle, end] = [s, (s + t) / 2, t].map((share, nth) => {
            const [px, py] = spot(at + (asides[nth] ?? 0), share);
            return onLand(px, py);
          }) as [Place, Place, Place];
          const bend = minus(times(middle, 2), between(start, end, 0.5));
          const pull = { width: 1.25, ink: pen, sort: 'plain', over: 4, level } as const;
          inkLine(scene.strokes, [start, bend, end], standing, pull);
        }
        from = to + 0.03 + 0.12 * next();
      }
    }
  }
  if (next() < 0.55) hedge(scene, [spot(0, -0.02), spot(0, 1.02)], life, next);
  if (next() < 0.4) hedge(scene, [spot(-0.01, 0), spot(1.01, 0)], life, next);
  if (next() < 0.35) lonelyTree(scene, spot(next() < 0.5 ? -0.02 : 1.02, next()), next);
}

/**
 * The parts of a line that are free, from one share of its length to another. Parts too short for a stroke are left
 * out.
 */
function freeParts(
  from: number,
  to: number,
  isFree: (share: number) => boolean,
): readonly (readonly [number, number])[] {
  const step = 0.02;
  const parts: [number, number][] = [];
  let begin: number | undefined;
  for (let at = from; at <= to; at += step) {
    if (isFree(at)) begin ??= at;
    if (begin === undefined || (isFree(at) && at + step <= to)) continue;
    const end = isFree(at) ? to : at - step;
    if (end - begin > step) parts.push([begin, end]);
    begin = undefined;
  }
  return parts;
}

/** Bushes that have grown into each other in a line, with a gap here and a tree there. */
function hedge(scene: Scene, [from, to]: readonly [Spot, Spot], life: Life, next: () => number): void {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  for (let at = 2 * next(); at < length; ) {
    // A clump of a few bushes, large ones and small ones.
    const clump = 2 + Math.floor(5 * next());
    for (let nth = 0; nth < clump && at < length; nth += 1) {
      const share = at / length;
      const aside = 1.6 * (next() - 0.5);
      const spot: Spot = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share + aside];
      const isTree = next() < 0.08;
      const round = isTree ? 3 + 2.2 * next() : 1.8 + 2 * next();
      if (!isTown(spot)) grow(scene, spot, round, life, isTree ? 2 : 1, next);
      at += round * (1.25 + 0.9 * next());
    }
    at += next() < 0.4 ? 4 + 16 * next() : 0.5;
  }
}

const { sage, deep, lime } = LEAVES;
/** The colours of a tree that stands alone, and of the trees of a wood, which are more alike. */
const ALONE = [sage, deep, lime, sage];
const IN_WOOD = [sage, sage, deep, sage, deep, sage, lime, sage];

function grow(
  scene: Scene,
  [x, y]: Spot,
  round: number,
  life: Life,
  depth: number,
  next: () => number,
  wood: Pick<Tree, 'isInWood'> & { readonly colours?: readonly Wash[] } = {},
): void {
  const { colours = ALONE, ...rest } = wood;
  const [tall, leaves] = [round * (1 + 0.15 * next()), colours[Math.floor(next() * colours.length)] ?? sage];
  if (roadsNear([x, y], round).length > 0) return;
  plant(scene, { foot: onLand(x, y), round, tall, high: round * 1.55, life, thing, depth, leaves, ...rest });
  thing += 1;
}

function lonelyTree(scene: Scene, spot: Spot, next: () => number): void {
  grow(scene, spot, 3.4 + 2.6 * next(), [1100 + 500 * next(), FOREVER], 2, next);
}

/**
 * Woods on the heights. The crowns stand so close that they hide each other, and one sees a mass with a scalloped edge.
 */
function plantWoods(scene: Scene): void {
  const next = chances(131);
  const woods = [
    { x: 300, y: 1210, wide: 400, deep: 150 },
    { x: -660, y: 880, wide: 280, deep: 120 },
    { x: 1230, y: 770, wide: 250, deep: 170 },
    { x: -1480, y: -250, wide: 270, deep: 170 },
    { x: 430, y: -880, wide: 320, deep: 100 },
    { x: 1480, y: -1130, wide: 250, deep: 140 },
    { x: -520, y: -760, wide: 140, deep: 70 },
    { x: -1250, y: 420, wide: 160, deep: 80 },
    { x: 620, y: 420, wide: 110, deep: 52 },
    { x: -190, y: 640, wide: 90, deep: 40 },
  ] as const;
  for (const { x, y, wide, deep } of woods) {
    const lump = [6.28 * next(), 6.28 * next()] as const;
    const step = 17;
    for (let row = -Math.ceil(deep / 12); row <= deep / 12; row += 1) {
      for (let nth = -Math.ceil(wide / step); nth <= wide / step; nth += 1) {
        const [a, b] = [
          (nth + 0.5 * (row & 1) + 0.7 * (next() - 0.5)) * step,
          (row + 0.6 * (next() - 0.5)) * 12,
        ];
        const turn = Math.atan2(b / deep, a / wide);
        const edge = 1 + 0.16 * Math.sin(3 * turn + lump[0]) + 0.1 * Math.sin(5 * turn + lump[1]);
        const out = Math.hypot(a / wide, b / deep);
        if (out > edge) continue;
        const spot: Spot = [x + a, y + b];
        if (Math.abs(spot[1] - riverAt(spot[0])) < 60) continue;
        // The last crown before the open land is drawn whole. How far it is to there differs along a long wood.
        const toEdge = (edge - out) * Math.hypot(wide * Math.cos(turn), deep * Math.sin(turn));
        const isInWood = toEdge > 15 && roadsNear(spot, 18).length === 0;
        grow(scene, spot, 8.5 + 5 * next(), ALWAYS.life, 1, next, { isInWood, colours: IN_WOOD });
      }
    }
  }
}

/** Tall trees along the road from the south. */
function plantAvenue(scene: Scene): void {
  const next = chances(7);
  for (const [x, y] of avenue()) {
    plant(scene, {
      ...{ foot: onLand(x, y), round: 1.7, tall: 7 + 2 * next(), high: 8.6 },
      ...{ leaves: LEAVES.deep, life: [1610, FOREVER], thing, depth: 2 },
    });
    thing += 1;
  }
}

/** Villages in the distance, each round a small church. */
function buildVillages(scene: Scene): void {
  const next = chances(211);
  for (const { x, y, count, born } of [
    { x: -930, y: 505, count: 13, born: 1190 },
    { x: 900, y: -240, count: 15, born: 1170 },
    { x: 30, y: -640, count: 9, born: 1240 },
    { x: 380, y: 720, count: 8, born: 1310 },
  ]) {
    for (let nth = 0; nth < count; nth += 1) {
      const [turn, far] = [nth * 2.39996 + next(), 16 + 13 * Math.sqrt(nth)];
      const corner = onLand(x + Math.cos(turn) * far * 1.5, y + Math.sin(turn) * far);
      const lean = 0.5 * (next() - 0.5) + (next() < 0.5 ? 0 : 1.2);
      buildHouse(scene, {
        ...{
          corner,
          along: [Math.cos(lean), -Math.sin(lean), 0],
          wide: 8 + 4 * next(),
          deep: 6.5 + 2 * next(),
        },
        ...{
          walls: 3.2,
          roof: 4.4,
          shape: next() < 0.7 ? 'eaves' : 'hipped',
          roofed: next() < 0.5 ? 'thatch' : 'tile',
        },
        ...{ painted: 'white', storeys: 1, life: [born + 25 * nth, FOREVER], thing, chimneys: 1 },
      });
      thing += 1;
    }
    chapel(scene, onLand(x, y), born + 30);
    for (let nth = 0; nth < count; nth += 1) {
      const [turn, far] = [6.28 * next(), 14 + 46 * next()];
      grow(
        scene,
        [x + Math.cos(turn) * far * 1.5, y + Math.sin(turn) * far],
        2.4 + 2.6 * next(),
        [born + 100, FOREVER],
        1,
        next,
      );
    }
  }
}

function chapel(scene: Scene, corner: Place, born: number): void {
  const at = within(corner, [1, 0, 0]);
  const standing: Standing = { life: [born, FOREVER], rise: [corner[2] - 1, 26], thing };
  thing += 1;
  const stone: Wash = [0.98, 0.965, 0.93, 0.7];
  const [wide, deep, walls, top] = [12, 6.5, 5, 9];
  addSolid(
    scene,
    [
      { corners: [at(0, 0, 0), at(wide, 0, 0), at(wide, 0, walls), at(0, 0, walls)], wash: stone },
      {
        corners: [
          at(-0.4, -0.4, walls - 0.4),
          at(wide, -0.4, walls - 0.4),
          at(wide, deep / 2, top),
          at(-0.4, deep / 2, top),
        ],
        wash: [0.94, 0.72, 0.6, 0.9],
      },
      {
        corners: [at(wide, deep, walls), at(0, deep, walls), at(0, deep / 2, top), at(wide, deep / 2, top)],
        wash: [0.94, 0.72, 0.6, 0.9],
      },
      { corners: [at(-4.4, 0, 0), at(0, 0, 0), at(0, 0, 13), at(-4.4, 0, 13)], wash: stone },
      { corners: [at(0, 0, 0), at(0, 4.4, 0), at(0, 4.4, 13), at(0, 0, 13)], wash: stone },
      { corners: [at(0, 4.4, 0), at(-4.4, 4.4, 0), at(-4.4, 4.4, 13), at(0, 4.4, 13)], wash: stone },
    ],
    standing,
    { outline: 3, crease: 2.4 },
  );
  spire(scene, at, [-2.2, 2.2, 13], 2.4, 9.5, standing, () => 1, [0.72, 0.8, 0.88, 0.95]);
}

/** A mill on its hill, with four sails. */
function buildMill(scene: Scene): void {
  const foot = onLand(-430, 330);
  const standing: Standing = { life: [1572, FOREVER], rise: [foot[2] - 1, 24], thing };
  thing += 1;
  const sides = 8;
  const ring = (nth: number, round: number, up: number): Place => {
    const turn = ((nth + 0.5) / sides) * 2 * Math.PI;
    return add(foot, [Math.sin(turn) * round, -Math.cos(turn) * round, up]);
  };
  const body = Array.from({ length: sides }, (_, nth) => ({
    corners: [ring(nth, 4.2, 0), ring(nth + 1, 4.2, 0), ring(nth + 1, 2.9, 10.5), ring(nth, 2.9, 10.5)],
    wash: [0.985, 0.95, 0.86, 0.8] as const,
  }));
  addSolid(scene, body, standing, { outline: 3.2, crease: 1.4, roofed: foot[2] + 10.5 });
  spire(scene, within(foot, [1, 0, 0]), [0, 0, 10.5], 3.1, 3.4, standing, () => 1, [0.8, 0.6, 0.48, 0.95]);
  const hub = add(foot, [-0.9, -3.9, 11.6]);
  const [across, up] = [way([1, -0.24, 0]), [0, 0, 1] as Place];
  for (let sail = 0; sail < 4; sail += 1) {
    const turn = 0.5 + (sail * Math.PI) / 2;
    const out = add(times(across, Math.cos(turn)), times(up, Math.sin(turn)));
    const aside = add(times(across, -Math.sin(turn)), times(up, Math.cos(turn)));
    const place = (far: number, wide: number) => add(hub, add(times(out, far), times(aside, wide)));
    const cloth = [place(1.8, 0), place(8.6, 0), place(8.6, 1.7), place(1.8, 1.7)];
    for (const side of [cloth, [...cloth].reverse()])
      scene.faces.add(side, [0.99, 0.965, 0.9, 0.8], standing);
    inkLine(scene.strokes, [hub, place(9, 0)], standing, { width: 2.8, sort: 'plain' });
    inkLine(scene.strokes, [place(1.8, 1.7), place(8.6, 1.7)], standing, { width: 1.8, sort: 'plain' });
    for (let far = 1.8; far <= 8.7; far += 0.85) {
      inkLine(scene.strokes, [place(far, 0), place(far, 1.7)], standing, { width: 1.2, sort: 'plain' });
    }
  }
}
