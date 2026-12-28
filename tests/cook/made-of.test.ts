import { expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import { builtOn } from '../../cook/outside/outside.ts';
import { worldOfMatter } from '../worlds/worlds.ts';

/* What an outside says of what the things on a ground are made of. */

const street = worldOfMatter('street').parts.find((part) => part.kind === 'ground') as Ground;

const OF_THE_STREET = {
  walls: { punched: { material: 'brick' }, plain: { material: 'granite' }, house: { material: 'wood' } },
  roofs: { tiles: { material: 'brick' }, gravel: { material: 'granite' } },
  parts: { rim: { material: 'granite' }, tank: { material: 'wood' } },
};

test('each look of a wall or of a roof has the material of the styles with it, and each part its own', () => {
  expect(builtOn(street)).toEqual({ built: OF_THE_STREET });
});

test('a ground out of a pack says the same, though it tells of one building alone', () => {
  for (const building of street.buildings) {
    expect(builtOn({ ...street, buildings: [building] })).toEqual({ built: OF_THE_STREET });
  }
  expect(builtOn({ ...street, buildings: [] })).toEqual({ built: OF_THE_STREET });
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

test('a ground of which nobody says what anything is made of says nothing', () => {
  const styles = street.styles.map(({ material: _, roof: { material: __, ...roof }, ...style }) => {
    return { ...style, roof } as Ground['styles'][number];
  });
  expect(builtOn({ ...street, styles, parts: [] })).toEqual({});
});
