import { FACES_A_PAGE, STAYS_A_PAGE } from '../../../contract/lives.ts';
import type { PageName } from '../../../contract/pages.ts';
import { BYTES_A_FACE, type OnRoofs } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_SOLID } from '../../../kit/templates/building/page.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';

/**
 * Where the buildings of a page stand on the chip. What the faces of one building share has the slot there that the table
 * of the page has. The faces themselves are as many as they are, so they stand on pieces of a shelf (D-0168).
 */
export interface BuildingPools {
  readonly faces: Shelves;
  readonly solids: BufferPool;
}

/** The faces of a page that is held. */
export interface FacesHeld {
  faces(page: PageName): FacesOfPage | undefined;
}

export interface FacesOfPage {
  /** The first piece that they stand on, counted over all shelves, and how many of them there are. */
  readonly first: number;
  readonly pieces: number;
  /**
   * How many of them are seen, how many there are with those that only throw shadows, and how many of both stand on roofs.
   * `ChipFaces` tells in which order they come.
   */
  readonly seen: number;
  readonly all: number;
  readonly onRoofs: OnRoofs;
  /** How far the highest of them reaches over the height that the page counts from, in metres. */
  readonly high: number;
}

/** So many bytes the faces of a page and what they share take at most, with the rows of its cover behind them. */
export const MOST_BYTES_OF_FACES = FACES_A_PAGE * BYTES_A_FACE + STAYS_A_PAGE * BYTES_A_SOLID;

/** A page takes whole pieces, of so many faces each. */
export const FACES_A_PIECE = 1024;
const BYTES_A_PIECE = FACES_A_PIECE * BYTES_A_FACE;
/** A shelf has room for so many of the fullest pages, and there are so many shelves at most. */
const PAGES_A_SHELF = 64;
export const SHELVES = 4;
/** The room for the pages of a world. The fullest page fills a block. */
export const ROOM_FOR_FACES = {
  blocks: SHELVES * PAGES_A_SHELF,
  inBlock: FACES_A_PAGE / FACES_A_PIECE,
} as const;
export const PIECES_A_SHELF = PAGES_A_SHELF * ROOM_FOR_FACES.inBlock;

/** So many pieces some faces need, with all that stands behind them. */
export function piecesFor({ byteLength }: ArrayBufferView): number {
  return Math.max(1, Math.ceil(byteLength / BYTES_A_PIECE));
}

/**
 * The faces of all pages. They stand on shelves, and each of those is made when the first page comes to it. So a globe
 * that shows no town keeps no room for one, and a town only as much as it fills.
 */
export interface Shelves {
  /** Those that have been made. */
  readonly made: readonly GPUBuffer[];
  /** Puts the faces of a page on the pieces from this one on. */
  write(first: number, faces: ArrayBufferView<ArrayBuffer>): void;
}

function makeShelves(chip: Chip): Shelves {
  const made: GPUBuffer[] = [];
  return {
    made,
    write(first, faces) {
      const shelf = Math.floor(first / PIECES_A_SHELF);
      while (made.length <= shelf) {
        const name = `faces of buildings, shelf ${made.length}`;
        const bytes = PIECES_A_SHELF * BYTES_A_PIECE;
        made.push(makeBufferPool(chip, name, { slots: 1, bytes, usage: GPUBufferUsage.STORAGE }).buffer);
      }
      const at = (first % PIECES_A_SHELF) * BYTES_A_PIECE;
      if (faces.byteLength > 0) chip.device.queue.writeBuffer(made[shelf] as GPUBuffer, at, faces);
    },
  };
}

export function makeBuildingPools(chip: Chip, slots: number): BuildingPools {
  return {
    faces: makeShelves(chip),
    solids: makeBufferPool(chip, 'what faces share', {
      slots,
      bytes: STAYS_A_PAGE * BYTES_A_SOLID,
      usage: GPUBufferUsage.STORAGE,
    }),
  };
}
