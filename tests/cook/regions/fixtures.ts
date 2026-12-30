import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { World } from '../../../contract/world.ts';
import { worldAsked } from '../../../cook/command/recipes.ts';
import { ownCheck } from '../../../cook/own-check.ts';

export const HOME = 'block:one/home';
export type Kind = 'events' | 'shapes' | 'district';

function fixture(kind: Kind, i: number) {
  // Extend the original 500 places eastward. Never run a row beyond a pole.
  const x = -5 + (i % 25) * 0.7 + Math.floor(i / 500) * 17.5,
    y = 24 + Math.floor((i % 500) / 25) * 0.7;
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

export function read(kind: Kind, count: number): World {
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
