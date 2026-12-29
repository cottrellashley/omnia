import { describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import { builtOn } from '../../cook/outside/outside.ts';
import { dyeOf } from '../../kit/templates/building/dress.ts';
import { worldOfMatter } from '../worlds/worlds.ts';

/* What an outside says of what the things on a ground are made of. */

const street = worldOfMatter('street').parts.find((part) => part.kind === 'ground') as Ground;

const OF_THE_STREET = {
  walls: { punched: { material: 'brick' }, plain: { material: 'granite' }, house: { material: 'tin' } },
  roofs: { tiles: { material: 'brick' }, gravel: { material: 'granite' } },
  parts: { rim: { material: 'granite' }, tank: { material: 'tin' } },
};

test('each look of a wall or of a roof has the material of the styles with it, and each part its own', () => {
  expect(builtOn(street)).toEqual({ built: OF_THE_STREET });
});

test('where two styles with one look are made of two things, the look says what most of the buildings are made of', () => {
  const [house, ...others] = street.styles as [Ground['styles'][number], ...Ground['styles']];
  const stone = { ...house, name: 'stone house', material: 'granite', state: 'solid' };
  const [one] = street.buildings as [Ground['buildings'][number]];
  const walls = (...styles: string[]) => {
    const buildings = styles.map((style) => ({ ...one, style }));
    return builtOn({ ...street, styles: [house, stone, ...others], buildings }).built?.walls.punched;
  };
  expect(walls('house', 'stone house', 'stone house')).toEqual({ material: 'granite', state: 'solid' });
  expect(walls('house', 'house', 'stone house')).toEqual({ material: 'brick' });
  // Where no building decides it, the style that is told first does.
  expect(walls()).toEqual({ material: 'brick' });
});

test('a style says itself how many buildings have it, where its recipe tells of fewer', () => {
  const [house, ...others] = street.styles as [Ground['styles'][number], ...Ground['styles']];
  const [one] = street.buildings as [Ground['buildings'][number]];
  const stone = { ...house, name: 'stone house', material: 'granite' };
  const walls = (many: number, manyOfStone: number) => {
    const styles = [{ ...house, many }, { ...stone, many: manyOfStone }, ...others];
    return builtOn({ ...street, styles, buildings: [{ ...one, style: 'stone house' }] }).built?.walls.punched;
  };
  expect(walls(900, 80)).toEqual({ material: 'brick' });
  expect(walls(80, 900)).toEqual({ material: 'granite' });
});

test('a look says nothing where nobody says of most of them what they are made of', () => {
  const [house, ...others] = street.styles as [Ground['styles'][number], ...Ground['styles']];
  const [one] = street.buildings as [Ground['buildings'][number]];
  const { material: _, ...unknown } = { ...house, name: 'some house' };
  const walls = (...styles: string[]) => {
    const buildings = styles.map((style) => ({ ...one, style }));
    return builtOn({ ...street, styles: [house, unknown, ...others], buildings }).built?.walls.punched;
  };
  expect(walls('house', 'some house', 'some house')).toBeUndefined();
  expect(walls('house', 'house', 'some house')).toEqual({ material: 'brick' });
});

describe('what is made of something else than most that looks like it', () => {
  const [house, ...others] = street.styles as [Ground['styles'][number], ...Ground['styles']];
  const [one] = street.buildings as [Ground['buildings'][number]];
  const buildings = [one, one, one].map((building) => ({ ...building, style: 'house' }));
  const byColour = (...more: Ground['styles'][number][]) => {
    return builtOn({ ...street, styles: [house, ...more, ...others], buildings }).built?.byColour;
  };
  const green = { ...house, name: 'green house', material: 'copper', state: 'solid', colour: '#86b09b' };

  test('is known by the colour that its style gives to its walls or to its roof', () => {
    const dye = dyeOf('#86b09b');
    expect(byColour(green)).toEqual([{ walls: 'punched', dye, material: 'copper', state: 'solid' }]);
    const roof = { ...house.roof, material: 'copper', colour: '#86b09b' };
    expect(byColour({ ...house, name: 'green roof', roof })).toEqual([
      { roof: 'tiles', dye, material: 'copper' },
    ]);
  });

  test('is told once for each colour, and the style that is told first says of what', () => {
    const again = { ...green, name: 'another', material: 'tin' };
    const paler = { ...green, name: 'paler', colour: '#a6d0bb' };
    expect(byColour(green, again, paler)?.map(({ dye, material }) => [dye, material])).toEqual([
      [dyeOf('#86b09b'), 'copper'],
      [dyeOf('#a6d0bb'), 'copper'],
    ]);
  });

  test('is not told where its style has no colour, or where it is of the usual after all', () => {
    const { colour: _, ...plain } = green;
    const { state: __, ...usual } = { ...green, material: 'brick' };
    expect(byColour(plain, usual)).toBeUndefined();
  });
});

test('a ground of which nobody says what anything is made of says nothing', () => {
  const styles = street.styles.map(({ material: _, roof: { material: __, ...roof }, ...style }) => {
    return { ...style, roof } as Ground['styles'][number];
  });
  expect(builtOn({ ...street, styles, parts: [] })).toEqual({});
});
