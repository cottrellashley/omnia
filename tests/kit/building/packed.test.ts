import { describe, expect, test } from 'vitest';
import type { Style } from '../../../contract/buildings.ts';
import { type Placed, solidOf } from '../../../kit/templates/building/from-recipe.ts';
import { byteOf, bytesOf, lengthOf, solidAt } from '../../../kit/templates/building/packed.ts';
import { shapeAt } from '../../../kit/templates/cover/packed.ts';
import { randomBuildings, randomRounds, randomSight } from './forms.ts';

const placed = randomBuildings(3n, 1000).map(({ building, style }) => {
  return solidOf(building, style, ([east, north]) => east / 20 + north / 30) as Placed;
});
const packed = [...placed.map(({ solid }) => solid), ...randomRounds(7n, 100)].map((solid, at) => {
  const sight = randomSight(BigInt(at), solid);
  return { solid, sight, bytes: bytesOf(solid, sight) };
});

describe('a solid as bytes', () => {
  test('comes back as it was, to the last bit', () => {
    for (const { solid, sight, bytes } of packed) {
      expect(solidAt(bytes, 0)).toEqual({ solid, sight, next: bytes.length });
    }
  });

  test('is told from a piece of cover, from a crowd and from a bridge by its first byte', () => {
    for (const { bytes } of packed) expect(shapeAt(bytes, 0)).toEqual({ isCover: false, next: bytes.length });
  });

  test('says where the next one begins', () => {
    const block = new Uint8Array(packed.reduce((sum, { bytes }) => sum + bytes.length, 0));
    let at = 0;
    for (const { bytes } of packed) {
      block.set(bytes, at);
      at += bytes.length;
    }
    at = 0;
    for (const { solid } of packed) {
      const read = solidAt(block, at);
      expect(read.solid).toEqual(solid);
      at = read.next;
    }
    expect(at).toBe(block.length);
  });

  test('takes 34 bytes for a house of four corners of which the eye sees two walls and the roof', () => {
    const style: Style = {
      name: 'house',
      walls: 'punched',
      roof: { shape: 'gabled', look: 'tiles' },
      floor: 3,
      bay: 2.5,
    };
    const outline = [
      [0, 0],
      [12, 5],
      [8, 14],
      [-4, 9],
    ] as const;
    const { solid } = solidOf({ outline, height: 7 }, style, () => 0) as Placed;
    const wall = { look: 'seen', rise: 12, gap: 40 } as const;
    const unseen = { look: 'unseen', rise: 0, gap: 0 } as const;
    expect(bytesOf(solid, { walls: [wall, unseen, unseen, wall], roof: 200 }).length).toBe(34);
  });

  test('is refused with the sight of another one', () => {
    const [{ solid }] = packed as [(typeof packed)[number]];
    expect(() => bytesOf(solid, { walls: [] })).toThrow('the sight of 0 was given');
  });
});

test('a length for the sky is one byte, exact close by and coarse far away', () => {
  for (let byte = 0; byte < 256; byte += 1) expect(byteOf(lengthOf(byte))).toBe(byte);
  expect(byteOf(10_000)).toBe(255);
  for (const length of [0, 1, 4, 12, 40, 200]) {
    expect(Math.abs(lengthOf(byteOf(length)) - length)).toBeLessThan(0.05 + length / 40);
  }
});
