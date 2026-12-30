/** Run from the repository root with node tests/cook/scale-modules.ts. All the input here is made up. */
import { strict as assert } from 'node:assert';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nameAt } from '../../contract/pages.ts';
import type { World } from '../../contract/world.ts';
import { CannotCook } from '../../cook/cannot.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { ownCheck } from '../../cook/own-check.ts';
import { faultsIn } from '../../cook/prove.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { type Cooked, cooked } from './cooked.ts';

const HOME = 'block:one/home';
type Kind = 'events' | 'shapes' | 'district';

function fixture(kind: Kind, i: number) {
  const x = -5 + (i % 25) * 0.7,
    y = 24 + Math.floor(i / 25) * 0.7;
  const frame = (year: number, d: number) => [
    year,
    [
      [x, y],
      [x + d, y],
      [x + d, y + d],
      [x, y + d],
    ],
  ];
  const data = {
    events: [{ key: 'visit', name: `Visit ${i}`, ground: [x, y], start: 1000 + i, rank: 35 }],
    shapes: {
      name: 'Front',
      detail: 5000,
      look: 'ice',
      material: 'water',
      state: 'frozen',
      frames: [frame(1900, 0.23), frame(2000, 0.14)],
    },
    district: {
      name: `District ${i}`,
      centre: [x, y],
      elevation: 20,
      across: 400,
      start: 1860,
      paved: 1885,
      motors: 1905,
      survey: 2015,
      styles: ['houses/row'],
      plots: [[0, 2, 1950, [125, 125, 225, 125, 225, 225, 125, 225]]],
      streets: [[80, 1, [-500, 0, 500, 0]]],
      trees: [0, 90],
    },
  };
  return {
    module: `fixture-${i}`,
    version: 1,
    of: HOME,
    sources: [{ key: 'test', title: `Synthetic ${i}`, licence: 'Test', credit: 'Fixture' }],
    parts: [{ key: 'part', use: `${kind}/1`, evidence: { test: 'made up' }, data: data[kind] }],
  };
}

function read(kind: Kind, count: number): World {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-scale-'));
  try {
    cpSync('tests/worlds/one', folder, { recursive: true });
    if (kind === 'district') {
      const row = {
        name: 'row',
        walls: 'punched',
        material: 'brick',
        colour: '#a5654e',
        floor: 3.25,
        bay: 2.45,
        roof: {
          shape: 'flat',
          look: 'gravel',
          material: 'gravel',
          colour: '#887b70',
          rim: 0.6,
          lifts: 0.68,
          plant: 0.48,
        },
      };
      const library = { assets: 'houses', version: 1, entries: { row } };
      writeFileSync(join(folder, 'houses.assets.json'), JSON.stringify(library));
      const extra = 'glass cloth skin hair leather rubber stone wood leaf gravel asphalt'.split(' ');
      const materials = extra.map((material) => ({
        material,
        names: [{ name: material, language: 'en' }],
        states: [{ state: 'solid' }],
        evidence: [{ source: 'block:one/made-up', sure: 'made up' }],
      }));
      writeFileSync(join(folder, 'extra.json'), JSON.stringify(materials));
    }
    for (let i = 0; i < count; i++) {
      writeFileSync(join(folder, `${i}.module.json`), JSON.stringify(fixture(kind, i)));
    }
    const asked = worldAsked('cook', [folder], { check: ownCheck });
    if ('fault' in asked) throw new Error(asked.fault);
    return asked.world;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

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
