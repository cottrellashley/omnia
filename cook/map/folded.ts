import { deflateRawSync, inflateRawSync } from 'node:zlib';
import type { Checked } from '../../contract/checked.ts';

/*
 * The file of a sheet that is folded. Its tiles stand one after another, in rows from the top down, each row from the left
 * to the right. Each tile is 4 bytes that say how many come next, the lowest byte first, and then so many bytes: what
 * `asFolded` or `timesAsFolded` writes, packed with deflate, with nothing round it.
 *
 * A sheet that tells how the ground was before leaves out each tile whose ground was always as it is. Nothing comes after
 * the 4 bytes of such a tile.
 */

/** A tile that is folded, or nothing where its ground was always as it is. */
export type FoldedTile = Uint8Array | undefined;

/** So many bytes say how long a tile is. */
const LENGTH = 4;
/** Nobody waits for this packing, so it takes its time. */
const EFFORT = 9;

export function foldedFile(tiles: readonly FoldedTile[]): Uint8Array<ArrayBuffer> {
  const packed = tiles.map((tile) => (tile ? deflateRawSync(tile, { level: EFFORT }) : new Uint8Array()));
  const file = new Uint8Array(packed.reduce((sum, { length }) => sum + LENGTH + length, 0));
  let at = 0;
  for (const tile of packed) {
    new DataView(file.buffer).setUint32(at, tile.length, true);
    file.set(tile, at + LENGTH);
    at += LENGTH + tile.length;
  }
  return file;
}

/** What a file of tiles can hold. */
export interface TilesTold {
  /** The lengths in bytes that a tile can have. */
  readonly bytes: readonly number[];
  /** Whether it may leave some tiles out. */
  readonly canLack?: boolean;
}

/** The tiles in a file, which should hold so many, or what is wrong with it. */
export function tilesInFolded(
  file: Uint8Array<ArrayBuffer>,
  count: number,
  { bytes, canLack = false }: TilesTold,
): Checked<readonly FoldedTile[]> {
  const tiles: FoldedTile[] = [];
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let at = 0;
  while (at + LENGTH <= file.length) {
    const length = view.getUint32(at, true);
    const packed = file.subarray(at + LENGTH, at + LENGTH + length);
    at += LENGTH + length;
    if (length === 0 && canLack) {
      tiles.push(undefined);
      continue;
    }
    const tile = packed.length === length ? inflated(packed) : undefined;
    if (!tile || !bytes.includes(tile.length)) {
      return {
        fault: `Tile ${tiles.length + 1} in it is broken off, or was folded by another version of this tool.`,
      };
    }
    tiles.push(tile);
  }
  if (tiles.length === count) return { value: tiles };
  return { fault: `It holds ${tiles.length} tiles, and its recipe says ${count}.` };
}

function inflated(packed: Uint8Array): Uint8Array | undefined {
  try {
    return new Uint8Array(inflateRawSync(packed));
  } catch {
    return undefined;
  }
}
