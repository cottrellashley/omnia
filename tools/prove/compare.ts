/*
 * Holds two pictures of one and the same view against each other, and says how far apart they are as an eye would see it:
 * by how many pixels something has moved, and by how much the light has changed.
 */

/** A picture as a screen shows it: red, green, blue and one more byte for each pixel, in rows from the top down. */
export interface Pixels {
  readonly across: number;
  readonly down: number;
  readonly bytes: Uint8Array | Uint8ClampedArray;
}

/** A place in a picture, in pixels from its left and its top. */
export type Pixel = readonly [x: number, y: number];

export interface Jump {
  /** How far something has moved, in pixels, where it moved the most. */
  readonly pixels: number;
  /** The middle of the patch in which it did. */
  readonly at: Pixel;
}

/** Pictures are compared in patches of so many pixels a side. Each overlaps the next by half. */
const PATCH = 16;

/**
 * A change by so many steps of 255 over a whole flat patch is as much as an outline that moves by a quarter of a pixel.
 * One step is what no eye finds, and three is what most do.
 */
const [FLAT, QUARTER] = [2, 0.25];

/**
 * How much of the steepness of a pixel counts even where the picture is flat. Without it a patch in which nothing is to
 * be seen would tell of a move from the last digit of its light.
 */
const LEAST = (Math.SQRT2 * FLAT) / QUARTER;

/**
 * Says where two pictures differ the most, as a length: how far an outline would have to move to change the picture by
 * as much. It is never less than that. The sharper the outline the more it is, and at the most twice as much.
 *
 * Where a picture moves by a little, each pixel changes by that times its steepness. So the length follows from how much
 * a patch has changed and how steep it is. Of all ways to move, half of the steepness lies along any one of them.
 */
export function jumpBetween(one: Pixels, other: Pixels): Jump {
  if (one.across !== other.across || one.down !== other.down) {
    throw new Error('Two pictures of different sizes cannot be held against each other.');
  }
  const { across, down } = one;
  const half = PATCH / 2;
  const [cellsAcross, cellsDown] = [Math.ceil(across / half), Math.ceil(down / half)];
  const changes = new Float64Array(cellsAcross * cellsDown);
  const steepness = new Float64Array(cellsAcross * cellsDown);
  for (let y = 0; y < down; y += 1) {
    for (let x = 0; x < across; x += 1) {
      const at = 4 * (y * across + x);
      const cell = Math.floor(y / half) * cellsAcross + Math.floor(x / half);
      for (let colour = at; colour < at + 3; colour += 1) {
        const change = byte(one, colour) - byte(other, colour);
        changes[cell] = (changes[cell] ?? 0) + change * change;
        steepness[cell] =
          (steepness[cell] ?? 0) + (steep(one, x, y, colour) + steep(other, x, y, colour)) / 2;
      }
    }
  }
  let most: Jump = { pixels: 0, at: [0, 0] };
  for (let down = 0; down < Math.max(1, cellsDown - 1); down += 1) {
    for (let right = 0; right < Math.max(1, cellsAcross - 1); right += 1) {
      const cells = [0, 1].flatMap((below) => {
        return [0, 1].map((beside) => (down + below) * cellsAcross + right + beside);
      });
      const [changed, steepest] = [changes, steepness].map((all) => {
        return cells.reduce((sum, cell) => sum + (all[cell] ?? 0), 0);
      }) as [number, number];
      const pixels = Math.sqrt((2 * changed) / (steepest + 3 * PATCH * PATCH * LEAST * LEAST));
      if (pixels > most.pixels) most = { pixels, at: [(right + 1) * half, (down + 1) * half] };
    }
  }
  return most;
}

/** The square of how fast one colour changes from pixel to pixel. */
function steep(picture: Pixels, x: number, y: number, colour: number): number {
  const { across, down } = picture;
  const row = 4 * across;
  const right = byte(picture, colour + (x + 1 < across ? 4 : 0)) - byte(picture, colour - (x > 0 ? 4 : 0));
  const up = byte(picture, colour + (y + 1 < down ? row : 0)) - byte(picture, colour - (y > 0 ? row : 0));
  return (right * right + up * up) / 4;
}

/** A round piece of a picture, in pixels. */
export interface Disc {
  readonly middle: Pixel;
  readonly radius: number;
}

/** How much light comes from a piece of a picture, as a share of what a white piece would give. */
export function lightFrom(picture: Pixels, { middle: [x, y], radius }: Disc): number {
  const { across, down } = picture;
  const [left, right] = [Math.max(0, Math.floor(x - radius)), Math.min(across, Math.ceil(x + radius))];
  const [top, bottom] = [Math.max(0, Math.floor(y - radius)), Math.min(down, Math.ceil(y + radius))];
  let [sum, many] = [0, 0];
  for (let row = top; row < bottom; row += 1) {
    for (let column = left; column < right; column += 1) {
      if (Math.hypot(column + 0.5 - x, row + 0.5 - y) > radius) continue;
      const at = 4 * (row * across + column);
      sum += 0.2126 * lit(picture, at) + 0.7152 * lit(picture, at + 1) + 0.0722 * lit(picture, at + 2);
      many += 1;
    }
  }
  return many === 0 ? 0 : sum / many;
}

function byte({ bytes }: Pixels, at: number): number {
  return bytes[at] ?? 0;
}

/** The light that a screen gives for each byte. */
const LIT = Float64Array.from({ length: 256 }, (_, byte) => {
  const share = byte / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
});

function lit(picture: Pixels, at: number): number {
  return LIT[byte(picture, at)] ?? 0;
}
