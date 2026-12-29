import type { Offset } from '../../../contract/plane.ts';

/*
 * The lines round all places of a square net where a number is more than 0.
 *
 * The number is told in each corner of the net, and between two corners it goes over evenly. So a line crosses a side of a
 * square where the number would be 0, and runs straight from one side to the next. Beyond the last corners nothing is told,
 * and a line is cut off there. What a line goes round lies to its left.
 */

/** The numbers in the corners of a net: rows from the bottom up, each from the left, with so many in a row. */
export interface Net {
  readonly numbers: Float64Array;
  readonly across: number;
}

/** A line round something. */
export interface Outline {
  /** Its corners, in squares from the first corner of the net. The last one is joined to the first. */
  readonly line: readonly Offset[];
  /**
   * For each corner, whether the way from there to the next one is a cut: along the rim of the net, or to a hole. What the
   * line goes round goes on behind a cut.
   */
  readonly cuts: readonly boolean[];
}

/** The outlines of all that is there. Whatever has holes in it is cut open to them. */
export function outlinesIn(net: Net): Outline[] {
  const [round, holes]: [Offset[][], Offset[][]] = [[], []];
  for (const line of linesIn(net)) {
    const area = areaOf(line);
    if (area > 0) round.push(line);
    else if (area < 0) holes.push(line);
  }
  const last = net.across - 1;
  const outlines = round.map((line): Outline => ({ line, cuts: cutsAlong(line, 0, last) }));
  if (holes.length === 0) return outlines;
  const areas = outlines.map((outline) => ({
    outline,
    line: outline.line,
    area: areaOf(outline.line),
    holes: [] as Offset[][],
  }));
  areas.sort((one, other) => one.area - other.area);
  for (const hole of holes) {
    const [corner] = hole as [Offset, ...Offset[]];
    // The smallest that goes round it. Two lines never cross, so one corner says it for all.
    areas.find(({ line }) => isInside(line, corner))?.holes.push(hole);
  }
  return areas.map(({ outline, holes }) => openedTo(outline, holes));
}

/** Which ways of a line run along the rim of a net, whose sides lie at these two places both ways. */
export function cutsAlong(line: readonly Offset[], first: number, last: number): boolean[] {
  return line.map(([x, y], at) => {
    const [toX, toY] = line[(at + 1) % line.length] as Offset;
    return (x === toX && (x === first || x === last)) || (y === toY && (y === first || y === last));
  });
}

/** The four corners of a square, and with them its sides, in the order in which they go round it leftward. */
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
] as const;

/** Follows every line from square to square until it closes. */
function linesIn({ numbers, across }: Net): Offset[][] {
  // One more row of squares lies round the net. Beyond its corners there is nothing at all.
  const wide = across + 2;
  const at = (x: number, y: number) => {
    const isOut = x < 0 || y < 0 || x >= across || y >= across;
    return isOut ? Number.NEGATIVE_INFINITY : (numbers[y * across + x] as number);
  };
  /** For the side of a square where a line comes in, the one where it goes out. A side has a number of its own. */
  const goesOn = new Map<number, number>();
  const places = new Map<number, Offset>();
  const sideOf = (x: number, y: number, side: number) => {
    // The upper side of a square is the lower one of the square above it, and the right one is the left one of the next.
    if (side === 0) return 2 * ((y + 1) * wide + x + 1);
    if (side === 1) return 2 * ((y + 1) * wide + x + 2) + 1;
    if (side === 2) return 2 * ((y + 2) * wide + x + 1);
    return 2 * ((y + 1) * wide + x + 1) + 1;
  };
  for (let y = -1; y < across; y += 1) {
    for (let x = -1; x < across; x += 1) {
      const four = CORNERS.map(([right, up]) => at(x + right, y + up));
      const isIn = four.map((number) => number > 0);
      const many = isIn.filter(Boolean).length;
      if (many === 0 || many === 4) continue;
      // Going round leftward, a line comes in where the corners go over from nothing to something, and leaves with what
      // it goes round on its left.
      const [ins, outs]: [number[], number[]] = [[], []];
      for (let side = 0; side < 4; side += 1) {
        const [from, to] = [side, (side + 1) % 4];
        if (isIn[from] === isIn[to]) continue;
        const key = sideOf(x, y, side);
        if (!places.has(key)) places.set(key, crossing(x, y, side, four[from] as number, four[to] as number));
        // What lies to the left of a line that leaves over a side is the corner at the far end of that side.
        (isIn[to] ? outs : ins).push(side);
      }
      if (ins.length === 1) {
        goesOn.set(sideOf(x, y, ins[0] as number), sideOf(x, y, outs[0] as number));
        continue;
      }
      // Two corners across from each other are something. Their middle says whether they hang together.
      const sum = four.reduce((all, number) => all + number, 0);
      const hangTogether = sum > 0;
      for (const side of ins) {
        const next = hangTogether ? (side + 1) % 4 : (side + 3) % 4;
        goesOn.set(sideOf(x, y, side), sideOf(x, y, next));
      }
    }
  }
  const lines: Offset[][] = [];
  for (const start of [...goesOn.keys()]) {
    const line: Offset[] = [];
    let side: number | undefined = start;
    while (side !== undefined && goesOn.has(side)) {
      const place = places.get(side) as Offset;
      const before = line.at(-1);
      if (!before || before[0] !== place[0] || before[1] !== place[1]) line.push(place);
      const next: number | undefined = goesOn.get(side);
      goesOn.delete(side);
      side = next;
    }
    const [first, last] = [line[0], line.at(-1)];
    if (first && last && line.length > 1 && first[0] === last[0] && first[1] === last[1]) line.pop();
    if (line.length > 2) lines.push(line);
  }
  return lines;
}

