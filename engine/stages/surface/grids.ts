import { CELLS_ACROSS, CELLS_DOWN } from '../../../contract/climate-page.ts';
import { NUMBERS_IN_LOOK, NUMBERS_IN_TILE } from '../../../contract/grids.ts';
import { UNCHANGING } from '../../../contract/ground-by-date.ts';
import type { PageName } from '../../../contract/pages.ts';
import { ACROSS_COLOUR, ACROSS_GROUND } from '../../../contract/pictures.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import type { Chip } from '../../gpu/chip.ts';
import { makeTexturePool, type TexturePool } from '../../gpu/pools.ts';

/*
 * Where the grids of distances lie on the chip: those of tiles, and the coarse looks that a parent holds. And where the
 * pictures of the ground lie, which are seen from above, and the maps of a climate, which the land takes its colours from.
 */

/** So many tiles of pictures lie side by side in a layer of their textures. */
const PICTURES_ACROSS = 2;

/** A pool of grids. So many of its slots lie side by side in each layer of its texture, and as many one over another. */
export interface GridPool {
  readonly pool: TexturePool;
  readonly across: number;
}

export interface GridPools {
  readonly tiles: GridPool;
  readonly looks: GridPool;
  readonly pictures: PicturePool;
  /** A map of a climate in each slot. There is room for all that one page holds. */
  readonly climates: TexturePool;
}

/** What stands on the chip beside a tile of a picture that does not tell what of its ground changes with the date. */
export const NOTHING_CHANGES = new Uint8Array(4 * ACROSS_GROUND ** 2).map(
  (_, at) => UNCHANGING[at % 4] as number,
);

/** A pool of tiles of pictures. Each has one slot, which has the same number in all of its textures. */
export interface PicturePool {
  /** Their colours and their shores, and all that is told more coarsely. */
  readonly colour: TexturePool;
  readonly ground: TexturePool;
  /** What of the ground changes with its date. */
  readonly times: TexturePool;
  readonly across: number;
}

/** Where the grids that a plan names stand in those pools: the slot of each, or nothing where it is not held there. */
export interface GridsHeld {
  /** The grid of a tile, by its page. */
  tile(page: PageName): number | undefined;
  /** A tile of a picture, by its page. */
  picture(page: PageName): number | undefined;
  /** A coarse look, by its page and its place in that. */
  look(page: PageName, grid: number): number | undefined;
  /** A map of a climate, in the same way. */
  climate(page: PageName, map: number): number | undefined;
}

/** Makes all the pools, once, with room for so many of each. */
export function makeGridPools(
  chip: Chip,
  slots: { readonly tiles: number; readonly looks: number; readonly pictures: number },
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
  const picturesOf = (name: string, side: number, format: 'rgba8unorm' | 'rgba8unorm-srgb') => {
    const across = PICTURES_ACROSS;
    return makeTexturePool(chip, name, { slots: slots.pictures, across, width: side, height: side, format });
  };
  return {
    tiles: poolOf('tiles of maps', slots.tiles, 2, NUMBERS_IN_TILE),
    looks: poolOf('coarse looks', slots.looks, 4, NUMBERS_IN_LOOK),
    pictures: {
      // The chip turns such a colour into light before it mixes pixels, and leaves the fourth number as it is.
      colour: picturesOf('colours of the ground', ACROSS_COLOUR, 'rgba8unorm-srgb'),
      ground: picturesOf('lie of the ground', ACROSS_GROUND, 'rgba8unorm'),
      times: picturesOf('ground by date', ACROSS_GROUND, 'rgba8unorm'),
      across: PICTURES_ACROSS,
    },
    climates: makeTexturePool(chip, 'maps of a climate', {
      slots: limits.line.climate.atMostMaps,
      width: CELLS_ACROSS,
      height: CELLS_DOWN,
      format: 'rgba8unorm',
    }),
  };
}
