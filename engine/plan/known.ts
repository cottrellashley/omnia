import type { ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import type { Release } from '../../contract/release.ts';
import type { Tile } from '../../contract/tiles.ts';

/** A page that says what is there: that of a thing in the directory, or the one with all that lies in a thing. */
export type PageOfThings = { readonly directory: PageAddress } | { readonly outsides: PageName };

/**
 * What the brain may ask of the block. The loader answers, and a test answers from a world directly.
 *
 * Every question is answered at once, from what is held. `undefined` says that the page with the answer is not here, and
 * the plan then says which page that is.
 *
 * The answers hold still while a plan is made. Between two plans a page may come or go, and what it says never changes,
 * so the same question gets the same record for as long as its page is held. The brain keeps what it has worked out from
 * a record beside that record.
 */
export interface Known {
  readonly release: Omit<Release, 'clocks'>;
  /** What the directory says of a thing, or `none` where the release holds no such thing. */
  thing(id: Id): ThingEntry | 'none' | undefined;
  /** A thing from outside, out of any page that is held: that of its parent, or that of a thing whose way it is on. */
  outside(id: Id): Outside | undefined;
  /** The page that this answer is read from. A plan that is made from it names it, so that it does not go out. */
  outsideFrom(id: Id): PageOfThings | undefined;
  /** All that lies directly in a thing, out of the page that the outside of that thing names. */
  children(inside: PageName): readonly Child[] | undefined;
  /** What the directory says of the tiles of a map: all that the page over one tile says, by `tileOver`. */
  tiles(of: Id, map: string, over: Tile): readonly TileEntry[] | undefined;
  /** Whether the page of a tile is held, so that the chip can read it in this picture. */
  isHeld(page: PageName): boolean;
}
