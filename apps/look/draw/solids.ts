import { type Faces, facingOf, type Manner, type Standing, type Wash } from './faces.ts';
import { chances } from './packing.ts';
import { add, between, cross, dot, long, minus, type Place, times, way } from './places.ts';
import { type Ink, levelOf, levelOfRow, type Stroke, type Strokes } from './strokes.ts';

/** What a scene is drawn from. */
export interface Scene {
  readonly faces: Faces;
  readonly strokes: Strokes;
}

/** One flat side of a solid thing. */
export interface Side {
  /** They go round it against the clock, for one who looks at it. */
  readonly corners: readonly Place[];
  readonly wash: Wash;
  readonly manner?: Manner;
  /** How far apart the rows of shade lie on it, once all of them are there, in metres. */
  readonly rows?: number;
  /** Whether a second layer of rows crosses the first, as it does where hardly any light comes. */
  readonly deep?: boolean;
  readonly shaded?: Ink;
  /**
   * The numbers of its edges where another thing stands against it. Both draw a thin stroke there, so it reads as one.
   */
  readonly seams?: readonly number[];
}

/** How a thing is outlined. */
export interface Pens {
  readonly outline?: number;
  readonly crease?: number;
  readonly ink?: Ink;
  /** Edges that lie at this height are a foot on the ground, which is only hinted at. */
  readonly foot?: number;
  /**
   * From this height on there is a roof over the walls. Edges under it are not drawn, and strokes end a little below
   * it.
   */
  readonly roofed?: number;
  readonly over?: number;
  /** How many levels later than its size alone would have it. */
  readonly later?: number;
}

/** How far below the roof the strokes of a wall end, in metres. Closer to it they would show through its underside. */
export const UNDER_ROOF = 0.4;

/** The way to the eye. It never changes on the ground. */
const TOWARD: Place = [0, -Math.SQRT1_2, Math.SQRT1_2];

/**
 * Whether a side that looks some way is seen at the fixed tilt, and is not so slanted that nothing on it can be read.
 */
export function isTowardEye(facing: Place): boolean {
  return dot(facing, TOWARD) > 0.14;
}

/** Small things are drawn with a finer pen. */
export function penFor(metres: number, width: number): number {
  return width * Math.max(0.55, Math.min(1.1, (metres / 8) ** 0.22));
}

/**
 * Adds a thing with flat sides: its washes, a stroke for each edge that can be seen at the fixed tilt, and rows of
 * shade on each side, which show where no light falls.
 */
export function addSolid(scene: Scene, sides: readonly Side[], standing: Standing, pens: Pens = {}): void {
  for (const { corners, wash, manner } of sides) scene.faces.add(corners, wash, standing, manner);
  inkEdges(scene.strokes, sides, standing, pens);
  for (const side of sides) inkShade(scene.strokes, side, standing, pens.roofed);
}

/** The width of a stroke where two things stand against each other. Each of them draws it. */
const SEAM = 1.9;

interface Edge {
  readonly from: Place;
  readonly to: Place;
  /** The sides that meet in it. */
  readonly meet: Meeting[];
  readonly isSeam: boolean;
}

/** A side that meets another one in an edge. */
interface Meeting {
  readonly facing: Place;
  readonly corners: readonly Place[];
  /** The next corner of the side beyond each end of the edge. */
  readonly beyond: readonly [Place, Place];
}

function inkEdges(strokes: Strokes, sides: readonly Side[], standing: Standing, pens: Pens): void {
  const next = chances(standing.thing * 31 + sides.length);
  for (const edge of edgesOf(sides)) inkEdge(strokes, edge, standing, pens, next);
}

/** The edges of a thing, each once, with the sides that meet in it. */
function edgesOf(sides: readonly Side[]): Iterable<Edge> {
  const edges = new Map<string, Edge>();
  const nameOf = (place: Place) => place.map((value) => Math.round(value * 200)).join(' ');
  for (const { corners, seams = [] } of sides) {
    const facing = facingOf(corners);
    for (const [at, from] of corners.entries()) {
      const to = corners[(at + 1) % corners.length] as Place;
      const [last, after] = [corners.at(at - 1) as Place, corners[(at + 2) % corners.length] as Place];
      const name = [nameOf(from), nameOf(to)].sort().join('/');
      const edge = edges.get(name);
      // Whoever goes round the second side comes along the edge from its other end.
      if (edge) edge.meet.push({ facing, corners, beyond: [after, last] });
      else {
        const meet = [{ facing, corners, beyond: [last, after] as const }];
        edges.set(name, { from, to, meet, isSeam: seams.includes(at) });
      }
    }
  }
  return edges.values();
}

