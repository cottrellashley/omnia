import type { SpecimenHeader } from '../../../contract/pages.ts';
import {
  BYTES_A_ROW,
  FORMS,
  type OpenSpecimen,
  type PieceOnPage,
  ROWS,
  type Some,
} from '../../../contract/specimen-page.ts';

/*
 * The solids of a sample of matter as triangles.
 *
 * Its page says of a solid only which flat sides it lies behind. To find where a line of sight goes into it, a chip has to
 * ask each of them, for every pixel of the square round it. It draws triangles far faster than that. So they are made out
 * of the sides on the visitor's machine, once the page is there.
 */

export interface SolidFaces {
  /** Four numbers for each corner: where it lies in its piece, and which form of the piece its solid is. */
  readonly corners: Float32Array<ArrayBuffer>;
  /** Three corners for each triangle. Seen from outside they run against the clock. */
  readonly triangles: Uint16Array<ArrayBuffer>;
  readonly pieces: readonly PieceFaces[];
}

/** What of a piece is drawn as triangles. */
export interface PieceFaces {
  /** Which of the numbers in `triangles` are its own. */
  readonly own: Some;
  /** Whether nothing else of the piece hides what lies behind it: no ball, no rod, and no solid that a knife cuts. */
  readonly isAll: boolean;
}

/** What a corner takes, and what a triangle takes. */
export const BYTES_OF_FACES = { corner: 16, triangle: 6 } as const;
const NUMBERS_A_CORNER = 4;
/** The most that the solids of one page have together. The cook writes no page with more. */
export const MOST_FACES = { corners: 8_192, triangles: 16_384 } as const;

/**
 * Corners that lie closer than this are one, in shares of the radius of the solid. A page tells each side in 32 bits, so four
 * that should meet in one corner miss each other by a little.
 */
const SAME = 1e-5;

/** Makes the triangles of all solids that are drawn whole. What a knife may cut open, and what is clear, is left out. */
export function facesOf(header: SpecimenHeader, { entry, rows }: OpenSpecimen): SolidFaces {
  const numbers = new Float32Array(rows.buffer, rows.byteOffset, rows.byteLength / 4);
  const whole = new Uint32Array(rows.buffer, rows.byteOffset, rows.byteLength / 4);
  const rowOf = (row: number) => (row * BYTES_A_ROW) / 4;
  const corners: number[] = [];
  const triangles: number[] = [];

  function solidsOf({ forms: [first, count], inTheWay }: PieceOnPage): PieceFaces {
    const start = triangles.length;
    let others = 0;
    for (let nth = 0; nth < count; nth += 1) {
      const row = rowOf(ROWS.form * (first + nth));
      const [sort, sides] = [whole[row + 10] ?? 0, whole[row + 11] ?? 0];
      if ((entry.surfaces[sort >>> 8]?.clear ?? 0) > 0) continue;
      if ((sort & 0xff) !== FORMS.solid || inTheWay === 'is cut') {
        others += 1;
        continue;
      }
      const from = rowOf(ROWS.form * header.forms + (sides & 0xffff));
      const [x = 0, y = 0, z = 0, radius = 0] = numbers.subarray(row, row + 4);
      const flat = numbers.subarray(from, from + rowOf(sides >>> 16));
      const solid = solidBehind(flat, radius);
      const before = corners.length / NUMBERS_A_CORNER;
      for (let at = 0; at < solid.corners.length; at += 3) {
        const [right = 0, up = 0, out = 0] = solid.corners.slice(at, at + 3);
        corners.push(x + right, y + up, z + out, nth);
      }
      for (const corner of solid.triangles) triangles.push(before + corner);
    }
    return { own: [start, triangles.length - start], isAll: others === 0 };
  }

  const pieces = entry.pieces.map(solidsOf);
  return { corners: new Float32Array(corners), triangles: new Uint16Array(triangles), pieces };
}

/**
 * The corners and the triangles of what lies behind all of these sides: the way out of each, and how far it lies from the
 * middle. All of it lies within the radius.
 */
