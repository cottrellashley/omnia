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
  /** How many of its faces are seen, and how many there are with those that only throw shadows. */
  faces(page: PageName): { readonly seen: number; readonly all: number } | undefined;
}

export function makeBuildingPools(chip: Chip, slots: number): BuildingPools {
  const usage = GPUBufferUsage.STORAGE;
  return {
    faces: makeBufferPool(chip, 'faces of buildings', { slots, bytes: FACES_A_PAGE * BYTES_A_FACE, usage }),
    solids: makeBufferPool(chip, 'what faces share', { slots, bytes: STAYS_A_PAGE * BYTES_A_SOLID, usage }),
  };
}
