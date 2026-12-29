import { describe, expect, test } from 'vitest';
import { bridgeAt, bytesOfBridge } from '../../../kit/templates/bridge/packed.ts';
import { shapeAt } from '../../../kit/templates/cover/packed.ts';
import { randomWholes } from '../../random.ts';
import { levelBridge, someBridge } from './some.ts';

/* A stretch of a bridge, as it lies on a page. */

const random = randomWholes(209n);
const packed = Array.from({ length: 500 }, () => {
  const some = someBridge(random);
  return { some, bytes: bytesOfBridge(some) };
});

describe('a stretch of a bridge as bytes', () => {
  test('comes back as it was', () => {
    for (const { some, bytes } of packed) expect(bridgeAt(bytes, 0)).toEqual(some);
  });

  test('stands one after the other, and is known from buildings, cover and crowds', () => {
    const page = Uint8Array.from(packed.flatMap(({ bytes }) => [...bytes]));
    let at = 0;
    for (const { some, bytes } of packed) {
      const { isBridge, next } = shapeAt(page, at);
      expect({ isBridge, next }).toEqual({ isBridge: true, next: at + bytes.length });
      expect(bridgeAt(page, at)).toEqual(some);
      at += bytes.length;
    }
    expect(at).toBe(page.length);
  });

  test('takes few bytes', () => {
    expect(bytesOfBridge(levelBridge()).length).toBeLessThan(200);
  });

  test('is refused where a page ends too early', () => {
    for (const { bytes } of packed.slice(0, 100)) {
      for (const length of [0, 1, 2, Math.floor(bytes.length / 2), bytes.length - 1]) {
        expect(() => bridgeAt(bytes.subarray(0, length), 0)).toThrow();
      }
    }
  });
});
