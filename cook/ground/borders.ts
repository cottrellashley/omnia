import type { Offset } from '../../contract/plane.ts';

/*
 * Where the shapes of one layer end, when they run into one another.
 *
 * Two streets that cross are one piece of road, and nobody sees the kerb of one go on across the other. So of all the
 * edges of some shapes only those pieces count that have a shape on one side and none on the other. A line where two
 * shapes only touch has one on each side, and does not count either.
 *
 * All of it happens on the flat sheet of a piece of ground. A city has more than a million edges, so whatever lies near
 * a place is looked up by the square that the place lies in.
 */

/** A piece of an edge, from one place to another. */
export type Border = readonly [from: Offset, to: Offset];

/** How far to each side of an edge it is asked what lies there, in metres. Nothing on a ground is told more finely. */
const BESIDE = 1e-4;
/** Two places that lie nearer to each other than this are one, in metres. */
const SAME = 1e-6;

/** The pieces of the edges of some outlines that have a shape on one side only. A whole edge keeps both of its corners. */
export function bordersOf(outlines: readonly (readonly Offset[])[]): Border[] {
  const edges = edgesIn(outlines);
  if (edges.count === 0) return [];
  const [byPlace, shapes] = [edgesByPlace(edges), shapesByPlace(edges)];
  const seen = new Int32Array(edges.count).fill(-1);
  const borders: Border[] = [];
  const cuts: number[] = [];
  for (let edge = 0; edge < edges.count; edge += 1) {
    cuts.length = 0;
    cutsOf(edge, edges, byPlace, seen, cuts);
    keepPieces(edge, cuts, edges, shapes, borders);
  }
  return borders;
}

/** Every edge of some outlines, in one row, and which of them are of which outline. */
interface Edges {
  readonly count: number;
  readonly fromX: Float64Array;
  readonly fromY: Float64Array;
  readonly toX: Float64Array;
  readonly toY: Float64Array;
  /** The first edge of each outline, and after them the count of all. */
  readonly starts: Int32Array;
  readonly shapeOf: Int32Array;
}

function edgesIn(outlines: readonly (readonly Offset[])[]): Edges {
  const most = outlines.reduce((sum, { length }) => sum + length, 0);
  const [fromX, fromY] = [new Float64Array(most), new Float64Array(most)];
  const [toX, toY] = [new Float64Array(most), new Float64Array(most)];
  const starts = new Int32Array(outlines.length + 1);
  const shapeOf = new Int32Array(most);
  let count = 0;
  for (const [shape, outline] of outlines.entries()) {
    starts[shape] = count;
    let from = outline.at(-1);
    for (const to of outline) {
      if (from && (from[0] !== to[0] || from[1] !== to[1])) {
        [fromX[count], fromY[count]] = from;
        [toX[count], toY[count]] = to;
        shapeOf[count] = shape;
        count += 1;
      }
      from = to;
    }
  }
  starts[outlines.length] = count;
  return { count, fromX, fromY, toX, toY, starts, shapeOf };
}

/** Squares side by side over a piece of the sheet, and a list of what lies in each. */
interface Squares {
  readonly left: number;
  readonly bottom: number;
  readonly size: number;
  readonly across: number;
  readonly up: number;
  /** Where the list of each square begins in `held`, and after them the length of that. */
  readonly starts: Int32Array;
  readonly held: Int32Array;
}

/** Puts things into the squares that they touch. `touched` tells every square of one, by its column and its row. */
function squaresOver(
  { left, bottom, size, across, up }: Omit<Squares, 'starts' | 'held'>,
  count: number,
  touched: (one: number, add: (column: number, row: number) => void) => void,
): Squares {
  const starts = new Int32Array(across * up + 1);
  for (let one = 0; one < count; one += 1) {
    touched(one, (column, row) => {
      starts[row * across + column + 1] = (starts[row * across + column + 1] as number) + 1;
    });
  }
  for (let at = 1; at < starts.length; at += 1)
    starts[at] = (starts[at] as number) + (starts[at - 1] as number);
  const next = starts.slice();
  const held = new Int32Array(starts.at(-1) as number);
  for (let one = 0; one < count; one += 1) {
    touched(one, (column, row) => {
      const at = next[row * across + column] as number;
      held[at] = one;
      next[row * across + column] = at + 1;
    });
  }
  return { left, bottom, size, across, up, starts, held };
}

