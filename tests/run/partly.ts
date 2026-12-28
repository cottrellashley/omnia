import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { World } from '../../contract/world.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';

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
  const saying = new Map<Id, string[]>();
  const byRoot = new Set<Id>();
  const say = (page: string, outsides: readonly Outside[]) => {
    for (const { id } of outsides) saying.set(id, [...(saying.get(id) ?? []), page]);
  };
  for (const { id } of world.things) {
    const entry = whole.thing(id);
    if (!entry || entry === 'none') continue;
    say(entryPage(id), [...entry.way, ...entry.standIns]);
    if (id === firstView.chosen) for (const { id } of [...entry.way, ...entry.standIns]) byRoot.add(id);
    const { inside } = entry.way.at(-1) ?? {};
    if (inside !== undefined) {
      say(
        inside,
        (whole.children(inside) ?? []).map(({ outside }) => outside),
      );
    }
  }
  return (has) => ({
    release: whole.release,
    thing: (id) => (id === firstView.chosen || has(entryPage(id)) ? whole.thing(id) : undefined),
    outside(id) {
      return byRoot.has(id) || saying.get(id)?.some(has) ? whole.outside(id) : undefined;
    },
    children: (inside) => (has(inside) ? whole.children(inside) : undefined),
    tiles(of, part, tile) {
      const page = keyOf({ address: { release, holds: 'tiles', of, part, tile } });
      return has(page) ? whole.tiles(of, part, tile) : undefined;
    },
    isHeld: (page) => has(page) && whole.isHeld(page),
  });
}
