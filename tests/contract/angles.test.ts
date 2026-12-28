import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import { angleOf, sineAndCosine, tangent } from '../../contract/angles.ts';
import { randomWholes } from '../random.ts';

test('sines, cosines and tangents are as near to the truth as a number can hold', () => {
  const random = randomWholes(83n);
  for (let round = 0; round < 20_000; round += 1) {
    const degrees = random(-1_800_000, 1_800_000) / 10_000;
    const radians = (degrees * Math.PI) / 180;
    const [sine, cosine] = sineAndCosine(degrees);
    expect(Math.abs(sine - Math.sin(radians))).toBeLessThan(1e-15);
    expect(Math.abs(cosine - Math.cos(radians))).toBeLessThan(1e-15);
    // The side of a cube round a globe goes no further than an eighth of a turn.
    expect(Math.abs(tangent(degrees / 4) - Math.tan(radians / 4))).toBeLessThan(1e-15);
  }
});

test('at every quarter and every eighth of a turn they are exact', () => {
  expect(
    [-360, -270, -180, -90, 0, 90, 180, 270, 360].map((degrees) => sineAndCosine(degrees).map((x) => x + 0)),
  ).toEqual([
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ]);
  expect([-45, 0, 45].map(tangent)).toEqual([-1, 0, 1]);
});

test('an angle is found again from its sine and its cosine, however long both are', () => {
  const random = randomWholes(97n);
  for (let round = 0; round < 5000; round += 1) {
    const degrees = random(0, 3_600_000) / 10_000;
    const length = 10 ** (random(-120, 120) / 10);
    const [sine, cosine] = sineAndCosine(degrees);
    expect(Math.abs(angleOf(sine * length, cosine * length) - degrees)).toBeLessThan(2e-13);
  }
  const quarters = [0, 90, 180, 270];
  expect(quarters.map((degrees) => angleOf(...sineAndCosine(degrees)))).toEqual(quarters);
});

test('they have the same bits on every machine', () => {
  const random = randomWholes(89n);
  const numbers = Array.from({ length: 20_000 }, () => {
    const degrees = random(-1_800_000_000, 1_800_000_000) / 10_000_000;
    return [...sineAndCosine(degrees), tangent(degrees / 4)];
  }).flat();
  const bytes = new DataView(new ArrayBuffer(numbers.length * 8));
  for (const [at, number] of numbers.entries()) bytes.setFloat64(at * 8, number);
  // The hash was made on one machine. Another that gives another hash would give the pages other names.
  expect(createHash('sha256').update(new Uint8Array(bytes.buffer)).digest('hex')).toBe(
    'c243b16cb9e1229e8b0a7f15b9ae43fceab5db53bfd4f276d0c90fe11416c7da',
  );
});
