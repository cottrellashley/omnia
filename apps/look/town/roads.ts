import type { Life, Standing } from '../draw/faces.ts';
import { between, type Curve, long, minus, type Place, partOf, way } from '../draw/places.ts';
import type { Scene } from '../draw/solids.ts';
import type { Stroke } from '../draw/strokes.ts';
import { curvesThrough, onLand } from './land.ts';
import { inTown } from './lots.ts';

const FOREVER = 1e6;
/** The year in which the bridge was built, and the way up from it. */
export const BRIDGED = 1190;
export type Spot = readonly [number, number];

/** How far a place lies along the river from the bridge, and how far inland. */
export function fromBridge([x, y]: Spot): Spot {
  return [0.866 * x - 0.5 * y, 0.5 * x + 0.866 * y - 18];
}

/** Whether a place lies among the houses of the town. */
function isAmongHouses(spot: Spot): boolean {
  const [u, v] = fromBridge(spot);
  return Math.abs(u) < 108 && v > 0 && v < 104;
}

function upTown(u: number, v: number): Spot {
  const [x, y] = inTown(u, v);
  return [x, y];
}

/** A place on the long street, which all roads into the town lead to. */
function street(u: number): Spot {
  return upTown(u, 47.5);
}

interface Road {
  /** The places that it goes through, on one gentle line. */
  readonly middle: readonly Place[];
  readonly wide: number;
  readonly born: number;
  /** Whether it runs among the houses of the town. */
  readonly isStreet?: boolean;
}

/** The roads out of the town. The first comes from the south, over the bridge. */
const ROADS: readonly Road[] = [
  {
    spots: [
      [-7.7, -13.3],
      [-13, -22.5],
      [-24, -46],
      [-58, -96],
      [-90, -190],
      [-60, -330],
      [20, -470],
      [40, -640],
      [-60, -860],
      [-120, -1200],
      [-60, -1700],
    ],
    wide: 5.5,
    born: 1150,
  },
  {
    spots: [
      street(0),
      street(-60),
      street(-112),
      [-150, 160],
      [-250, 176],
      [-390, 206],
      [-560, 330],
      [-760, 420],
      [-990, 470],
      [-1300, 560],
      [-1700, 640],
      [-2100, 610],
    ],
    wide: 5,
    born: 1180,
  },
  {
    spots: [
      street(0),
      street(60),
      street(108),
      [200, -26],
      [330, -60],
      [480, -130],
      [660, -190],
      [880, -210],
      [1120, -180],
      [1400, -60],
      [1760, 90],
      [2150, 170],
    ],
    wide: 5,
    born: 1200,
  },
  {
    spots: [
      [7.7, 13.3],
      upTown(0, 47),
      upTown(7, 56.5),
      upTown(24, 61.5),
      upTown(37.5, 68.5),
      upTown(43, 80),
      upTown(50, 100),
      upTown(58, 118),
      [130, 220],
      [120, 330],
      [190, 450],
      [330, 560],
      [360, 700],
      [270, 860],
      [330, 1010],
      [560, 1180],
      [700, 1500],
    ],
    wide: 4.2,
    born: 1230,
  },
  {
    // It begins in the middle of the road from the south.
    spots: [
      [-82, -196],
      [-240, -250],
      [-460, -260],
      [-700, -200],
      [-980, -190],
      [-1240, -80],
      [-1700, -20],
    ],
    wide: 3.8,
    born: 1260,
  },
].flatMap(({ spots, wide, born }): Road[] => {
  const line = smooth(spots.map(([x = 0, y = 0]) => [x, y, 0]));
  const [first, rest] = split(line, isAmongHouses);
  if (first.length > 1)
    return [
      { middle: first, wide, born, isStreet: true },
      { middle: rest, wide, born },
    ];
  // The way up from the bridge is as old as the bridge. Where it goes on past the long street it is younger.
  const [up, on] = split(line, (spot) => fromBridge(spot)[1] < 45.4 && spot[0] < 40 && spot[1] > 0);
  if (up.length > 1)
    return [
      { middle: up, wide, born: BRIDGED },
      { middle: on, wide, born },
    ];
  return [{ middle: line, wide, born }];
});