/** The most squares there are to a side. */
const MOST_SQUARES = 2048;

/** Squares of so many metres over all the edges, or larger ones where that would be too many. */
function layOver({ count, fromX, fromY }: Edges, size: number): Omit<Squares, 'starts' | 'held'> {
  let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
  // Each corner is where some edge begins.
  for (let edge = 0; edge < count; edge += 1) {
    const [x, y] = [fromX[edge] as number, fromY[edge] as number];
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  // A place beside an edge has to lie in a square as well.
  [left, bottom, right, top] = [left - 1, bottom - 1, right + 1, top + 1];
  const least = Math.max(size, (right - left) / MOST_SQUARES, (top - bottom) / MOST_SQUARES);
  return {
    left,
    bottom,
    size: least,
    across: Math.floor((right - left) / least) + 1,
    up: Math.floor((top - bottom) / least) + 1,
  };
}

/** Every edge, by the squares that it passes through. */
function edgesByPlace(edges: Edges): Squares {
  const { count, fromX, fromY, toX, toY } = edges;
  let long = 0;
  for (let edge = 0; edge < count; edge += 1) {
    const [x, y] = [
      (toX[edge] as number) - (fromX[edge] as number),
      (toY[edge] as number) - (fromY[edge] as number),
    ];
    long += Math.sqrt(x * x + y * y);
  }
  const lay = layOver(edges, (2 * long) / count);
  const { left, bottom, size } = lay;
  return squaresOver(lay, count, (edge, add) => {
    const [x, y] = [fromX[edge] as number, fromY[edge] as number];
    const [alongX, alongY] = [(toX[edge] as number) - x, (toY[edge] as number) - y];
    const [low, high] = [Math.min(y, y + alongY) - SAME, Math.max(y, y + alongY) + SAME];
    const top = Math.floor((high - bottom) / size);
    for (let row = Math.floor((low - bottom) / size); row <= top; row += 1) {
      // Only so much of the edge lies in this row.
      let [from, to] = [0, 1];
      if (alongY !== 0) {
        const [one, other] = [
          (bottom + row * size - SAME - y) / alongY,
          (bottom + (row + 1) * size + SAME - y) / alongY,
        ];
        from = Math.max(0, Math.min(one, other));
        to = Math.min(1, Math.max(one, other));
      }
      const [one, other] = [x + from * alongX, x + to * alongX];
      const last = Math.floor((Math.max(one, other) + SAME - left) / size);
      for (
        let column = Math.floor((Math.min(one, other) - SAME - left) / size);
        column <= last;
        column += 1
      ) {
        add(column, row);
      }
    }
  });
}

/** Finds where an edge is cut by others, as shares of the way along it. An edge that lies on it cuts it at its ends. */
function cutsOf(edge: number, edges: Edges, byPlace: Squares, seen: Int32Array, cuts: number[]): void {
  const { fromX, fromY, toX, toY } = edges;
  const { left, bottom, size, across, starts, held } = byPlace;
  const [x, y] = [fromX[edge] as number, fromY[edge] as number];
  const [alongX, alongY] = [(toX[edge] as number) - x, (toY[edge] as number) - y];
  const square = alongX * alongX + alongY * alongY;
  const length = Math.sqrt(square);
  const near = SAME / length;
  const add = (share: number) => {
    if (share > near && share < 1 - near) cuts.push(share);
  };
  const [lowX, highX] = [Math.min(x, x + alongX) - SAME, Math.max(x, x + alongX) + SAME];
  const [lowY, highY] = [Math.min(y, y + alongY) - SAME, Math.max(y, y + alongY) + SAME];
  const [firstColumn, lastColumn] = [Math.floor((lowX - left) / size), Math.floor((highX - left) / size)];
  const [firstRow, lastRow] = [Math.floor((lowY - bottom) / size), Math.floor((highY - bottom) / size)];
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      const place = row * across + column;
      const end = starts[place + 1] as number;
      for (let at = starts[place] as number; at < end; at += 1) {
        const other = held[at] as number;
        if (other === edge || seen[other] === edge) continue;
        seen[other] = edge;
        const [oneX, oneY] = [fromX[other] as number, fromY[other] as number];
        const [twoX, twoY] = [toX[other] as number, toY[other] as number];
        if (Math.max(oneX, twoX) < lowX || Math.min(oneX, twoX) > highX) continue;
        if (Math.max(oneY, twoY) < lowY || Math.min(oneY, twoY) > highY) continue;
        // How far both ends of the other lie to the left of this one, in metres.
        const one = (alongX * (oneY - y) - alongY * (oneX - x)) / length;
        const two = (alongX * (twoY - y) - alongY * (twoX - x)) / length;
        const [isOn, isTwoOn] = [Math.abs(one) <= SAME, Math.abs(two) <= SAME];
        if (isOn) add((alongX * (oneX - x) + alongY * (oneY - y)) / square);
        if (isTwoOn) add((alongX * (twoX - x) + alongY * (twoY - y)) / square);
        if (isOn || isTwoOn || one > 0 === two > 0) continue;
        const share = one / (one - two);
        const [meetX, meetY] = [oneX + share * (twoX - oneX), oneY + share * (twoY - oneY)];
        add((alongX * (meetX - x) + alongY * (meetY - y)) / square);
      }
    }
  }
}

