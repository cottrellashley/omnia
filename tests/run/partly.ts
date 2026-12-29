import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageAddress } from '../../contract/pages.ts';
import type { World } from '../../contract/world.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known, PageOfThings } from '../../engine/plan/known.ts';

/** What is known of a release by those of its pages that are held, and by no others. */
export type Partly = (has: (key: string) => boolean) => Known;

/**
 * Takes what is known by all the pages of a release, and withholds what stands on a page that is not held. Every answer
 * that is left is one of the whole. So whoever holds only true pages, and says no more than they do, answers the same.
 */
export function partlyOf(world: World, whole: Known): Partly {
  const { name: release, firstView } = world.release;
  const entryPage = (of: Id) => keyOf({ address: { release, holds: 'thing', of } });
  /** The pages that say what a thing is from outside. The root of the release says it of some, and is always held. */
  const saying = new Map<Id, PageOfThings[]>();
  const root: PageOfThings = { directory: { release, holds: 'root' } };
  const say = (page: PageOfThings, outsides: readonly Outside[]) => {
    for (const { id } of outsides) saying.set(id, [...(saying.get(id) ?? []), page]);
  };
  for (const { id } of world.things) {
    const entry = whole.thing(id);
    if (!entry || entry === 'none') continue;
    const directory: PageAddress = { release, holds: 'thing', of: id };
    say(id === firstView.chosen ? root : { directory }, [...entry.way, ...entry.standIns]);
    const { inside } = entry.way.at(-1) ?? {};
    if (inside !== undefined) {
      const children = whole.children(inside) ?? [];
      say(
        { outsides: inside },
        children.map(({ outside }) => outside),
      );
    }
  }
  /** Of the pages that say it and are held, the first by its key, and the root before all others. */
  const pageSaying = (id: Id, has: (key: string) => boolean): PageOfThings | undefined => {
    const pages = saying.get(id) ?? [];
    if (pages.includes(root)) return root;
    const held = pages.filter((page) => has(keyOfPage(page)));
    return held.sort((one, other) => (keyOfPage(one) < keyOfPage(other) ? -1 : 1))[0];
  };
  return (has) => ({
    release: whole.release,
    thing: (id) => (id === firstView.chosen || has(entryPage(id)) ? whole.thing(id) : undefined),
    outside: (id) => (pageSaying(id, has) ? whole.outside(id) : undefined),
    outsideFrom: (id) => pageSaying(id, has),
    children: (inside) => (has(inside) ? whole.children(inside) : undefined),
    looks: (page) => (has(page) ? whole.looks(page) : undefined),
    outlines: (page) => (has(page) ? whole.outlines(page) : undefined),
    climate: (page) => (has(page) ? whole.climate(page) : undefined),
    knownGround: (page) => (has(page) ? whole.knownGround(page) : undefined),
    farmed: (page) => (has(page) ? whole.farmed?.(page) : undefined),
    streetNet: (page, ...args) => (has(page) ? whole.streetNet?.(page, ...args) : undefined),
    typical: (page) => (has(page) ? whole.typical(page) : undefined),
    here: (page) => (has(page) ? whole.here(page) : undefined),
    tiles(of, part, tile, piece) {
      const dated = piece !== undefined && { piece };
      const page = keyOf({ address: { release, holds: 'tiles', of, part, tile, ...dated } });
      return has(page) ? whole.tiles(of, part, tile, piece) : undefined;
    },
    lives(of, part, tile, piece) {
      const page = keyOf({ address: { release, holds: 'lives', of, part, tile, piece } });
      return has(page) ? whole.lives(of, part, tile, piece) : undefined;
    },
    stays: (page) => (has(page) ? whole.stays(page) : undefined),
    material(part) {
      const page = keyOf({ address: { release, holds: 'material', part } });
      return has(page) ? whole.material(part) : undefined;
    },
    heights: (page) => (has(page) ? whole.heights(page) : undefined),
    names: (piece) =>
      has(keyOf({ address: { release, holds: 'names', piece } })) ? whole.names(piece) : undefined,
    isHeld: (page) => has(page) && whole.isHeld(page),
  });
}

function keyOfPage(page: PageOfThings): string {
  return 'outsides' in page ? page.outsides : keyOf({ address: page.directory });
}
