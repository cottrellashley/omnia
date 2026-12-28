/** How many slots each pool has, and the size of the small picture that a slot of the second holds. */
export const SLOTS = 5;
export const PICTURE = { width: 2, height: 3 };

/** What stands in a slot: a colour for each pixel of its picture, and one more for its numbers. */
export function colourOf(slot: number, pixel: number | 'numbers'): readonly [number, number, number] {
  return [40 * slot + 10, pixel === 'numbers' ? 240 : 30 * pixel + 5, 255 - 40 * slot];
}