/** Keeps the pieces of an edge that have a shape on one side only. Those that follow on one another are kept as one. */
function keepPieces(
  edge: number,
  cuts: number[],
  { fromX, fromY, toX, toY, shapeOf }: Edges,
  shapes: Shapes,
  borders: Border[],
): void {
  const [x, y] = [fromX[edge] as number, fromY[edge] as number];
  const [endX, endY] = [toX[edge] as number, toY[edge] as number];
  const [alongX, alongY] = [endX - x, endY - y];
  const length = Math.sqrt(alongX * alongX + alongY * alongY);
  const [asideX, asideY] = [(-alongY / length) * BESIDE, (alongX / length) * BESIDE];
  const own = shapeOf[edge] as number;
  const placeAt = (share: number): Offset => {
    if (share === 0) return [x, y];
    return share === 1 ? [endX, endY] : [x + share * alongX, y + share * alongY];
  };
  cuts.push(0, 1);
  cuts.sort((a, b) => a - b);
  let since: number | undefined;
  for (let at = 1; at < cuts.length; at += 1) {
    const [from, to] = [cuts[at - 1] as number, cuts[at] as number];
    // Two others can cross it in one place.
    if ((to - from) * length <= SAME && cuts.length > 2) continue;
    const [middleX, middleY] = [x + ((from + to) / 2) * alongX, y + ((from + to) / 2) * alongY];
    const isBorder =
      isInAny(shapes, middleX + asideX, middleY + asideY, own) !==
      isInAny(shapes, middleX - asideX, middleY - asideY, own);
    if (isBorder) since ??= from;
    else if (since !== undefined) {
      borders.push([placeAt(since), placeAt(from)]);
      since = undefined;
    }
  }
  if (since !== undefined) borders.push([placeAt(since), placeAt(1)]);
}

/** The shapes by the squares that they reach into, and the edges of the large ones by how far north they lie. */
interface Shapes {
  readonly edges: Edges;
  /** Left, bottom, right and top of one shape after another. */
  readonly boxes: Float64Array;
  readonly byPlace: Squares;
  readonly slabs: ReadonlyMap<number, Slabs>;
}

/** The edges of one shape in strips from south to north, so that few of them have to be asked about a place. */
type Slabs = Squares;

/** A shape with more edges than this has them sorted into strips. */
const MANY = 48;

