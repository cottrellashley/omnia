import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { worldAsked } from '../../cook/command/recipes.ts';
import { coarseOf } from '../../cook/outside/coarse-picture.ts';
import type { Memory } from '../../cook/work/record.ts';

/*
 * Every body with a map has a coarse picture of it on the page of its parent. The cook makes one only of a map with six
 * plain sheets at the coarsest level, and says nothing where it cannot. Then the body would be a ball of one colour
 * until its map is here, and no other check would see that.
 */

/** Nothing is drawn here: whether there is a coarse picture follows from the recipe alone. */
const drawingNothing = { work: async () => ({ told: { grid: '' } }) } as unknown as Memory;

test('every map with a picture has a coarse one, so its body has its own face from the first picture on', async () => {
  const asked = worldAsked('cook', [join(resolve(import.meta.dirname, '../..'), 'content/cosmos')]);
  if ('fault' in asked) throw new Error(asked.fault);
  const maps = asked.world.parts.filter((part) => part.kind === 'map on a globe');
  const pictured = maps.filter(({ picture }) => picture);
  expect(pictured.length).toBeGreaterThan(18);
  for (const map of pictured) {
    expect(await coarseOf(map, drawingNothing), `the map "${map.name}" of ${map.of}`).toBeDefined();
  }
});
