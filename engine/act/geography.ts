import { outOf, type Vector } from '../../contract/axes.ts';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import { areOpposite, lengthOf, type Pair } from '../../contract/places.ts';
import { timesRound, wayRound } from '../../contract/shapes.ts';
import type { Shown, Surface } from './notices.ts';

type Picture = Pick<Shown, 'surface'>;
type Pixel = { x: number; y: number };
type Paths = readonly (readonly Pixel[])[];

/** A place on the globe at this date, in CSS pixels from the top left of the picture. */
export function project(
  shown: Picture,
  body: Id,
  point: Pair,
  across: number,
  down: number,
): Pixel | undefined {
  const globe = inPicture(shown, body, across, down);
  if (!globe || !valid(point)) return undefined;
  const normal = outOf(globe.axes, directionOf(point));
  if (dot(normal, globe.eye) <= globe.least) return undefined;
  const at = globe.draw(normal);
  if (at[2] <= 0) return undefined;
  const { x, y } = pixel(at);
  return x >= 0 && x < across && y >= 0 && y < down ? { x, y } : undefined;
}

/**
 * Open strokes in CSS pixels. Each edge takes the shorter great-circle arc.
 * Give a waypoint between opposite places. Hidden stretches break the stroke.
 */
export function projectLine(
  shown: Picture,
  body: Id,
  points: readonly Pair[],
  across: number,
  down: number,
): Paths {
  return paths(inPicture(shown, body, across, down), points, false);
}

/**
 * Fills for one simple ring, in either order, closed here. Keep each region within
 * a hemisphere. To draw its border, repeat the first place at the end and use
 * projectLine. The horizon and edges of the picture close fills only.
 */
export function projectArea(
  shown: Picture,
  body: Id,
  points: readonly Pair[],
  across: number,
  down: number,
): Paths {
  return paths(inPicture(shown, body, across, down), points, true);
}

function valid([longitude, latitude]: Pair): boolean {
  return Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90;
}

interface Globe {
  readonly axes: Surface['axes'];
  /** The visible cap on the unit sphere is dot(normal, eye) >= least. */
  readonly eye: Vector;
  readonly least: number;
  /** Keep the divisor until after clipping so even a point behind the eye is safe. */
  readonly draw: (normal: Vector, weight?: number) => Vector;
  readonly sides: readonly Vector[];
}

function inPicture({ surface }: Picture, body: Id, across: number, down: number): Globe | undefined {
  if (!surface || surface.thing !== body || across <= 0 || down <= 0 || !Number.isFinite(across + down))
    return undefined;
  const { axes, at, radius, perspective } = surface;
  const toward: Vector = [-perspective * at[0], -perspective * at[1], 1 - perspective * at[2]];
  const far = lengthOf(toward);
  if (!(radius > 0 && far > perspective * radius)) return undefined;
  const short = Math.min(across, down);
  return {
    axes,
    eye: scale(toward, 1 / far),
    least: (perspective * radius) / far,
    draw([x, y, z], weight = 1) {
      const away = weight * toward[2] - perspective * radius * z;
      return [
        (across / 2) * away + short * (weight * at[0] + radius * x),
        (down / 2) * away - short * (weight * at[1] + radius * y),
        away,
      ];
    },
    sides: [
      [1, 0, 0],
      [-1, 0, across],
      [0, 1, 0],
      [0, -1, down],
    ],
  };
}

function pixel([x, y, away]: Vector): Pixel {
  return { x: x / away, y: y / away };
}

function scale([x, y, z]: Vector, by: number): Vector {
  return [x * by, y * by, z * by];
}

function add(a: Vector, b: Vector, by = 1): Vector {
  return [a[0] + by * b[0], a[1] + by * b[1], a[2] + by * b[2]];
}