function inkEdge(strokes: Strokes, edge: Edge, standing: Standing, pens: Pens, next: () => number): void {
  const { from, to, meet, isSeam } = edge;
  const { outline = 3.4, crease = 2.3, ink = 'black', foot, roofed = 1e9, over = 0.1, later = 0 } = pens;
  const seen = meet.filter((side) => dot(side.facing, TOWARD) > 0.003 || isBrimSeen(edge, side));
  if (seen.length === 0 || Math.min(from[2], to[2]) > roofed - 0.01) return;
  const facings = seen.map(({ facing }) => facing);
  // A side that is seen as flat as this counts as hidden.
  const isOutline = meet.length === 1 || meet.some(({ facing }) => dot(facing, TOWARD) <= 0.03);
  if (!isOutline && dot(facings[0] as Place, facings[1] as Place) > 0.96) return;
  const length = long(minus(to, from));
  if (length < 0.02) return;
  // The pen starts at the upper end, or on the left.
  const isDown = from[2] > to[2] + 0.01 || (Math.abs(from[2] - to[2]) <= 0.01 && from[0] <= to[0]);
  const under = Math.max(from[2], to[2]) > roofed - 0.01 ? Math.min(0.5, UNDER_ROOF / length) : 0;
  const down = (a: Place, b: Place) =>
    (isDown ? [between(a, b, under), b] : [between(b, a, under), a]) as [Place, Place];
  const [start, end] = down(from, to);
  const stroke = { ...standing, from: start, to: end, facing: way(facings.reduce(add)), ink, over } as const;
  const level = levelOf(length) + later;
  const isFoot = foot !== undefined && Math.max(from[2], to[2]) < foot + 0.02;
  const [side] = seen as [Meeting];
  if (seen.every((one) => isDoubled(edge, one))) {
    // From afar the edge across the side is drawn for both. Where they lie about four pixels apart, this one draws away
    // from there. A foot is only hinted at, and once is enough.
    if (isFoot) return;
    const [a, b] = down(...side.beyond);
    const out = [
      minus(a, start),
      minus(between(a, b, 0.5), between(start, end, 0.5)),
      minus(b, end),
    ] as const;
    const apart = levelOf(1.5 * apartAt(edge, side));
    strokes.add({ ...stroke, width: penFor(length, crease), level: Math.max(level, apart), out });
    return;
  }
  if (isFoot) {
    const broken = 0.4 + 0.35 * next();
    const width = penFor(length, crease * 0.85);
    strokes.add({ ...stroke, to: between(start, end, broken), width, level });
    strokes.add({ ...stroke, from: end, to: between(start, end, broken + 0.05), width, level: level + 0.4 });
    return;
  }
  strokes.add({ ...stroke, width: penFor(length, isSeam ? SEAM : isOutline ? outline : crease), level });
}

/**
 * Whether the free edge of a slope can be seen although the slope turns its back to the eye. The far side of a roof
 * reaches out over a gable in this way, and its edge is the outline of the gable.
 */
function isBrimSeen({ from, to, meet }: Edge, { facing }: Meeting): boolean {
  const run = minus(to, from);
  const isSlope = facing[2] > 0.1;
  return isSlope && meet.length === 1 && dot(cross(run, facing), TOWARD) > 0.03 * long(run);
}

/**
 * Whether a side is seen so flat along one of its edges that the edge across from it falls together with it on the sheet,
 * from afar.
 */
function isDoubled(edge: Edge, side: Meeting): boolean {
  if (isTowardEye(side.facing)) return false;
  const run = onSheet(minus(edge.to, edge.from));
  const aside = Math.abs(dot(onSheet(minus(side.beyond[0], edge.from)), way(run)));
  return apartAt(edge, side) < 0.12 * long(run) && aside < 0.5 * long(run);
}

/** How far a side reaches from one of its edges on the sheet, in metres. */
function apartAt({ from, to }: Edge, { corners }: Meeting): number {
  const run = way(onSheet(minus(to, from)));
  return Math.max(...corners.map((corner) => long(cross(run, onSheet(minus(corner, from))))));
}

