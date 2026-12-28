import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { blockOf } from '../../cook/block.ts';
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

  test('the plate under a place is the one that the oracle finds, at any date', () => {
    const lots = lotsOf(world, 1201n);
    const found = new Set<string | undefined>();
    for (const id of bodies) {
      const maps = block.maps(id);
      const outlines = new Map(maps.map((map) => [map.name, outlinesIn(block, map)]));
      const names = new Map(
        maps.filter(({ name }) => outlines.get(name)?.length).map(({ name }) => [name, name]),
      );
      const body = naming(outsideOf(block, id), { outlines: names });
      for (let at = 0; at < 2_000; at += 1) {
        const place: Pair = [lots.between(-180, 180), lots.between(-90, 90)];
        const date = lots.date(id);
        const plate = plateUnder(body, place, date, (page) => outlines.get(page) ?? []);
        expect(plate, JSON.stringify([id, place, date])).toBe(plateByOracle(world, id, side(place), date));
        found.add(plate);
      }
      expect(pagesOfPlates(body, world.release.present).length).toBeLessThanOrEqual(maps.length);
    }
    // Some of the ground lies on a plate, and some on none.
    expect(found.size).toBeGreaterThan(1);
  });
});
