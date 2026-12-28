import { readWorld } from '../../../contract/world.ts';
import { keepChip } from '../../../engine/gpu/keep.ts';
import { runEngine } from '../../../engine/run/run.ts';
import { whenStarted } from '../../../engine/run/threads.ts';
import farOfOne from '../../worlds/one/far.yaml?raw';
import homeOfOne from '../../worlds/one/home.yaml?raw';
import materialsOfOne from '../../worlds/one/materials.yaml?raw';
import releaseOfOne from '../../worlds/one/release.yaml?raw';
import systemOfOne from '../../worlds/one/system.yaml?raw';
import dryOfTwo from '../../worlds/two/dry.yaml?raw';
import farOfTwo from '../../worlds/two/far.yaml?raw';
import materialsOfTwo from '../../worlds/two/materials.yaml?raw';
import releaseOfTwo from '../../worlds/two/release.yaml?raw';
import twinsOfTwo from '../../worlds/two/twins.yaml?raw';
import { partsOn } from './parts.ts';

/*
 * The worker of the engine, for tests in a browser. All of it is as in the real one, but the oracles stand where the
 * loader and the brain do, and nothing is drawn. The address of the release says which tiny world it is. The address of
 * this file says how many turns to wait: `worker.ts?root=30&way=10`.
 */

const WORLDS = {
  one: [farOfOne, homeOfOne, materialsOfOne, releaseOfOne, systemOfOne],
  two: [dryOfTwo, farOfTwo, materialsOfTwo, releaseOfTwo, twinsOfTwo],
};

/** The instant at which each picture was worked out, for the test to look at. */
const plans: number[] = [];
Object.assign(globalThis, { plans });

whenStarted(({ port }) => {
  runEngine(port, ({ release }) => {
    const { searchParams } = new URL(import.meta.url);
    const recipes = WORLDS[release.includes('/two/') ? 'two' : 'one'];
    const { world } = readWorld(recipes.map((text, at) => ({ path: `${at}.yaml`, text })));
    if (!world) throw new Error('The recipes of the tiny world are not sound.');
    return partsOn(world, {
      root: Number(searchParams.get('root')),
      way: Number(searchParams.get('way')),
      show() {
        plans.push(performance.now());
        return 'all';
      },
    });
  });
  keepChip(
    async () => 'nothing',
    (notice) => port.postMessage(notice),
  );
});
