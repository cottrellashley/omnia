import { FACES_A_PAGE, STAYS_A_PAGE } from '../../../contract/lives.ts';
import type { PageName } from '../../../contract/pages.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_SOLID } from '../../../kit/templates/building/page.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';

/** Where the buildings of a page stand on the chip. Every page has the slot there that its table has. */
export interface BuildingPools {
  readonly faces: BufferPool;
  readonly solids: BufferPool;
}

/** The faces of a page that is held. */
export interface FacesHeld {
  faces(page: PageName): FacesOfPage | undefined;
}

export interface FacesOfPage {
  /** How many of them are seen, and how many there are with those that only throw shadows. */
  readonly seen: number;
  readonly all: number;
  /** How far the highest of them reaches over the height that the page counts from, in metres. */
  readonly high: number;
}

/** So many bytes the faces of a page and what they share take at most, with the rows of its cover behind them. */
export const MOST_BYTES_OF_FACES = FACES_A_PAGE * BYTES_A_FACE + STAYS_A_PAGE * BYTES_A_SOLID;

export function makeBuildingPools(chip: Chip, slots: number): BuildingPools {
  const usage = GPUBufferUsage.STORAGE;
  return {
    faces: makeBufferPool(chip, 'faces of buildings', { slots, bytes: FACES_A_PAGE * BYTES_A_FACE, usage }),
    solids: makeBufferPool(chip, 'what faces share', { slots, bytes: STAYS_A_PAGE * BYTES_A_SOLID, usage }),
  };
}