/** Many places on one gentle line through a few. */
function smooth(places: readonly Place[]): readonly Place[] {
  return curvesThrough(places).flatMap((curve, nth) => {
    const [from, , to] = curve;
    const steps = Math.max(4, Math.round(long(minus(to, from)) / 14));
    const line = Array.from({ length: steps }, (_, step) => partOf(curve, 0, (step + 1) / steps)[2]);
    return nth === 0 ? [from, ...line] : line;
  });
}

/** The two parts of a line, on either side of the place where it leaves what a test holds for. Both have that place. */
function split(
  line: readonly Place[],
  isInside: (spot: Spot) => boolean,
): readonly [readonly Place[], readonly Place[]] {
  const out = line.findIndex(([x, y]) => !isInside([x, y]));
  if (out < 1) return [[], line];
  const [last, first] = [line[out - 1], line[out]] as [Place, Place];
  let [inside, outside] = [0, 1];
  for (let step = 0; step < 12; step += 1) {
    const share = (inside + outside) / 2;
    const [x, y] = between(last, first, share);
    if (isInside([x, y])) inside = share;
    else outside = share;
  }
  const gate = between(last, first, outside);
  return [
    [...line.slice(0, out), gate],
    [gate, ...line.slice(out)],
  ];
}

/** A short straight piece of a road. */
interface Stretch {
  readonly from: Place;
  readonly to: Place;
  readonly road: Road;
  /** Whether the road begins with it, and whether it ends with it. */
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

const STRETCHES: readonly Stretch[] = ROADS.flatMap((road): Stretch[] => {
  const count = road.middle.length - 1;
  return road.middle.slice(1).map((to, nth) => {
    return { from: road.middle[nth] as Place, to, road, isFirst: nth === 0, isLast: nth === count - 1 };
  });
});

/** No stretch is longer than this, in metres. */
const LONGEST = Math.max(...STRETCHES.map(({ from, to }) => long(minus(to, from))));

/** The stretches of road that come closer to a place than so many metres. */
export function roadsNear([x, y]: Spot, metres: number, roads = STRETCHES): readonly Stretch[] {
  return roads.filter(({ from: [ax, ay], to: [bx, by], road }) => {
    // Nearly all stretches are far away, and this is asked for each tree and each field.
    const far = LONGEST + metres + road.wide;
    if (Math.abs(x - ax) > far || Math.abs(y - ay) > far) return false;
    const [runX, runY] = [bx - ax, by - ay];
    const along = ((x - ax) * runX + (y - ay) * runY) / Math.max(1e-9, runX * runX + runY * runY);
    const share = Math.max(0, Math.min(1, along));
    return Math.hypot(x - ax - share * runX, y - ay - share * runY) < metres + road.wide / 2 + 0.6;
  });
}

/** Whether a spot lies between the two sides of a stretch of road. */
function isOn({ from, to, road, isFirst, isLast }: Stretch, [x, y]: Spot): boolean {
  const [runX, runY] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(runX, runY);
  const along = ((x - from[0]) * runX + (y - from[1]) * runY) / length ** 2;
  // Where the road bends, two stretches leave a small wedge between them.
  if (along < (isFirst ? 0 : -0.1) || along > (isLast ? 1 : 1.1)) return false;
  return Math.abs((x - from[0]) * runY - (y - from[1]) * runX) / length < road.wide / 2 - 0.05;
}

interface Piece {
  readonly start: number;
  readonly end: number;
  /** From this year on another road comes in here, and the side of this one is open. */
  readonly until: number;
}

/** Cuts one side of a road where another road comes in. The shares go along the curve. */
function piecesOf(curve: Curve, road: Road): readonly Piece[] {
  const [x, y] = curve[1];
  const others = roadsNear([x, y], 20).filter((stretch) => stretch.road !== road);
  if (others.length === 0) return [{ start: 0, end: 1, until: FOREVER }];
  const openFrom = (share: number) => {
    const [a, b] = partOf(curve, 0, share)[2];
    return others
      .filter((stretch) => isOn(stretch, [a, b]))
      .reduce((least, { road: { born } }) => Math.min(least, born), FOREVER);
  };
  const steps = 100;
  const pieces: Piece[] = [];
  for (let step = 0; step < steps; step += 1) {
    const [start, end] = [step / steps, (step + 1) / steps];
    const until = openFrom((start + end) / 2);
    const last = pieces.at(-1);
    if (last?.until === until) pieces[pieces.length - 1] = { ...last, end };
    else pieces.push({ start, end, until });
  }
  return pieces;
}

/**
 * How far a road lies in front of the land, in metres. The town stands on level ground, so there it is little, and
 * people stand on the road and not in it. On the hills the land is laid in large pieces, and a road can lie a little
 * under them.
 */
function inFront([x, y]: Place): number {
  const [u, v] = fromBridge([x, y]);
  return Math.abs(u) < 112 && v > -4 && v < 108 ? 0.4 : 4;
}

type Pen = Pick<Stroke, 'width' | 'level'>;
const FIRST_SIDE: Pen = { width: 1.5, level: 0 };
/**
 * From afar a road is one stroke. Where its sides are four pixels apart, the second begins to draw away from the first.
 */
const SECOND_SIDE: Pen = { width: 1.9, level: 1 };

/** Draws one side of a road. It can come out of the other side, told by how far off each of its places lies there. */
function inkSide(scene: Scene, road: Road, side: readonly Place[], pen: Pen, off?: readonly Place[]): void {
  const offs = off && curvesThrough(off);
  for (const [nth, curve] of curvesThrough(side).entries()) {
    const [u] = fromBridge([curve[1][0], curve[1][1]]);
    // Houses come to stand along the street, first those near the bridge, and then it needs no stroke.
    const built = road.isStreet ? 1228 + 1.5 * Math.abs(u) : FOREVER;
    for (const { start, end, until } of piecesOf(curve, road)) {
      const life: Life = [road.born, Math.min(built, until)];
      const [from, bend, to] = partOf(curve, start, end);
      // Where three roads meet, a crumb of a side can be left between two of them.
      if (life[1] <= life[0] || long(minus(to, from)) < 1) continue;
      const out = offs?.[nth];
      scene.strokes.add({
        ...pen,
        ...{ life, rise: [-1000, 2000], thing: 4, sort: 'plain', from, bend, to },
        over: 1.5 * inFront(bend),
        // Every end of it meets another stroke.
        joined: [true, true],
        ...(out && { out: partOf(out, start, end) }),
      });
    }
  }
}

/** Lays the roads, white between two strokes. */
export function layRoads(scene: Scene): void {
  for (const road of ROADS) {
    const { middle, wide, born } = road;
    const standing: Standing = { life: [born, FOREVER], rise: [-1000, 2000], thing: 4 };
    const [left, right] = [-1, 1].map((side) => {
      return middle.map((here, nth): Place => {
        const run = way(minus(middle[nth + 1] ?? here, middle[nth - 1] ?? here));
        return onLand(here[0] - (side * run[1] * wide) / 2, here[1] + (side * run[0] * wide) / 2);
      });
    }) as [Place[], Place[]];
    for (let nth = 0; nth + 1 < middle.length; nth += 1) {
      const corners = [left[nth], left[nth + 1], right[nth + 1], right[nth]] as [Place, Place, Place, Place];
      scene.faces.add(corners, [0.995, 0.975, 0.93, 0.9], standing, {
        ...{ nearer: inFront(corners[0]), stuff: 'ground', isEven: true },
        rimmed: [false, false, false, false],
      });
    }
    inkSide(scene, road, left, FIRST_SIDE);
    const off = right.map((place, nth) => minus(left[nth] as Place, place));
    inkSide(scene, road, right, SECOND_SIDE, off);
  }
}

/** Where the trees stand along the road from the south, two by two. No tree stands where another road comes in. */
export function avenue(): readonly Spot[] {
  const road = ROADS[0] as Road;
  // They begin a little way out of the town.
  const line = road.middle.filter(([x, y]) => Math.hypot(x, y) > 140).slice(0, 51);
  return line.flatMap((here, nth) => {
    const after = line[nth + 1];
    if (after === undefined || nth % 2 === 1) return [];
    const run = way(minus(after, here));
    return [-6.5, 6.5]
      .map((side): Spot => [here[0] - run[1] * side, here[1] + run[0] * side])
      .filter((spot) => roadsNear(spot, 1).every((stretch) => stretch.road === road));
  });
}
