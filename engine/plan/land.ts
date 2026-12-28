import { SQUARES } from '../../contract/heights.ts';
import type { Id } from '../../contract/names.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES, type Face } from '../../contract/tiles.ts';
import { seenBy } from './lives.ts';
import type { LandSeen, LandTile, Plan } from './plan.ts';
import { Rows } from './rows.ts';

/*
 * How the ground lies, in the numbers that a shader is given. The heights of each page lie on the chip. For every picture
 * there is one row for each tile of the net: it says where the tile lies in the picture, and where in which page its
 * heights are. `engine/stages/ground/land.wgsl` works out every corner of the net from there.
 */

/**
 * A picture has so many tiles of the net at most. With squares of 4 to 8 pixels that is enough for one of 2560 x 1600 from
 * any side. Where there would be more, the net is coarser.
 */
export const MOST_LANDS = 64;

/**
 * How far the ground has risen out of the picture from above, of all balls in a picture or of one. It is 1 as well where
 * no ground is close by, because then nothing is on its way.
 */
export function risenIn({ lands, stays }: Pick<Plan, 'lands' | 'stays'>, ball?: Id): number {
  const on = [
    ...lands.map(({ on, risen }) => ({ on, risen })),
    ...stays.map(({ of, risen }) => ({ on: of, risen })),
  ];
  return on.reduce(
    (least, one) => (ball === undefined || one.on === ball ? Math.min(least, one.risen) : least),
    1,
  );
}

/** Where the heights that a plan names stand on the chip: the slot of each, or nothing where they are not there. */
export interface HeightsOnChip {
  heights(page: PageName): number | undefined;
}

/** How many words of 4 bytes such a row takes. */
const WORDS = 28;

/** Stands for a tile that is flat. */
const NO_SLOT = 0xffffffff;

/** The tiles of the net of one picture. */
export class LandNumbers {
  readonly rows = new Rows(MOST_LANDS, WORDS);

  /** Writes the tiles of a plan in the place of those of the last one. */
  take({ lands, things }: Plan, held: HeightsOnChip): void {
    this.rows.count = 0;
    for (const land of lands) {
      const ball = 1 + things.findIndex(({ thing }) => thing === land.on);
      const at = things[ball - 1]?.at;
      if (!at) continue;
      // The picture of what covers the ground is drawn as if all of it lay as high as the middle of the picture.
      const middle = Math.hypot(...at);
      for (const tile of land.tiles) {
        const slot = tile.heights ? held.heights(tile.heights.page) : NO_SLOT;
        if (slot !== undefined) this.#tile(land, tile, { slot, ball, flat: middle - tile.radius });
      }
    }
  }

  #tile(
    { axes, risen }: LandSeen,
    { tile, heights, radius, near }: LandTile,
    { slot, ball, flat }: { readonly slot: number; readonly ball: number; readonly flat: number },
  ): void {
    const { rows } = this;
    const at = rows.add();
    if (at === undefined) return;
    const { right, up, middle } = FACES[tile.face] as Face;
    const across = 2 ** tile.level;
    const over = heights?.over ?? tile;
    // How many squares of the page one square of the net is across, and where the tile begins in the page.
    const share = 2 ** (over.level - tile.level);
    const first = [tile.x * share - over.x, tile.y * share - over.y].map((place) => place * SQUARES);
    /** The tangent of the angle between a place on the face and its middle. */
    const tangent = (place: number, squares: number) => {
      return Math.tan(((place + squares / SQUARES) / across - 0.5) * (Math.PI / 2));
    };
    rows.axes(at, [seenBy(axes, right), seenBy(axes, up), seenBy(axes, middle)]);
    rows.broken(at + 3, risen);
    rows.broken(at + 12, ...near.at, radius);
    rows.broken(at + 16, near.across, near.up, tangent(tile.x, near.across), tangent(tile.y, near.up));
    rows.broken(at + 20, Math.PI / 2 / across / SQUARES, heights?.step ?? 0, flat, share, ...first);
    rows.whole(at + 26, slot, ball);
  }
}