/** Where a line crosses a side of a square: where the number would be 0. */
function crossing(x: number, y: number, side: number, from: number, to: number): Offset {
  const [[fromX, fromY], [toX, toY]] = [CORNERS[side], CORNERS[(side + 1) % 4]] as [Offset, Offset];
  let share = from / (from - to);
  if (from === Number.NEGATIVE_INFINITY) share = 1;
  else if (to === Number.NEGATIVE_INFINITY) share = 0;
  return [x + fromX + share * (toX - fromX), y + fromY + share * (toY - fromY)];
}

/** The area that a line goes round: more than 0 where it lies to its left. */
export function areaOf(line: readonly Offset[]): number {
  let twice = 0;
  let [x, y] = line.at(-1) as Offset;
  for (const [toX, toY] of line) {
    twice += x * toY - toX * y;
    [x, y] = [toX, toY];
  }
  return twice / 2;
}

function isInside(line: readonly Offset[], [x, y]: Offset): boolean {
  let isIn = false;
  let [fromX, fromY] = line.at(-1) as Offset;
  for (const [toX, toY] of line) {
    if (fromY > y !== toY > y && x < fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX)) isIn = !isIn;
    [fromX, fromY] = [toX, toY];
  }
  return isIn;
}

/**
 * One line round something and round the holes in it. It is cut open from each hole to the line on its right, and runs along
 * the cut on both ways. The hole that reaches furthest to the right comes first, so that no cut meets a hole that is left.
 */
function openedTo(round: Outline, holes: readonly Offset[][]): Outline {
  let { line, cuts } = round;
  const furthest = holes.map((hole) => {
    const from = hole.reduce((best, [x], at) => (x > (hole[best] as Offset)[0] ? at : best), 0);
    return { hole, from, x: (hole[from] as Offset)[0] };
  });
  for (const { hole, from } of furthest.sort((one, other) => other.x - one.x)) {
    const to = seenFrom(line, hole[from] as Offset);
    if (to === undefined) continue;
    const roundHole = [...hole.slice(from), ...hole.slice(0, from + 1)];
    line = [...line.slice(0, to + 1), ...roundHole, ...line.slice(to)];
    cuts = [...cuts.slice(0, to), true, ...hole.map(() => false), true, ...cuts.slice(to)];
  }
  return { line, cuts };
}

/** The corner of a line that a place inside it can be joined to with nothing in between, straight to the right or nearly. */
function seenFrom(line: readonly Offset[], [x, y]: Offset): number | undefined {
  let [nearest, best] = [Number.POSITIVE_INFINITY, -1];
  for (let at = 0; at < line.length; at += 1) {
    const [one, other] = [line[at], line[(at + 1) % line.length]] as [Offset, Offset];
    // The line has what it goes round on its left, so on its way up it bounds that on the right.
    if (one[1] > y || other[1] < y || one[1] === other[1]) continue;
    const meets = one[0] + ((y - one[1]) / (other[1] - one[1])) * (other[0] - one[0]);
    if (meets < x || meets >= nearest) continue;
    nearest = meets;
    best = one[0] > other[0] ? at : (at + 1) % line.length;
  }
  if (best < 0) return undefined;
  // Whatever reaches into the triangle between the two and where the way straight to the right ends is seen first.
  const corner = line[best] as Offset;
  let [found, steepest, close] = [best, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  for (const [at, [toX, toY]] of line.entries()) {
    if (toX < x || !isWithin([toX, toY], [x, y], [nearest, y], corner) || !opensTo(line, at, [x, y]))
      continue;
    const away = toX - x;
    const steep = away === 0 ? Number.POSITIVE_INFINITY : Math.abs(toY - y) / away;
    if (steep < steepest || (steep === steepest && away < close))
      [found, steepest, close] = [at, steep, away];
  }
  return found;
}

/**
 * Whether a place lies in the corner that a line makes, on its left. Once a line runs along a cut on both ways, it comes
 * through one place twice, and only one of the two corners there has the place in it.
 */
function opensTo(line: readonly Offset[], at: number, place: Offset): boolean {
  const corner = line[at] as Offset;
  const [before, after] = [line.at(at - 1), line[(at + 1) % line.length]] as [Offset, Offset];
  const [ofOne, ofOther] = [turn(before, corner, place), turn(corner, after, place)];
  return turn(before, corner, after) > 0 ? ofOne > 0 && ofOther > 0 : ofOne > 0 || ofOther > 0;
}

function isWithin(place: Offset, a: Offset, b: Offset, c: Offset): boolean {
  const turns = [turn(a, b, place), turn(b, c, place), turn(c, a, place)];
  return turns.every((one) => one >= 0) || turns.every((one) => one <= 0);
}

function turn([aX, aY]: Offset, [bX, bY]: Offset, [cX, cY]: Offset): number {
  return (bX - aX) * (cY - aY) - (cX - aX) * (bY - aY);
}
