/** The heights of one plain tile, from 0 to 1. Its edges fit each other, so any tile can lie beside any other. */

/** Each wave goes so many times round across the tile and down it, and is so strong. */
const WAVES = [
  [1, 0, 0.22],
  [0, 1, 0.2],
  [1, 1, 0.16],
  [2, -1, 0.13],
  [1, 3, 0.09],
  [5, 2, 0.05],
  [3, -7, 0.03],
] as const;

/** The height at a place, counted in tiles. */
export function heightAt(across: number, down: number): number {
  let height = 0.5;
  for (const [x, y, strength] of WAVES) {
    height += 0.57 * strength * Math.sin(2 * Math.PI * (x * across + y * down) + 3 * x + y);
  }
  return height;
}

/** The heights of a tile as a picture, row by row. */
export function pictureOfHeights(pixels: number): Uint8Array<ArrayBuffer> {
  const picture = new Uint8Array(pixels * pixels);
  for (let at = 0; at < picture.length; at += 1) {
    picture[at] = Math.round(255 * heightAt((at % pixels) / pixels, Math.floor(at / pixels) / pixels));
  }
  return picture;
}
