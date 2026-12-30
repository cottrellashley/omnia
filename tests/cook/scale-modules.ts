/** Run from the repository root with node tests/cook/scale-modules.ts. All the input here is made up. */
import { strict as assert } from 'node:assert';
import { nameAt } from '../../contract/pages.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { faultsIn } from '../../cook/prove.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { type Cooked, cooked } from './cooked.ts';

import { HOME, type Kind, read } from './regions/fixtures.ts';

/** Control only. Without a declared physical surface the cook must keep these as separate maps.
 * This test globe has no typical ground, so the control changes no other use of a surface. */
function separate(world: World): World {
  assert.equal(world.typicalGrounds.length, 0);
  const parts = world.parts.map((part) => {
    if (part.kind !== 'map on a globe' || !part.name.startsWith('Front fixture-')) return part;
    return { ...part, layers: part.layers.map(({ surface: _, ...layer }) => layer) };
  });
  return { ...world, parts };
}

async function report(whole: Cooked, kind: Kind, count: number, control: boolean) {
  const { world, shelf, record, block } = whole;
  assert.deepEqual(await faultsIn(world, shelf), []);
  const known = await knownFrom(whole);
  const total = (names: readonly string[]) => ({
    pages: names.length,
    bytes: names.reduce((sum, name) => sum + shelf.bytes(name), 0),
  });
  const view = async (ground: [number, number], width: number) => {
    const first = world.release.firstView;
    const plan = planOf(known, { ...first, angles: { ...first.angles, ground }, width }, WINDOW);
    assert.deepEqual(plan.needs, []);
    const { directory, pages } = plan.restsOn;
    const names = new Set([...(await Promise.all(directory.map(nameAt))), ...pages]);
    return total([...names].filter((name) => shelf.has(name)));
  };
  const indexes = record.makings.filter((m) => m.sort === 'times' || m.sort === 'names');
  const maps = block.maps(HOME).filter((map) => map.name.startsWith('Front fixture-'));
  // Fewer pages are only a gain if the contributions survived, including both ends of every moving shape.
  if (kind === 'shapes') {
    assert.equal(maps.length, control ? count : 1);
    for (const map of maps) {
      const sizes = map.layers.flatMap((layer) => layer.keys.map((key) => key.shapes.length));
      assert.deepEqual(sizes, control ? [1, 1] : [count, count]);
    }
  } else if (kind === 'events') {
    assert.equal(block.happenings.filter(({ id }) => id.startsWith('block:fixture-')).length, count);
  } else {
    assert.equal(
      block.things.filter((id) => id.startsWith('block:fixture-') && block.ground(id)).length,
      count,
    );
  }
  return {
    all: total(shelf.names()),
    indexes: total([...new Set(indexes.flatMap((m) => m.pages))]),
    maps: maps.length,
    near: await view([-4.95, 24.05], 10000),
    far: await view([110, -30], 10000),
    globe: await view([12, 30], 22000000),
    ...(kind === 'district' && { parcel: await view([-5, 24], 250) }),
  };
}

let before: Cooked | undefined;
async function run(kind: Kind, count: number, control = false) {
  const world = read(kind, count);
  const sample = { kind, count, control };
  try {
    before = await cooked(control ? separate(world) : world, undefined, before);
    console.log(JSON.stringify({ ...sample, ...(await report(before, kind, count, control)) }));
  } catch (error) {
    if (
      !(control && error instanceof CannotCook && error.message.startsWith('What "block:one/system" holds'))
    )
      throw error;
    console.log(JSON.stringify({ ...sample, refused: error.message.split('\n')[0] }));
  }
}

if (process.argv.includes('--districts')) {
  for (const count of [0, 1, 64, 500]) await run('district', count);
} else {
  await run('events', 0);
  await run('events', 500);
  await run('shapes', 119, true);
  await run('shapes', 120, true);
  await run('shapes', 119);
  await run('shapes', 500);
}
