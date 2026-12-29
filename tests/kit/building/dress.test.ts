import { expect, test } from 'vitest';
import { OWN_BYTES } from '../../../contract/lives.ts';
import { ROOFINGS } from '../../../kit/looks/roofs.ts';
import { WALLS } from '../../../kit/looks/walls.ts';
import {
  bytesOfColours,
  dressIn,
  dressOf,
  dressOfAll,
  hasOwnDates,
} from '../../../kit/templates/building/dress.ts';
import { inShades } from '../../../kit/templates/typical/town/shades.ts';

test('every roof and wall of a previous pack reads as before, and a dated house keeps the same colours', () => {
  expect(ROOFINGS.length).toBeLessThanOrEqual(8);
  const house = {
    outline: [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
    height: 4,
    style: 'hut',
    wallColour: '#ff00ff',
    roofColour: '#00ff00',
  } as const;
  for (const [wall, { name: walls }] of WALLS.entries()) {
    for (const [roof, { name: look }] of ROOFINGS.entries()) {
      const style = { name: house.style, walls, roof: { shape: 'flat', look } } as const;
      const earlier = Uint8Array.of(31, 248, 224, 7, wall + 16 * roof);
      const dated = dressOf(house, style, true);
      expect(dressOf(house, style)).toEqual(earlier);
      expect(hasOwnDates(earlier)).toBe(false);
      expect(dated.length).toBe(OWN_BYTES);
      expect(hasOwnDates(dated)).toBe(true);
      expect(dressIn(dated)).toEqual(dressIn(earlier));
      expect(hasOwnDates(inShades(dated, 4))).toBe(true);
      expect(hasOwnDates(dressOfAll([dated], [1]))).toBe(false);
    }
  }
  expect(hasOwnDates(bytesOfColours('#ffffff', '#ffffff'))).toBe(false);
});