function shapesByPlace(edges: Edges): Shapes {
  const { starts, fromX, fromY, toY } = edges;
  const count = starts.length - 1;
  const boxes = new Float64Array(4 * count);
  let long = 0;
  for (let shape = 0; shape < count; shape += 1) {
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let edge = starts[shape] as number; edge < (starts[shape + 1] as number); edge += 1) {
      left = Math.min(left, fromX[edge] as number);
      right = Math.max(right, fromX[edge] as number);
      bottom = Math.min(bottom, fromY[edge] as number);
      top = Math.max(top, fromY[edge] as number);
    }
    boxes.set([left, bottom, right, top], 4 * shape);
    if (left <= right) long += Math.max(right - left, top - bottom);
  }
  const lay = layOver(edges, long / count / 2);
  const { left, bottom, size } = lay;
  const byPlace = squaresOver(lay, count, (shape, add) => {
    const [west, south, east, north] = [0, 1, 2, 3].map((side) => boxes[4 * shape + side] as number) as [
      number,
      number,
      number,
      number,
    ];
    // One without any edge is nowhere.
    if (west > east) return;
    const [lastRow, lastColumn] = [
      Math.floor((north + 0.5 - bottom) / size),
      Math.floor((east + 0.5 - left) / size),
    ];
    for (let row = Math.floor((south - 0.5 - bottom) / size); row <= lastRow; row += 1) {
      for (let column = Math.floor((west - 0.5 - left) / size); column <= lastColumn; column += 1)
        add(column, row);
    }
  });
  const slabs = new Map<number, Slabs>();
  for (let shape = 0; shape < count; shape += 1) {
    const [first, end] = [starts[shape] as number, starts[shape + 1] as number];
    if (end - first <= MANY) continue;
    const [south, north] = [boxes[4 * shape + 1] as number, boxes[4 * shape + 3] as number];
    const up = Math.ceil((end - first) / 4);
    const height = Math.max((north - south) / up, SAME);
    const strips = { left: 0, bottom: south, size: height, across: 1, up: up + 2 };
    slabs.set(
      shape,
      squaresOver(strips, end - first, (at, add) => {
        const [one, other] = [fromY[first + at] as number, toY[first + at] as number];
        const last = Math.floor((Math.max(one, other) - south) / height);
        for (let row = Math.floor((Math.min(one, other) - south) / height); row <= last; row += 1)
          add(0, row);
      }),
    );
  }
  return { edges, boxes, byPlace, slabs };
}

/** Whether any shape goes round a place. The one that is likeliest to is asked first. */
function isInAny(shapes: Shapes, x: number, y: number, likeliest: number): boolean {
  if (isIn(shapes, likeliest, x, y)) return true;
  const { left, bottom, size, across, up, starts, held } = shapes.byPlace;
  const [column, row] = [Math.floor((x - left) / size), Math.floor((y - bottom) / size)];
  if (column < 0 || row < 0 || column >= across || row >= up) return false;
  const place = row * across + column;
  for (let at = starts[place] as number; at < (starts[place + 1] as number); at += 1) {
    const shape = held[at] as number;
    if (shape !== likeliest && isIn(shapes, shape, x, y)) return true;
  }
  return false;
}

/** Whether a shape goes round a place at least once: how often a way from there to the east goes over its edges. */
function isIn({ edges, boxes, slabs }: Shapes, shape: number, x: number, y: number): boolean {
  const box = 4 * shape;
  if (x < (boxes[box] as number) || x > (boxes[box + 2] as number)) return false;
  if (y < (boxes[box + 1] as number) || y > (boxes[box + 3] as number)) return false;
  const first = edges.starts[shape] as number;
  const slab = slabs.get(shape);
  let times = 0;
  if (slab) {
    const row = Math.floor((y - slab.bottom) / slab.size);
    if (row < 0 || row >= slab.up) return false;
    for (let at = slab.starts[row] as number; at < (slab.starts[row + 1] as number); at += 1) {
      times += timesOver(edges, first + (slab.held[at] as number), x, y);
    }
  } else {
    const end = edges.starts[shape + 1] as number;
    for (let edge = first; edge < end; edge += 1) times += timesOver(edges, edge, x, y);
  }
  return times !== 0;
}

function timesOver({ fromX, fromY, toX, toY }: Edges, edge: number, x: number, y: number): number {
  const [startY, endY] = [fromY[edge] as number, toY[edge] as number];
  const isUp = startY <= y;
  if (isUp === endY <= y) return 0;
  const startX = fromX[edge] as number;
  const side = ((toX[edge] as number) - startX) * (y - startY) - (x - startX) * (endY - startY);
  if (isUp) return side > 0 ? 1 : 0;
  return side < 0 ? -1 : 0;
}
