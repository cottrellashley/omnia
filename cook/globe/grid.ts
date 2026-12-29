import { dot } from '../../contract/directions.ts';
import { STEPS_A_PIXEL } from '../../contract/grids.ts';
import { timesRound } from '../../contract/shapes.ts';
import { type Direction, FACES, type Face } from '../../contract/tiles.ts';
import { type Edge, edgeBetween, edgesOf, halfway, minus, type Ring, sineToCorner } from './ring.ts';
import { countUpTo, FURTHEST, LAST_STEP, type Square } from './square.ts';

/** What a square holds: its grid of distances, or a word that says that all of them are the last inside or outside. */
export type Drawn = 'whole' | 'nothing' | Uint8Array<ArrayBuffer>;

/** The outlines of a layer at one date, seen from in front of one face, and ready to draw any square of it. */
export type FaceRings = readonly FaceRing[];

interface FaceRing {
  readonly edges: readonly Edge[];
  /** Its corners once more, each moved by less than anybody can see. See `nudged`. */
  readonly corners: Ring;
  /** How many times it goes round the point that every row of the face comes to on the far left. */
  readonly timesLeft: number;
}

/**
 * Looks at some rings from in front of a face. Where they run into one another, the borders are the lines at which all of
 * them together end. The distances are then those to the borders, and no edge of a ring counts.
 */
export function seenFrom(face: number, rings: readonly Ring[], borders?: readonly Ring[]): FaceRings {
  const axes = FACES[face] as Face;
  const all = rings.map((ring): FaceRing => {
    const seen = ring.map((corner) => inFront(axes, corner));
    const corners = seen.map(nudged);
    return { edges: borders ? [] : edgesOf(seen), corners, timesLeft: timesRound(corners, FAR_LEFT) };
  });
  if (!borders) return all;
  const edges = borders.flatMap(([from, to]) => {
    return (from && to && edgeBetween(inFront(axes, from), inFront(axes, to))) ?? [];
  });
  // The borders go round nothing by themselves. What is inside is told by the rings.
  return [...all, { edges, corners: [], timesLeft: 0 }];
}

const FAR_LEFT: Direction = [0, -1, 0];

function inFront({ middle, right, up }: Face, way: Direction): Direction {
  return [dot(way, middle), dot(way, right), dot(way, up)];
}

/**
 * Turns a direction by a hair, about a line that is none of ours. People put corners at round numbers, and so do the
 * faces, so a corner can lie exactly where all the rows of a face meet. Whether a pixel is inside is read from the
 * nudged corners, so that this never has two answers. Distances are measured from the true ones.
 */
function nudged([x, y, z]: Direction): Direction {
  const [a, b, c] = [0.36 * HAIR, 0.48 * HAIR, 0.8 * HAIR];
  return [x + (b * z - c * y), y + (c * x - a * z), z + (a * y - b * x)];
}

const HAIR = 1e-13;

/** Keeps of some rings only the edges that come near to a square. Whatever lies in the square needs no others. */
export function nearTo(square: Square, rings: FaceRings): FaceRings {
  return rings.map((ring) => {
    if (ring.edges.length === 0) return ring;
    return { ...ring, edges: ring.edges.filter((edge) => isNear(square, edge)) };
  });
}

/** What a square shows that no edge comes near to. All of it is on one side, so one place in it speaks for the whole. */
export function sideOf(square: Square, rings: FaceRings): 'whole' | 'nothing' {
  return rings.some(({ corners }) => timesRound(corners, square.middle) !== 0) ? 'whole' : 'nothing';
}

/** Makes a drawer of squares that are so many numbers across. It keeps the room that it works in from one to the next. */
export function makeDrawer(across: number): (square: Square, rings: FaceRings) => Drawn {
  const room: Room = {
    nearest: new Float64Array(across * across),
    isInside: new Uint8Array(across * across),
    changes: new Int32Array(across * across),
  };
  const ways: Ways = {
    x: new Float64Array(across * across),
    y: new Float64Array(across * across),
    z: new Float64Array(across * across),
    isKnown: new Uint8Array(across),
  };
  let last: Square | undefined;
  return (square, rings) => {
    const near = nearTo(square, rings);
    if (near.every(({ edges }) => edges.length === 0)) return sideOf(square, rings);
    if (square !== last) ways.isKnown.fill(0);
    last = square;
    room.nearest.fill(Number.POSITIVE_INFINITY);
    room.isInside.fill(0);
    for (const ring of near) {
      for (const edge of ring.edges) measureFrom(edge, square, ways, room.nearest);
      fillInside(ring, square, room);
    }
    return numbersOf(square, room);
  };
}

/**
 * The way from the middle of the globe to each pixel of the square that was drawn last. A row of them is worked out once
 * an edge comes near to it. All the looks of a map are drawn on the same six squares, and a coast has some hundred edges.
 */
interface Ways {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  readonly isKnown: Uint8Array;
}

