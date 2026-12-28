import { describe, expect, test } from 'vitest';
import { madeOfIn } from '../../contract/materials.ts';
import { readWorld } from '../../contract/world.ts';
import { filesOf, tinyWorld, WORLDS } from '../worlds/worlds.ts';

describe('what a recipe is made of', () => {
  test('is found wherever it stands, with the way to it', () => {
    const given = {
      material: 'water',
      phases: [{ material: 'rock' }, { deeper: { state: 'molten', material: 'rock' } }],
    };
    expect([...madeOfIn(given)]).toEqual([
      { material: 'water', path: ['material'] },
      { material: 'rock', path: ['phases', 0, 'material'] },
      { material: 'rock', path: ['phases', 1, 'deeper', 'material'] },
      { material: 'rock', state: 'molten', path: ['phases', 1, 'deeper', 'state'] },
    ]);
  });

  test('holds for all that is inside, until something there says otherwise', () => {
    const given = { material: 'water', keys: [{ state: 'frozen' }, { material: 'rock', state: 'solid' }] };
    expect([...madeOfIn(given)].filter(({ state }) => state)).toEqual([
      { material: 'water', state: 'frozen', path: ['keys', 0, 'state'] },
      { material: 'rock', state: 'solid', path: ['keys', 1, 'state'] },
    ]);
  });

  test('is told as missing where only a state is given', () => {
    expect([...madeOfIn({ state: 'frozen' })]).toEqual([{ state: 'frozen', path: ['state'] }]);
  });
});

test.each(WORLDS)(
  'water is there in two states in world %s, and one of them has a name of its own',
  (name) => {
    const { materials } = tinyWorld(name);
    const water = materials.find(({ name }) => name === 'water');
    expect(water?.states.map(({ name, names }) => [name, names?.at(-1)?.name])).toEqual([
      ['liquid', undefined],
      ['frozen', 'Ice'],
    ]);
  },
);

test('one moon is of water at one date, and of ice at another', () => {
  const told = tinyWorld('two').parts.flatMap((part) => {
    if (part.kind !== 'body') return [];
    const made = part.phases.map(({ material, state = 'liquid' }) => `${material}, ${state}`);
    return made.length === 2 && made[0] === 'water, liquid' ? [made] : [];
  });
  expect(told).toEqual([['water, liquid', 'water, frozen']]);
});

test('a world in which one record of a material is missing tells every place that names it', () => {
  const files = filesOf('two').map(({ path, text }) => ({
    path,
    text: text.replace(/material: basalt\nnames[\s\S]*?\n---\n/, ''),
  }));
  const { faults = [] } = readWorld(files);
  const named = files.flatMap(({ path, text }) => {
    return text
      .split('\n')
      .flatMap((line, at) => (line.includes('material: basalt') ? [[path, at + 1]] : []));
  });
  expect(named.length).toBeGreaterThan(3);
  expect(faults.map(({ path, line }) => [path, line])).toEqual(named);
  for (const { said } of faults) expect(said).toContain('No recipe here describes the material "basalt".');
});
