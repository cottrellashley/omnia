import { NUMBERS_IN_LOOK, NUMBERS_IN_TILE } from '../../../contract/grids.ts';
import type { PageName } from '../../../contract/pages.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeTexturePool, type TexturePool } from '../../gpu/pools.ts';

/* Where the grids of distances lie on the chip: those of tiles, and the coarse looks that a parent holds. */

/** A pool of grids. So many of its slots lie side by side in each layer of its texture, and as many one over another. */
export interface GridPool {
  readonly pool: TexturePool;
  readonly across: number;
}

export interface GridPools {
  readonly tiles: GridPool;
  readonly looks: GridPool;
}

/** Where the grids that a plan names stand in those pools: the slot of each, or nothing where it is not held there. */
export interface GridsHeld {
  /** The grid of a tile, by its page. */
  tile(page: PageName): number | undefined;
  /** A coarse look, by its page and its place in that. */
  look(page: PageName, grid: number): number | undefined;
}

/** Makes both pools, once, with room for so many grids. */
export function makeGridPools(
  chip: Chip,
  slots: { readonly tiles: number; readonly looks: number },
): GridPools {
  const poolOf = (name: string, count: number, across: number, numbers: number): GridPool => {
    const side = Math.sqrt(numbers);
    const pool = makeTexturePool(chip, name, {
      slots: count,
      across,
      width: side,
      height: side,
      format: 'r8unorm',
    });
    return { pool, across };
  };
  return {
    tiles: poolOf('tiles of maps', slots.tiles, 2, NUMBERS_IN_TILE),
    looks: poolOf('coarse looks', slots.looks, 4, NUMBERS_IN_LOOK),
  };
}