/** What the eye sees of a way: the part of it that runs to it is lost. */
function onSheet(run: Place): Place {
  return minus(run, times(TOWARD, dot(run, TOWARD)));
}

/**
 * Fills a side with rows of strokes that show only where it lies in shade. A roof may stand over it from some height
 * on.
 */
export function inkShade(strokes: Strokes, side: Side, standing: Standing, roofed = 1e9): void {
  const { corners, rows = 0.23, deep = false, shaded = 'shade' } = side;
  const facing = facingOf(corners);
  if (rows <= 0 || !isTowardEye(facing)) return;
  const [first] = corners as readonly [Place];
  const next = chances(standing.thing * 131 + Math.round(first[0] * 16) + Math.round(first[1] * 256));
  const down = minus([0, 0, -1], times(facing, -facing[2]));
  const fall = long(down) > 0.2 ? way(down) : way([0.97, 0.24, 0]);
  for (const lean of deep ? [0.16, -0.9] : [0.16]) {
    // The pen runs down the side, a little aslant.
    const pull = way(add(fall, times(cross(facing, fall), lean)));
    const across = cross(facing, pull);
    const along = corners.map((corner) => dot(minus(corner, first), across));
    const [least, most] = [Math.min(...along), Math.max(...along)];
    for (let row = Math.ceil(least / rows); row * rows < most; row += 1) {
      const piece = cut(corners, first, across, row * rows + 0.22 * rows * (next() - 0.5));
      if (piece === undefined) continue;
      const [a, b] = dot(minus(piece[1], piece[0]), pull) > 0 ? piece : [piece[1], piece[0]];
      const short = a[2] > roofed - 0.01 ? Math.min(0.5, UNDER_ROOF / long(minus(b, a))) : 0;
      strokes.add({
        ...{ ...standing, facing, sort: 'shade', ink: shaded, over: 0.2, isOnFace: true },
        ...{ from: between(a, b, short + 0.03 * next()), to: between(a, b, 0.99 - 0.13 * next()) },
        ...{ width: 1.55, level: levelOfRow(row, rows) + 0.4 * next() },
      });
    }
  }
}

/** Where a straight line crosses a flat side without hollows. */
function cut(
  corners: readonly Place[],
  first: Place,
  across: Place,
  at: number,
): readonly [Place, Place] | undefined {
  const met: Place[] = [];
  for (const [nth, from] of corners.entries()) {
    const to = corners[(nth + 1) % corners.length] as Place;
    const [a, b] = [dot(minus(from, first), across) - at, dot(minus(to, first), across) - at];
    if (a < 0 !== b < 0) met.push(between(from, to, a / (a - b)));
  }
  const [start, end] = met;
  return start && end ? [start, end] : undefined;
}

/** A plain box in the measures of a thing. Its lower side is left out. */
export function boxOf(
  at: (along: number, into: number, up: number) => Place,
  [a, b, low]: Place,
  [c, d, high]: Place,
  wash: Wash,
  top: Wash = wash,
): readonly Side[] {
  return [
    { corners: [at(a, b, low), at(c, b, low), at(c, b, high), at(a, b, high)], wash },
    { corners: [at(c, b, low), at(c, d, low), at(c, d, high), at(c, b, high)], wash },
    { corners: [at(c, d, low), at(a, d, low), at(a, d, high), at(c, d, high)], wash },
    { corners: [at(a, d, low), at(a, b, low), at(a, b, high), at(a, d, high)], wash },
    { corners: [at(a, b, high), at(c, b, high), at(c, d, high), at(a, d, high)], wash: top, rows: 0 },
  ];
}

/** A stroke on the face of a thing, which begins where it can first be read. */
export function inkLine(
  strokes: Strokes,
  places: readonly [Place, Place] | readonly [Place, Place, Place],
  standing: Standing,
  stroke: Partial<Stroke> & { readonly width: number },
): void {
  const [from, to] = [places[0], places[places.length - 1] as Place];
  const bend = places.length === 3 ? { bend: places[1] } : {};
  strokes.add({
    ...standing,
    from,
    to,
    ...bend,
    level: levelOf(long(minus(to, from))),
    over: 0.25,
    isOnFace: true,
    ...stroke,
  });
}
