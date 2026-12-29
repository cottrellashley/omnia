import { deflateRawSync, inflateRawSync } from 'node:zlib';
import type { Checked } from '../../contract/checked.ts';

/*
 * The file of a sheet that is folded. Its tiles stand one after another, in rows from the top down, each row from the left
 * to the right. Each tile is 4 bytes that say how many come next, the lowest byte first, and then so many bytes: what
 * `asFolded` or `timesAsFolded` writes, packed with deflate, with nothing round it.
 */

/** So many bytes say how long a tile is. */
const LENGTH = 4;
/** Nobody waits for this packing, so it takes its time. */
const EFFORT = 9;

export function foldedFile(tiles: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const packed = tiles.map((tile) => deflateRawSync(tile, { level: EFFORT }));
  const file = new Uint8Array(packed.reduce((sum, { length }) => sum + LENGTH + length, 0));
  let at = 0;
  for (const tile of packed) {
    new DataView(file.buffer).setUint32(at, tile.length, true);
    file.set(tile, at + LENGTH);
    at += LENGTH + tile.length;
  }
  return file;
}

/** The tiles in a file, or what is wrong with it. It should hold so many, and each can have one of these lengths in bytes. */
export function tilesInFolded(
  file: Uint8Array<ArrayBuffer>,
  count: number,
  ...bytes: readonly number[]
): Checked<readonly Uint8Array[]> {
  const tiles: Uint8Array[] = [];
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let at = 0;
  while (at + LENGTH <= file.length) {
    const length = view.getUint32(at, true);
    const packed = file.subarray(at + LENGTH, at + LENGTH + length);
    const tile = packed.length === length ? inflated(packed) : undefined;
    if (!tile || !bytes.includes(tile.length)) {
      return {
        fault: `Tile ${tiles.length + 1} in it is broken off, or was folded by another version of this tool.`,
      };
    }
    tiles.push(tile);
    at += LENGTH + length;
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