function paths(globe: Globe | undefined, points: readonly Pair[], closed: boolean): Paths {
  if (!globe || points.length < (closed ? 3 : 2) || !points.every(valid)) return [];
  const corners = points.map((point) => outOf(globe.axes, directionOf(point)));
  if (closed && corners[0]?.every((v, i) => v === corners.at(-1)?.[i])) {
    corners.pop();
    if (corners.length < 3) return [];
  }
  const pieces: Piece[] = [];
  // Start a ring on the far side if possible, so each visible piece begins and ends on the horizon.
  const start = closed
    ? Math.max(
        0,
        corners.findIndex((p) => dot(p, globe.eye) <= globe.least),
      )
    : 0;
  let previous = start;
  for (let step = 1; step < corners.length + Number(closed); step++) {
    const next = (start + step) % corners.length;
    if (areOpposite(points[previous] as Pair, points[next] as Pair)) return [];
    const edge = visible(globe, corners[previous] as Vector, corners[next] as Vector);
    previous = next;
    if (!edge) continue;
    const [a, b] = edge;
    let piece = pieces.at(-1);
    if (piece?.end !== a) {
      piece = { start: a, end: a, path: [globe.draw(a)] };
      pieces.push(piece);
    }
    arc(globe, piece.path, a, b);
    piece.end = b;
  }
  const [first] = pieces;
  let visiblePaths: Vector[][];
  if (!closed) visiblePaths = pieces.map((piece) => piece.path);
  else if (first && first.start === first.end) {
    first.path.pop();
    visiblePaths = [first.path];
  } else {
    if (!first && !timesRound(corners, globe.eye)) return [];
    visiblePaths = closeAtHorizon(globe, pieces, wayRound(points));
  }
  for (const side of globe.sides) visiblePaths = visiblePaths.flatMap((path) => clip(path, side, closed));
  return visiblePaths.map((path) => path.map(pixel));
}

interface Piece {
  readonly start: Vector;
  end: Vector;
  readonly path: Vector[];
}

/** Intersect the edge's great circle with the plane of the horizon. Even two hidden ends may straddle the cap. */
function visible({ eye, least }: Globe, a: Vector, b: Vector): readonly [Vector, Vector] | undefined {
  const first = dot(a, eye);
  const last = dot(b, eye);
  if (first <= 0 && last <= 0) return undefined;
  if (first >= least && last >= least) return [a, b];
  const axis = cross(a, b);
  if (lengthOf(axis) === 0) return undefined;
  const pole = scale(axis, 1 / lengthOf(axis));
  const along = cross(pole, eye);
  const highest = lengthOf(along);
  if (highest <= least) return undefined;
  if (first <= least && last <= least && (dot(a, along) >= 0 || dot(b, along) <= 0)) return undefined;
  const forward = scale(along, 1 / highest);
  const cosine = least / highest;
  const middle = scale(cross(forward, pole), cosine);
  const apart = scale(forward, Math.sqrt(1 - cosine * cosine));
  return [first >= least ? a : add(middle, apart, -1), last >= least ? b : add(middle, apart)];
}

const TURN = 2 * Math.PI;

/**
 * Follow the ring, then the limb of the globe to the next entry. A concave ring
 * can leave several separate islands. With no crossings the cap may be covered whole.
 */