export function solidBehind(
  sides: ArrayLike<number>,
  radius: number,
): { readonly corners: readonly number[]; readonly triangles: readonly number[] } {
  const corners: number[] = [];
  const triangles: number[] = [];
  /** The number of a corner, which may have been met at another side already. So no gap opens between two sides. */
  const numberOf = (x: number, y: number, z: number): number => {
    for (let at = 0; at < corners.length; at += 3) {
      const [dx, dy, dz] = [
        x - (corners[at] as number),
        y - (corners[at + 1] as number),
        z - (corners[at + 2] as number),
      ];
      if (dx * dx + dy * dy + dz * dz < (SAME * radius) ** 2) return at / 3;
    }
    corners.push(x, y, z);
    return corners.length / 3 - 1;
  };
  for (let own = 0; own < sides.length; own += 4) {
    let face = squareOn(sides, own, 2 * radius);
    for (let other = 0; other < sides.length && face.length > 0; other += 4) {
      if (other !== own) face = cutBehind(face, sides, other);
    }
    const around: number[] = [];
    for (let at = 0; at < face.length; at += 3) {
      const corner = numberOf(face[at] as number, face[at + 1] as number, face[at + 2] as number);
      if (!around.includes(corner)) around.push(corner);
    }
    for (let at = 2; at < around.length; at += 1) {
      triangles.push(around[0] as number, around[at - 1] as number, around[at] as number);
    }
  }
  return { corners, triangles };
}

/** A square on one of the sides that reaches so far from its middle. From outside its corners run against the clock. */
function squareOn(sides: ArrayLike<number>, at: number, far: number): number[] {
  const [x, y, z, away] = [0, 1, 2, 3].map((nth) => sides[at + nth] as number) as [
    number,
    number,
    number,
    number,
  ];
  // The axis that leans the least toward the way out gives one way along the side, and the two of them the other.
  const [a, b, c] = Math.abs(x) < 0.6 ? [1, 0, 0] : [0, 1, 0];
  const across = [
    y * (c as number) - z * (b as number),
    z * (a as number) - x * (c as number),
    x * (b as number) - y * (a as number),
  ];
  // The cook counts these corners too, so this sum has to come out alike on every machine.
  const long = Math.sqrt(across.reduce((sum, part) => sum + part * part, 0));
  const [ux, uy, uz] = across.map((part) => (part / long) * far) as [number, number, number];
  const [vx, vy, vz] = [y * uz - z * uy, z * ux - x * uz, x * uy - y * ux];
  const [mx, my, mz] = [x * away, y * away, z * away];
  return [
    ...[mx - ux - vx, my - uy - vy, mz - uz - vz],
    ...[mx + ux - vx, my + uy - vy, mz + uz - vz],
    ...[mx + ux + vx, my + uy + vy, mz + uz + vz],
    ...[mx - ux + vx, my - uy + vy, mz - uz + vz],
  ];
}

/** What is left of a face behind one of the sides. */
function cutBehind(face: readonly number[], sides: ArrayLike<number>, side: number): number[] {
  const [x, y, z, far] = [sides[side], sides[side + 1], sides[side + 2], sides[side + 3]] as [
    number,
    number,
    number,
    number,
  ];
  const left: number[] = [];
  let [px, py, pz] = face.slice(-3) as [number, number, number];
  let before = px * x + py * y + pz * z - far;
  for (let at = 0; at < face.length; at += 3) {
    const [cx, cy, cz] = [face[at] as number, face[at + 1] as number, face[at + 2] as number];
    const here = cx * x + cy * y + cz * z - far;
    if (before <= 0 !== here <= 0) {
      const share = before / (before - here);
      left.push(px + (cx - px) * share, py + (cy - py) * share, pz + (cz - pz) * share);
    }
    if (here <= 0) left.push(cx, cy, cz);
    [px, py, pz, before] = [cx, cy, cz, here];
  }
  return left;
}
