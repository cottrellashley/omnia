/*
 * Unfolding a plane of a picture. `pictures.ts` says what a fold is.
 *
 * A fold is undone by four lifts, and each of them gives every second row a share of the rows beside it. Made one after
 * another, each would go over the whole plane again. Here all four go down it together, each one row behind the one before,
 * so the plane is read once and written once. The same sums are made in the same order, and each is rounded to 32 bits at
 * the same place. So what comes out is the same to the last bit, on every machine.
 *
 * Every picture of ground goes through here on its way to the chip, and a zoom asks for hundreds of them in a second.
 */

const { fround } = Math;

/** The rows that the lifts are at, as far as they have got: one number for each column. */
interface RowsOfLifts {
  /** The row of the first half that comes next, after the first lift. */
  readonly next: Float32Array;
  /** The row of the second half before it, after the second lift. */
  readonly between: Float32Array;
  /** The row of the first half before that, after the third lift, which is as it was before the fold. */
  readonly done: Float32Array;
}

export function rowsOfLifts(across: number): RowsOfLifts {
  const row = () => new Float32Array(across);
  return { next: row(), between: row(), done: row() };
}

/**
 * Undoes one fold of a corner of a plane from the top down, and lays it on its side. Done twice, it is unfolded both ways.
 * The first half of the rows holds every second one, and the other half what tells the rest from them. `undoes` holds the
 * shares of the four lifts, in the order in which they are undone.
 */
export function unfoldOnce(
  from: Float32Array,
  to: Float32Array,
  across: number,
  length: number,
  [first, second, third, fourth]: readonly [number, number, number, number],
  { next, between, done }: RowsOfLifts,
): void {
  const half = (length + 1) >> 1;
  const others = length - half;
  // A neighbour that is not there is made up for by the other one, which then counts twice.
  for (let column = 0; column < length; column += 1) {
    const apart = from[half * across + column] as number;
    next[column] = (from[column] as number) + first * (apart + apart);
  }
  for (let at = 0; at < half; at += 1) {
    const isLast = at + 1 === half;
    const own = (half + Math.min(at, others - 1)) * across;
    const after = (half + Math.min(at + 1, others - 1)) * across;
    const below = (at + 1) * across;
    const hasOther = at < others;
    for (let column = 0; column < length; column += 1) {
      const row = next[column] as number;
      const before = between[column] as number;
      const apart = from[own + column] as number;
      const following = isLast
        ? row
        : fround((from[below + column] as number) + first * (apart + (from[after + column] as number)));
      const other = hasOther ? fround(apart + second * (row + following)) : before;
      const whole = fround(row + third * ((at === 0 ? other : before) + other));
      const put = column * across + 2 * at;
      to[put] = whole;
      if (at > 0) to[put - 1] = before + fourth * ((done[column] as number) + whole);
      if (isLast && hasOther) to[put + 1] = other + fourth * (whole + whole);
      next[column] = following;
      between[column] = other;
      done[column] = whole;
    }
  }
}