function findWays(row: number, { across, columns, rows }: Square, { x, y, z, isKnown }: Ways): void {
  if (isKnown[row] === 1) return;
  isKnown[row] = 1;
  const up = rows[row] as number;
  for (let column = 0; column < across; column += 1) {
    const right = columns[column] as number;
    const depth = 1 / Math.sqrt(1 + right * right + up * up);
    const at = row * across + column;
    x[at] = depth;
    y[at] = right * depth;
    z[at] = up * depth;
  }
}

interface Room {
  /** For each pixel, the square of the sine of the angle to the nearest edge so far. */
  readonly nearest: Float64Array;
  readonly isInside: Uint8Array;
  /** By how much the count of the times that a ring goes round changes from the pixel before to this one. */
  readonly changes: Int32Array;
}

/** Whether an edge comes so near to a square that a number in it could tell the distance. It never misses one. */
function isNear({ middle, radius, pixel }: Square, { from, to, aside, ahead, back }: Edge): boolean {
  const most = radius + FURTHEST * pixel;
  if (dot(middle, ahead) >= 0 && dot(middle, back) >= 0) {
    const height = dot(middle, aside);
    return Math.sqrt(1 - height * height) >= 1 - (most * most) / 2;
  }
  const [toFrom, toTo] = [minus(middle, from), minus(middle, to)];
  return Math.min(dot(toFrom, toFrom), dot(toTo, toTo)) <= most * most;
}

/** Tells every pixel near an edge how far away the edge is, where nothing nearer was told before. */
function measureFrom(edge: Edge, square: Square, ways: Ways, nearest: Float64Array): void {
  const { from, to, aside, ahead, back } = edge;
  const { across, columns, rows, depth, pixel, steps } = square;
  const { x: xs, y: ys, z: zs } = ways;
  // Each of these is read for every pixel below, and this is where the cook spends its time. So each has a name here.
  const [fromX, fromY, fromZ] = from;
  const [toX, toY, toZ] = to;
  const [asideX, asideY, asideZ] = aside;
  const [aheadX, aheadY, aheadZ] = ahead;
  const [backX, backY, backZ] = back;
  const box = boxRound(edge, square);
  // A pixel that is near the edge is near the plane of it, which cuts a short piece out of each row.
  const reach = FURTHEST * pixel * depth;
  // And it lies in a circle round the middle of the edge, which cuts a piece out of each row as well. The circle reaches as
  // far as half of the edge and the furthest number together. These are the squares of the sines of the two, and the cosine
  // of their sum.
  const [middleX, middleY, middleZ] = halfway(from, to);
  const [far, halfEdge] = [steps[LAST_STEP + 1] as number, dot(minus(to, from), minus(to, from)) / 4];
  const cosine = Math.sqrt((1 - far) * (1 - halfEdge)) - Math.sqrt(far * halfEdge) - ROUNDED;
  const width = cosine * cosine - middleY * middleY;
  const isCut = cosine > 0 && width > A_LITTLE;
  for (let row = box.bottom; row < box.top; row += 1) {
    const up = rows[row] as number;
    const height = asideX + up * asideZ;
    let [first, end] = [box.left, box.right];
    if (isCut) {
      const toward = middleX + up * middleZ;
      const inside = toward * toward - (1 + up * up) * width;
      if (toward <= 0 || inside < 0) continue;
      const [centre, half] = [toward * middleY, cosine * Math.sqrt(inside)];
      first = Math.max(first, countUpTo(columns, (centre - half) / width) - 1);
      end = Math.min(end, countUpTo(columns, (centre + half) / width) + 1);
    }
    if (Math.abs(height) > reach || Math.abs(asideY) > reach) {
      // Along a row that runs beside the plane the height does not change, so all of it is near, or nothing is.
      if (asideY === 0) continue;
      const [one, other] = [(-height - reach) / asideY, (-height + reach) / asideY];
      first = Math.max(first, countUpTo(columns, Math.min(one, other)));
      end = Math.min(end, countUpTo(columns, Math.max(one, other)));
    }
    if (first >= end) continue;
    findWays(row, square, ways);
    const start = (across - 1 - row) * across;
    const startOfWays = row * across;
    for (let column = first; column < end; column += 1) {
      const x = xs[startOfWays + column] as number;
      const y = ys[startOfWays + column] as number;
      const z = zs[startOfWays + column] as number;
      const aX = x - fromX;
      const aY = y - fromY;
      const aZ = z - fromZ;
      const bX = x - toX;
      const bY = y - toY;
      const bZ = z - toZ;
      let sine = aX * asideX + aY * asideY + aZ * asideZ;
      sine *= sine;
      if (aX * aheadX + aY * aheadY + aZ * aheadZ < 0) sine = sineToCorner(aX * aX + aY * aY + aZ * aZ);
      else if (bX * backX + bY * backY + bZ * backZ < 0) sine = sineToCorner(bX * bX + bY * bY + bZ * bZ);
      if (sine < (nearest[start + column] as number)) nearest[start + column] = sine;
    }
  }
}

/** A cosine is told less than this wrong, so the circle is a little wider than it has to be. */
const ROUNDED = 1e-9;
/** Where a circle comes this near to the far end of a row, nothing is cut out of the rows by it. */
const A_LITTLE = 1e-3;

