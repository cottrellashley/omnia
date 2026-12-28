/** Undoes one fold of a plane in the obvious way: one lift after another, each over the whole plane, and then the rows sorted. */
export function unfoldedOnce(
  folded: Float32Array,
  across: number,
  length: number,
  undoes: readonly number[],
): Float32Array {
  const numbers = Float32Array.from(folded);
  const half = Math.ceil(length / 2);
  const isFirstHalf = (row: number) => row < half;
  /** The rows beside a row are of the other half. At an end, the one that is there counts twice. */
  const beside = (row: number): readonly [number, number] => {
    const last = length - half - 1;
    if (isFirstHalf(row)) return [half + Math.max(0, row - 1), half + Math.min(last, row)];
    return [row - half, Math.min(half - 1, row - half + 1)];
  };
  for (const [at, share] of undoes.entries()) {
    for (let row = 0; row < length; row += 1) {
      // The lifts are undone for the first half and the second in turn, beginning with the first.
      if (isFirstHalf(row) !== (at % 2 === 0)) continue;
      const [before, after] = beside(row);
      for (let column = 0; column < length; column += 1) {
        const [one, other] = [before, after].map((it) => numbers[it * across + column]) as [number, number];
        numbers[row * across + column] = (numbers[row * across + column] as number) + share * (one + other);
      }
    }
  }
  const aside = new Float32Array(folded.length);
  for (let row = 0; row < length; row += 1) {
    const from = isFirstHalf(row) ? 2 * row : 2 * (row - half) + 1;
    for (let column = 0; column < length; column += 1) {
      aside[column * across + from] = numbers[row * across + column] as number;
    }
  }
  return aside;
}
