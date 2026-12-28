import { describe, expect, test } from 'vitest';
import type { LayerOutlines, OutlinesLink } from '../../contract/outlines.ts';
import type { Pair } from '../../contract/places.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { blockOf, type MapInBlock } from '../../cook/block.ts';
import { outlinesIn } from '../../cook/outside/outlines.ts';
import { naming, outsideOf } from '../../cook/outside/outside.ts';
import { pagesOfPlates, plateUnder } from '../../engine/brain/plate.ts';
import { plateUnder as plateByOracle } from '../oracles/plates.ts';
import { side } from '../oracles/sides.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { lotsOf } from './views.ts';

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  const bodies = block.things.filter((id) => block.maps(id).some((map) => outlinesIn(block, map).length > 0));

  /** The outlines of a map as they are cut the finest: one page for each date on which any of them changes. */
  function pagesIn(map: MapInBlock): (OutlinesLink & { readonly layers: readonly LayerOutlines[] })[] {
    const all = outlinesIn(block, map);
    const layers = (all[0]?.layers ?? []).map(({ layer }, at) => {
      return { layer, keys: all.flatMap((page) => page.layers[at]?.keys ?? []) };
    });
    const dates = layers.flatMap(({ keys }) => keys.map(({ from }) => from)).sort(compareDates);
    const starts = dates.filter((date, at) => at === 0 || compareDates(dates[at - 1] ?? date, date) < 0);
    return starts.map((from) => ({
      from,
      page: `${map.name} from day ${from.day} and ${from.nanoseconds}`,
      layers: layers.map(({ layer, keys }) => {
        const now = keys.findLast((key) => compareDates(key.from, from) <= 0);
        return { layer, keys: now ? [now] : [] };
      }),
    }));
  }

  test('the plate under a place is the one that the oracle finds, at any date', () => {
    const lots = lotsOf(world, 1201n);
    const found = new Set<string | undefined>();
    const read = new Set<string>();
    for (const id of bodies) {
      const maps = block.maps(id).map((map) => ({ name: map.name, pages: pagesIn(map) }));
      const pages = new Map(maps.flatMap(({ pages }) => pages.map(({ page, layers }) => [page, layers])));
      const outlines = new Map(
        maps
          .filter(({ pages }) => pages.length > 0)
          .map(({ name, pages }) => [name, pages.map(({ from, page }) => ({ from, page }))]),
      );
      const body = naming(outsideOf(block, id), { outlines });
      for (let at = 0; at < 2_000; at += 1) {
        const place: Pair = [lots.between(-180, 180), lots.between(-90, 90)];
        const date = lots.date(id);
        const plate = plateUnder(body, place, date, (page) => {
          read.add(page);
          return pages.get(page) ?? [];
        });
        expect(plate, JSON.stringify([id, place, date])).toBe(plateByOracle(world, id, side(place), date));
        found.add(plate);
        // One page of each map is enough at any date.
        expect(pagesOfPlates(body, date).length).toBeLessThanOrEqual(maps.length);
      }
    }
    // Some of the ground lies on a plate, and some on none. And one page does not serve all dates.
    expect(found.size).toBeGreaterThan(1);
    expect(read.size).toBeGreaterThan(1);
  });
});
