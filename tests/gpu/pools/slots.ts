/** How many slots each pool has, and the size of the small picture that a slot of the second holds. */
export const SLOTS = 5;
export const PICTURE = { width: 2, height: 3 };

/** What stands in a slot: a colour for each pixel of its picture, and one more for its numbers. */
export function colourOf(slot: number, pixel: number | 'numbers'): readonly [number, number, number] {
  return [40 * slot + 10, pixel === 'numbers' ? 240 : 30 * pixel + 5, 255 - 40 * slot];
}

/** More slots than a texture has layers, so in this pool three of them lie side by side, and three below each other. */
export const SHEETS = 300;
export const ACROSS = 3;

/** What a pixel of a sheet holds. The pixels are counted along a row, and then row by row. */
export function colourInSheet(sheet: number, pixel: number): readonly [number, number, number] {
  return [sheet % 256, 100 * Math.floor(sheet / 256) + pixel, 64];
}

/** How bricks are piled up in the last pool. Each is a cube of two pixels a side, and no two sides are alike in length. */
export const PILE = [3, 2, 4] as const;
export const SIDE = 2;
export const BRICKS = PILE[0] * PILE[1] * PILE[2];

/** What a pixel of a brick holds. The pixels of a brick are counted along a row, then row by row, then layer by layer. */
export function colourInBrick(brick: number, pixel: number): readonly [number, number, number] {
  return [10 * brick + 3, 30 * pixel + 7, 128];
}
