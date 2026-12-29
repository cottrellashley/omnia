import { inSeconds, SECONDS_A_DAY, spanBetween } from '../../../contract/time/dates.ts';
import type { View } from '../../../contract/view.ts';
import { readWorld } from '../../../contract/world.ts';
import type { Named } from '../../../engine/act/notices.ts';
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

/**
 * What is told to be in every picture of the first world: the globe in the middle, and a mark before it. The mark goes once
 * round the middle in 40 days, counted from the date of the first view.
 */
function namesIn({ date }: View, from: View): readonly Named[] {
  const turn = (inSeconds(spanBetween(from.date, date)) / SECONDS_A_DAY / 40) * 2 * Math.PI;
  const [right, up] = [-0.2, -0.1];
  const [along, across] = [Math.cos(turn), Math.sin(turn)];
  const at = [right * along - up * across, right * across + up * along] as const;
  return [
    { thing: 'block:one/home', name: 'A globe', at: [0, 0], radius: 0.4, strength: 1 },
    { thing: 'block:one/moon', name: 'A mark', at, radius: 0.02, strength: 1 },
  ];
}

/** The instant at which each picture was worked out, for the test to look at. */
const plans: number[] = [];
Object.assign(globalThis, { plans });

whenStarted(({ port }) => {
  runEngine(port, ({ release }) => {
    const { searchParams } = new URL(import.meta.url);
    const name = release.includes('/two/') ? 'two' : 'one';
    const recipes = WORLDS[name];
    const { world } = readWorld(recipes.map((text, at) => ({ path: `${at}.yaml`, text })));
    if (!world) throw new Error('The recipes of the tiny world are not sound.');
    return partsOn(world, {
      root: Number(searchParams.get('root')),
      way: Number(searchParams.get('way')),
      times: Number(searchParams.get('root')) + 2,
      ...(name === 'one' && { names: (view) => namesIn(view, world.release.firstView) }),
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