interface Box {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** The columns and the rows in which a pixel can be near an edge. For a long edge that is all of them. */
function boxRound({ from, to }: Edge, { across, columns, rows, pixel }: Square): Box {
  const along = minus(to, from);
  const long = Math.sqrt(dot(along, along));
  const middle = halfway(from, to);
  // Whatever is near a short edge is near its middle. An arc this short is longer than its straight line by a hair.
  const reach = FURTHEST * pixel + long * 0.51;
  if (long > 2 * FURTHEST * pixel || middle[0] <= 0)
    return { left: 0, right: across, bottom: 0, top: across };
  const span = (tangents: Float64Array, toSide: number) => {
    const share = Math.min(1, reach / Math.sqrt(middle[0] * middle[0] + toSide * toSide));
    // An angle is never more than this, for a sine of up to 1.
    const margin = Math.ceil((share * (1 + share * share)) / pixel) + 1;
    const at = countUpTo(tangents, toSide / middle[0]);
    return [Math.max(0, at - margin), Math.min(across, at + margin)] as const;
  };
  const [left, right] = span(columns, middle[1]);
  const [bottom, top] = span(rows, middle[2]);
  return { left, right, bottom, top };
}

/**
 * Marks every pixel that a ring goes round. A row begins on the far left, and wherever it goes over an edge, the count
 * of the times that the ring goes round changes by one.
 */
function fillInside({ corners, timesLeft }: FaceRing, square: Square, { isInside, changes }: Room): void {
  const { across } = square;
  const isCrossed = findCrossings(corners, square, changes);
  if (!isCrossed && timesLeft === 0) return;
  for (let row = 0; row < across; row += 1) {
    let times = timesLeft;
    for (let at = row * across; at < (row + 1) * across; at += 1) {
      times += changes[at] as number;
      if (times !== 0) isInside[at] = 1;
    }
  }
  if (isCrossed) changes.fill(0);
}

/** Notes each place where a row goes over an edge of a ring, and says whether there was any. */
function findCrossings(corners: Ring, { across, columns, rows }: Square, changes: Int32Array): boolean {
  const [bottom, top] = [rows[0] as number, rows[across - 1] as number];
  let isCrossed = false;
  let to = corners.at(-1) as Direction;
  for (const corner of corners) {
    const from = to;
    to = corner;
    // Where both corners lie above all the rows, or below them all, no row goes over the edge.
    const isAbove = from[2] >= bottom * from[0];
    if (
      from[2] >= top * from[0] === isAbove &&
      to[2] >= bottom * to[0] === isAbove &&
      to[2] >= top * to[0] === isAbove
    ) {
      continue;
    }
    let [first, end] = [0, across];
    if (from[0] > 0 && to[0] > 0) {
      // Only the rows between its two corners can go over it, and one more on each side in case a number was rounded.
      const [one, other] = [countUpTo(rows, from[2] / from[0]), countUpTo(rows, to[2] / to[0])];
      first = Math.max(0, Math.min(one, other) - 1);
      end = Math.min(across, Math.max(one, other) + 1);
    }
    for (let row = first; row < end; row += 1) {
      const up = rows[row] as number;
      const [atStart, atEnd] = [from[2] - up * from[0], to[2] - up * to[0]];
      if (atStart >= 0 === atEnd >= 0) continue;
      const [ofStart, ofEnd] = [Math.abs(atEnd), Math.abs(atStart)];
      const depth = from[0] * ofStart + to[0] * ofEnd;
      // The other half of the great circle that a row lies on is behind the globe.
      if (depth <= 0) continue;
      isCrossed = true;
      const column = countUpTo(columns, (from[1] * ofStart + to[1] * ofEnd) / depth);
      if (column === across) continue;
      // What an edge goes round leftward lies on its left, so a row that goes over one on its way up leaves it.
      const at = (across - 1 - row) * across + column;
      changes[at] = (changes[at] as number) + (atEnd >= 0 ? -1 : 1);
    }
  }
  return isCrossed;
}

/** Writes each distance as its number. */
function numbersOf({ pixel, steps }: Square, { nearest, isInside }: Room): Drawn {
  const numbers = new Uint8Array(nearest.length);
  let sum = 0;
  for (let at = 0; at < numbers.length; at += 1) {
    const step = stepOf(nearest[at] as number, pixel, steps);
    const number = isInside[at] === 1 ? LAST_STEP + 1 + step : LAST_STEP - step;
    numbers[at] = number;
    sum += number;
  }
  if (sum === 0) return 'nothing';
  return sum === numbers.length * (2 * LAST_STEP + 1) ? 'whole' : numbers;
}

/** The last step that a distance has reached, from the square of its sine. */
function stepOf(sine: number, pixel: number, steps: Float64Array): number {
  if (sine >= (steps[LAST_STEP] as number)) return LAST_STEP;
  // For a small angle this is right at once. The angle is a little more than its sine, so it may need a step or two.
  let step = Math.floor((Math.sqrt(sine) / pixel) * STEPS_A_PIXEL);
  while ((steps[step] as number) > sine) step -= 1;
  while ((steps[step + 1] as number) <= sine) step += 1;
  return step;
}
