/* What tests ask of drawn pictures: how alike two of them are, and which colour a part of one has. */

/** The pixels of a picture from the top left on, as red, green, blue and one more for each. */
export type Pixels = Uint8Array;

export interface Size {
  readonly across: number;
  readonly down: number;
}

/** The mean colour of all the pixels whose distance from the middle, in widths, is a wanted one. */
export function meanWhere(
  isWanted: (away: number) => boolean,
  picture: Pixels,
  { across, down }: Size,
): number[] {
  const wanted: number[] = [];
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const away = Math.hypot(column + 0.5 - across / 2, row + 0.5 - down / 2) / Math.min(across, down);
      if (isWanted(away)) wanted.push(4 * (row * across + column));
    }
  }
  return [0, 1, 2].map((part) => {
    return wanted.reduce((sum, at) => sum + (picture[at + part] as number), 0) / wanted.length;
  });
}

/** How much each pixel differs from the one on its left, on the mean, where the distance from the middle is a wanted one. */
export function roughWhere(
  isWanted: (away: number) => boolean,
  picture: Pixels,
  { across, down }: Size,
): number {
  let [all, count] = [0, 0];
  for (let row = 0; row < down; row += 1) {
    for (let column = 1; column < across; column += 1) {
      const away = Math.hypot(column + 0.5 - across / 2, row + 0.5 - down / 2) / Math.min(across, down);
      if (!isWanted(away)) continue;
      const at = 4 * (row * across + column) + 1;
      all += Math.abs((picture[at] as number) - (picture[at - 4] as number));
      count += 1;
    }
  }
  return all / count;
}

/** By how much two colours differ in the one of their three parts that differs the most. */
export function apart(one: readonly number[], other: readonly number[]): number {
  return Math.max(...one.map((part, at) => Math.abs(part - (other[at] as number))));
}

/** By how much the squares of so many pixels differ between two pictures: the most that any of them does. */
export function mostBetween(one: Pixels, other: Pixels, { across, down }: Size, size = 1): number {
  let most = 0;
  for (let top = 0; top + size <= down; top += size) {
    for (let left = 0; left + size <= across; left += size) {
      for (const part of [0, 1, 2]) {
        let differs = 0;
        for (let row = top; row < top + size; row += 1) {
          for (let column = left; column < left + size; column += 1) {
            const at = 4 * (row * across + column) + part;
            differs += (one[at] as number) - (other[at] as number);
          }
        }
        most = Math.max(most, Math.abs(differs) / size ** 2);
      }
    }
  }
  return most;
}
