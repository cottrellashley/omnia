import { describe, expect, test } from 'vitest';
import { ground } from '../../contract/ground.ts';
import { madeOfIn } from '../../contract/materials.ts';
import { read } from '../../contract/reading.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { readWorld } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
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

test('a layer of a ground is refused where two of its shapes are there at once in two states, and only there', () => {
  const { value: calendar } = gregorian('1900-01-01');
  if (!calendar) throw new Error('This calendar has that day.');
  const reader = ground({ calendar, release: 'r', account: 'a', present: { day: 40_000, nanoseconds: 0 } });
  const random = randomWholes(59n);
  const told = { sound: 0, refused: 0 };
  for (let round = 0; round < 2_000; round += 1) {
    const usual = [undefined, 'liquid', 'frozen'][random(0, 3)];
    const shapes = Array.from({ length: random(1, 5) }, () => {
      const start = 1000 + random(0, 8);
      return {
        // Some last as long as the ground, and some have no end.
        years:
          [
            [start, start + random(1, 4)],
            [start, 9999],
            [0, 9999],
          ][Math.min(2, random(0, 12) >> 2)] ?? [],
        state: [undefined, 'liquid', 'frozen'][random(0, 3)],
      };
    });
    const isMixed = shapes.some((one) => {
      return shapes.some((other) => {
        const [[start = 0, end = 0], [from = 0, to = 0]] = [one.years, other.years];
        return start < to && from < end && (one.state ?? usual) !== (other.state ?? usual);
      });
    });
    const given = {
      part: 'ground',
      of: 'block:a/b',
      across: 100,
      detail: 1,
      evidence: [{ source: 'block:a/s', sure: 'made up' }],
      layers: [
        {
          name: 'ponds',
          look: 'pond',
          material: 'water',
          ...(usual && { state: usual }),
          shapes: shapes.map(({ years: [start, end], state }) => ({
            outline: [
              [0, 0],
              [9, 0],
              [0, 9],
            ],
            ...(state && { state }),
            ...(start !== 0 && { life: { start, ...(end !== 9999 && { end }) } }),
          })),
        },
      ],
    };
    const { faults } = read(reader, given);
    expect(
      faults?.map(({ path }) => path.slice(0, 3)),
      JSON.stringify(shapes),
    ).toEqual(isMixed ? [['layers', 0, 'shapes']] : undefined);
    told[isMixed ? 'refused' : 'sound'] += 1;
  }
  expect(Math.min(told.sound, told.refused)).toBeGreaterThan(200);
});
