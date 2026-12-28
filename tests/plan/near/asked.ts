import { FACES, type Tile } from '../../../contract/tiles.ts';
import { middleOn, type OnFace, onTiles } from '../../../engine/plan/near.ts';
import { Rows } from '../../../engine/plan/rows.ts';
import { type Close, firstOf } from './close.ts';

/** What the shader is asked about one pixel. */
export interface Asked {
  readonly close: Close;
  readonly pixel: OnFace;
  readonly level: number;
  /** How many levels over that one the place is asked for as well. */
  readonly levels: number;
  /** What four pixels of a grid hold round the place, in the order in which textureGather gives them. */
  readonly four: readonly number[];
}

/** The words of 4 bytes in a question and in an answer, by the rules of WGSL. */
export const [QUESTION, ANSWER] = [72, 24] as const;

/** The questions as the shader reads them, all in one row of bytes. */
export function written(all: readonly Asked[]): Uint32Array<ArrayBuffer> {
  const rows = new Rows(all.length, QUESTION);
  for (const { close, pixel, level, levels, four } of all) {
    const at = rows.add() as number;
    const { axes, globe } = close;
    const [right, up, toward] = globe.at;
    const middle = middleOn(axes, globe);
    rows.axes(at, axes);
    rows.broken(at + 12, ...middle.way, 0, ...middle.further, 0);
    rows.broken(at + 20, right, up, toward, globe.radius, ...pixel);
    const { radius } = globe;
    rows.broken(at + 26, right * right + up * up + (toward - radius) * (toward + radius));
    rows.whole(at + 27, level);
    for (const face of FACES.keys()) {
      const first = firstOf(middle, face, level);
      const { pixel, share } = onTiles(middle, first);
      rows.whole(at + 28 + 4 * face, ...pixel);
      rows.broken(at + 30 + 4 * face, ...share);
      rows.whole(at + 52 + 2 * face, first.x, first.y);
    }
    rows.whole(at + 64, levels);
    rows.broken(at + 68, ...four);
  }
  return rows.written;
}

/** A place on the tiles of a face, as `OnTile` in kit/shaders/near.wgsl holds it. */
export interface OnTile {
  readonly tile: OnFace;
  readonly pixel: OnFace;
  readonly share: OnFace;
}

/** What the shader says of one pixel. */
export interface Told {
  readonly share: OnFace;
  readonly steps: readonly number[];
  readonly face: number;
  readonly place: OnTile;
  readonly over: OnTile;
  readonly four: { readonly first: OnFace; readonly share: OnFace };
}

/** Reads what the shader has written, from the same bytes once as whole numbers and once as others. */
export function readBack(bytes: ArrayBuffer): Told[] {
  const [whole, broken] = [new Int32Array(bytes), new Float32Array(bytes)];
  return Array.from({ length: whole.length / ANSWER }, (_, one) => {
    const two = (from: Int32Array | Float32Array, word: number): OnFace => {
      const at = one * ANSWER + word;
      return [from[at] as number, from[at + 1] as number];
    };
    const onTile = (word: number): OnTile => {
      return { tile: two(whole, word), pixel: two(whole, word + 2), share: two(broken, word + 4) };
    };
    const at = one * ANSWER;
    return {
      share: two(broken, 0),
      steps: [...broken.subarray(at + 4, at + 7)],
      face: whole[at + 7] as number,
      place: onTile(8),
      over: onTile(14),
      four: { first: two(whole, 20), share: two(broken, 22) },
    };
  });
}

/** The first tile that the page has told the shader of, on the face that a pixel turned out to lie on. */
export function firstFor({ close, level }: Asked, face: number): Tile {
  return firstOf(middleOn(close.axes, close.globe), face, level);
}
