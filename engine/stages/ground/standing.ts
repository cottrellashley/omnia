import type { PageName } from '../../../contract/pages.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { StaysNumbers, type TablesHeld } from '../../plan/lives.ts';
import type { Plan } from '../../plan/plan.ts';
import { type FacesHeld, PIECES_A_SHELF, ROOM_FOR_FACES, type Shelves } from './faces.ts';

/*
 * The pages of a picture with what stands on the ground. The buildings, the cover, the trees and all their shadows read the
 * same ones, so they are written down once for each picture.
 */

/** What a shader binds of one shelf. */
export interface ShelfRead {
  readonly faces: GPUBindingResource;
  /** Which page of the picture stands on each of its pieces. */
  readonly pageOfPiece: GPUBindingResource;
}

export interface Standing {
  /** The pages of the picture, as `StaysPage` in the kit has them. */
  readonly pages: GPUBindingResource;
  /** Takes in the pages of a plan, before the stages that draw them do. */
  take(plan: Plan, held: TablesHeld & FacesHeld): void;
  /** Which row speaks of a page, or nothing where the picture shows nothing of it. */
  rowOf(page: PageName): number | undefined;
  /**
   * What a stage binds for each shelf, made as `bind` says. It is asked for while a plan is taken in, because a shelf may
   * have come since, and nothing can be made while a picture is drawn.
   */
  onShelves(bind: (shelf: ShelfRead) => GPUBindGroup): () => readonly GPUBindGroup[];
}

/** There is room for so many pages in a picture. */
export function makeStanding(chip: Chip, shelves: Shelves, most: number): Standing {
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new StaysNumbers(most);
  const pages = makeBufferPool(chip, 'pages of stays', { slots: 1, bytes: numbers.rows.bytes, usage });
  const pieces = ROOM_FOR_FACES.blocks * ROOM_FOR_FACES.inBlock;
  const pageOfPiece = makeBufferPool(chip, 'page of each piece', {
    slots: pieces / PIECES_A_SHELF,
    bytes: 4 * PIECES_A_SHELF,
    usage,
  });
  const rowOfPiece = new Uint32Array(pieces);
  return {
    pages: pages.at(0),
    rowOf: (page) => numbers.rowOf(page),
    take(plan, held) {
      numbers.take(plan, held);
      if (numbers.rows.count === 0) return;
      for (const stays of plan.stays) {
        for (const { page } of stays.pages) {
          const [row, faces] = [numbers.rowOf(page), held.faces(page)];
          if (row !== undefined && faces) {
            rowOfPiece.fill(row, faces.first, faces.first + faces.pieces);
          }
        }
      }
      pages.write(0, numbers.rows.written);
      for (const shelf of shelves.made.keys()) {
        pageOfPiece.write(shelf, rowOfPiece.subarray(shelf * PIECES_A_SHELF, (shelf + 1) * PIECES_A_SHELF));
      }
    },
    onShelves(bind) {
      const groups: GPUBindGroup[] = [];
      return () => {
        for (const buffer of shelves.made.slice(groups.length)) {
          groups.push(bind({ faces: { buffer }, pageOfPiece: pageOfPiece.at(groups.length) }));
        }
        return groups;
      };
    },
  };
}

/** Where some rows of a page begin on its shelf, for rows of which a piece has room for so many. */
export function onShelf(first: number, rowsAPiece: number): { readonly shelf: number; readonly row: number } {
  return { shelf: Math.floor(first / PIECES_A_SHELF), row: (first % PIECES_A_SHELF) * rowsAPiece };
}
