import type { Offset } from '../../../contract/plane.ts';

/** Three corners of a line that closes, by their places in it. */
export interface Triangle {
  readonly corners: readonly [first: number, second: number, third: number];
  /**
   * Whether the side from the first corner to the second lies on the line itself, and the same for the side to the third
   * and for the one back to the first. The other sides are cuts, with another triangle or another piece behind them.
   */
  readonly onLine: readonly [boolean, boolean, boolean];
}

/**
 * Cuts all that a line goes round into triangles, one fewer than two for its corners. It takes off one corner after
 * another that nothing else reaches into. The line goes round leftward, and its places are whole steps, so that no sum
 * here is ever rounded.
 *
 * The line may touch itself. Where it crosses itself there may be no such corner. Then the one goes whose going changes the
 * least, so that this always ends. Every corner is kept, so a triangle may have no area. It closes the crack that a chip
 * would leave between its neighbours.
 *
 * `cuts` says for each corner whether the way to the next one is a cut itself. Without it none is.
 */
export function trianglesIn(line: readonly Offset[], cuts?: readonly boolean[]): Triangle[] {
  const many = line.length;
  if (many < 3) return [];
  const [x, y] = [Float64Array.from(line, ([east]) => east), Float64Array.from(line, ([, north]) => north)];
  const next = Int32Array.from(line, (_, at) => (at + 1) % many);
  const before = Int32Array.from(line, (_, at) => (at + many - 1) % many);
  /** Whether the way from a corner to the one after it lies on the line. */
  const isOnLine = Uint8Array.from(line, (_, at) => (cuts?.[at] ? 0 : 1));

  /** Twice the area of a triangle: more than 0 where its corners go round leftward. */
  const turn = (a: number, b: number, c: number) => {
    const [fromX, fromY] = [x[a] as number, y[a] as number];
    return (
      ((x[b] as number) - fromX) * ((y[c] as number) - fromY) -
      ((x[c] as number) - fromX) * ((y[b] as number) - fromY)
    );
  };
  const isSame = (a: number, b: number) => x[a] === x[b] && y[a] === y[b];
  /** The corners where the line turns to the right, or goes straight on. Only those can reach into a corner. */
  let hollow: number[] = [];
  const isHollow = new Uint8Array(many);
  const look = (at: number) => {
    isHollow[at] = turn(before[at] as number, at, next[at] as number) <= 0 ? 1 : 0;
  };
  for (let at = 0; at < many; at += 1) {
    look(at);
    if (isHollow[at]) hollow.push(at);
  }

  /** Whether the line goes on from one place on a corner of a triangle into what lies between the two sides there. */
  const goesInto = (from: number, side: number, corner: number, other: number) => {
    return [before[from] as number, next[from] as number].some((to) => {
      return turn(side, corner, to) > 0 && turn(corner, other, to) > 0;
    });
  };
  /** Whether nothing of the line reaches into a corner that turns to the left. */
  const isFree = (a: number, b: number, c: number) => {
    const [left, right] = [
      Math.min(x[a] as number, x[b] as number, x[c] as number),
      Math.max(x[a] as number, x[b] as number, x[c] as number),
    ];
    const [low, high] = [
      Math.min(y[a] as number, y[b] as number, y[c] as number),
      Math.max(y[a] as number, y[b] as number, y[c] as number),
    ];
    for (const at of hollow) {
      const [east, north] = [x[at] as number, y[at] as number];
      if (east < left || east > right || north < low || north > high) continue;
      if (!isHollow[at] || at === a || at === b || at === c) continue;
      if (isSame(at, b)) {
        if (goesInto(at, a, b, c)) return false;
      } else if (isSame(at, a)) {
        if (goesInto(at, c, a, b)) return false;
      } else if (isSame(at, c)) {
        if (goesInto(at, b, c, a)) return false;
      } else if (turn(a, b, at) >= 0 && turn(b, c, at) >= 0 && turn(c, a, at) >= 0) return false;
    }
    return true;
  };

  const triangles: Triangle[] = [];
  const takeOff = (at: number) => {
    const [a, c] = [before[at] as number, next[at] as number];
    const isLast = next[c] === a;
    triangles.push({
      corners: [a, at, c],
      onLine: [isOnLine[a] === 1, isOnLine[at] === 1, isLast && isOnLine[c] === 1],
    });
    next[a] = c;
    before[c] = a;
    isOnLine[a] = 0;
    isHollow[at] = 0;
    for (const one of [a, c]) {
      const was = isHollow[one];
      look(one);
      // A corner that has become hollow only now is new to the list. That happens where a line crosses itself.
      if (isHollow[one] && !was) hollow.push(one);
    }
  };

  let left = many;
  let at = 0;
  let idle = 0;
  while (left > 3) {
    const [a, c] = [before[at] as number, next[at] as number];
    const bend = turn(a, at, c);
    if (bend === 0 || (bend > 0 && isFree(a, at, c))) {
      takeOff(at);
      left -= 1;
      idle = 0;
      // The next one along is left for later, so that no fan of splinters grows round one corner.
      at = next[c] as number;
      if (left % 64 === 0) hollow = hollow.filter((one) => isHollow[one]);
      continue;
    }
    at = c;
    idle += 1;
    if (idle <= left) continue;
    let least = at;
    for (let count = 0, one = at; count < left; count += 1, one = next[one] as number) {
      const size = (of: number) => Math.abs(turn(before[of] as number, of, next[of] as number));
      if (size(one) < size(least)) least = one;
    }
    at = next[least] as number;
    takeOff(least);
    left -= 1;
    idle = 0;
  }
  takeOff(at);
  return triangles;
}