function closeAtHorizon(globe: Globe, pieces: Piece[], order: ReturnType<typeof wayRound>): Vector[][] {
  if (order === 'neither') return [];
  const { eye, least } = globe;
  const centre = scale(eye, least);
  const radius = Math.sqrt(1 - least * least);
  const across = cross(eye, Math.abs(eye[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const x = scale(across, radius / lengthOf(across));
  const y = scale(cross(eye, x), order === 'left' ? 1 : -1);
  const angle = (p: Vector) => Math.atan2(dot(y, p), dot(x, p));
  const at = (t: number) => add(add(centre, x, Math.cos(t)), y, Math.sin(t));
  const full = !pieces.length;
  if (full) {
    const start = at(0);
    pieces.push({ start, end: start, path: [globe.draw(start)] });
  }
  // An exit and an entry alternate round the horizon. Pair them once in that order.
  const exits = pieces.slice().sort((a, b) => angle(a.end) - angle(b.end));
  pieces.sort((a, b) => angle(a.start) - angle(b.start));
  const first = angle((pieces[0] as Piece).start) < angle((exits[0] as Piece).end) ? 1 : 0;
  const next = new Map(exits.map((exit, i) => [exit, pieces[(i + first) % pieces.length] as Piece]));
  const fills: Vector[][] = [];
  for (const start of pieces) {
    const path: Vector[] = [];
    let piece = start;
    while (next.has(piece)) {
      for (const point of piece.path) path.push(point);
      const entry = next.get(piece) as Piece;
      next.delete(piece);
      const from = angle(piece.end);
      const turn = full ? TURN : (angle(entry.start) - from + TURN) % TURN;
      let a = piece.end;
      for (let step = Math.PI / 2; step < turn; step += Math.PI / 2) {
        const b = at(from + step);
        arc(globe, path, a, b, centre, radius);
        a = b;
      }
      arc(globe, path, a, entry.start, centre, radius);
      path.pop(); // The next piece already starts there.
      piece = entry;
    }
    if (path.length) fills.push(path);
  }
  return fills;
}

/**
 * An arc of a circle is a rational quadratic Bézier curve. The two tangents meet
 * at its middle control point, weighted by the cosine of half the arc. Project
 * all three controls with their weights, so the curve stays exact in perspective.
 */
function arc(globe: Globe, path: Vector[], a: Vector, b: Vector, centre: Vector = [0, 0, 0], radius = 1) {
  const sum = add(add(a, b), centre, -2);
  const weight = lengthOf(sum) / (2 * radius);
  const control = add(scale(sum, 0.5 / weight), centre, weight);
  flatten(globe, path, path.at(-1) as Vector, globe.draw(control, weight), globe.draw(b), 0);
}

function flatten(globe: Globe, path: Vector[], a: Vector, b: Vector, c: Vector, depth: number) {
  // A curve wholly outside one edge needs no detail, even at the closest zoom.
  const outside = globe.sides.some((s) => dot(a, s) < 0 && dot(b, s) < 0 && dot(c, s) < 0);
  if (outside || depth >= 24 || (a[2] > 0 && b[2] > 0 && c[2] > 0 && flat(pixel(a), pixel(b), pixel(c)))) {
    path.push(c);
    return;
  }
  const left = scale(add(a, b), 0.5);
  const right = scale(add(b, c), 0.5);
  const middle = scale(add(left, right), 0.5);
  flatten(globe, path, a, left, middle, depth + 1);
  flatten(globe, path, middle, right, c, depth + 1);
}

/** The curve stays within its control triangle. Stop within a quarter CSS pixel of the chord. */
function flat(a: Pixel, b: Pixel, c: Pixel): boolean {
  const [dx, dy] = [c.x - a.x, c.y - a.y];
  const along = ((b.x - a.x) * dx + (b.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const at = Math.max(0, Math.min(1, along));
  return Math.hypot(b.x - a.x - at * dx, b.y - a.y - at * dy) <= 0.25;
}

/** Cut against one side before dividing by depth. A fill can enclose the whole picture with no corner in it. */
function clip(path: Vector[], side: Vector, closed: boolean): Vector[][] {
  if (path.every((point) => dot(point, side) >= 0)) return [path];
  const result: Vector[][] = [];
  let kept: Vector[] = [];
  let a = closed ? path.at(-1) : undefined;
  for (const b of path) {
    const to = dot(b, side);
    if (a) {
      const from = dot(a, side);
      if (from >= 0 !== to >= 0) {
        if (from !== 0 && to !== 0) kept.push(add(a, add(b, a, -1), from / (from - to)));
        if (!closed && to < 0) {
          if (kept.length >= 2) result.push(kept);
          kept = [];
        }
      }
    }
    if (to >= 0) kept.push(b);
    a = b;
  }
  if (kept.length >= (closed ? 3 : 2)) result.push(kept);
  return result;
}
