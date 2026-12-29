import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import type { World } from '../../contract/world.ts';
import type { Packed } from '../../cook/pack/make.ts';
import { packOf } from '../../cook/pack/make.ts';
import { filesOf, WORLDS, worldIn } from '../worlds/worlds.ts';
import { coarser, noMemory } from './cooked.ts';

/*
 * The recipes of a city take gigabytes of memory, and so do its pages. A machine that has to hold both has no room for
 * either. So the cook lets go of the recipes once all of the ground is laid out.
 */

setFlagsFromString('--expose-gc');
const collect: () => void = runInNewContext('gc');

test.each(WORLDS)(
  'nothing holds the recipes of world %s while the pages of its ground are written',
  async (name) => {
    const { world, making } = started(name);
    const state = { isDone: false };
    const done = making.finally(() => {
      state.isDone = true;
    });
    let isLetGo = false;
    while (!state.isDone && !isLetGo) {
      await new Promise((goOn) => setImmediate(goOn));
      collect();
      isLetGo = world.deref() === undefined;
    }
    expect(state.isDone, 'All was done before anybody could look').toBe(false);
    expect((await done).files.length).toBeGreaterThan(0);
  },
);

/** Not in the test itself, which would hold the world. */
function started(name: (typeof WORLDS)[number]): {
  readonly world: WeakRef<World>;
  readonly making: Promise<Packed>;
} {
  const world = coarser(worldIn(filesOf(name)), 16);
  const ground = world.parts.find((part) => part.kind === 'ground');
  if (!ground) throw new Error('This world has no ground.');
  return { world: new WeakRef(world), making: packOf(world, ground.of, [], noMemory()) };
}
