import { expect, test } from 'vitest';
import { crossingMesh, crossings } from '../../apps/omnia/metro/crossings.ts';
import { packed, stride } from '../../apps/omnia/metro/packing.ts';

test('GPU coordinates cover negative buffered vertices and narrow ranges without shifting the page', () => {
  const vertices = new Float32Array([
    -7, 100, 0, 1, 0, 0, -1, 1, 1512.32, 100, 423.1, 5, 12, 0.85, 0.5, -0.25, 312.351, 100, 8, 6, 15, 1, 1,
    65504,
  ]);
  const { data, bounds } = packed(vertices);
  expect(data.byteLength).toBe(3 * stride);
  expect(data.byteLength / vertices.byteLength).toBe(14 / 32);
  const bytes = new Uint8Array(data.buffer);
  const [x, y, dx, dy] = bounds;
  expect(dy).toBe(0);
  for (let n = 0; n < 3; n++) {
    expect(Math.abs(x + (data[n * 7] as number) * dx - (vertices[n * 8] as number))).toBeLessThanOrEqual(
      0.012,
    );
    expect(y + (data[n * 7 + 1] as number) * dy).toBe(100);
    expect(Math.abs((data[n * 7 + 2] as number) / 32 - (vertices[n * 8 + 2] as number))).toBeLessThanOrEqual(
      0.016,
    );
    expect(
      Math.abs((data[n * 7 + 3] as number) / 65535 - (vertices[n * 8 + 5] as number)),
    ).toBeLessThanOrEqual(0.000008);
    expect(bytes[n * stride + 8]).toBe(vertices[n * 8 + 3]);
    expect(bytes[n * stride + 9]).toBe(vertices[n * 8 + 4]);
  }
  expect([...data.subarray(5, 7)]).toEqual([0xbc00, 0x3c00]);
  expect([...data.subarray(12, 14)]).toEqual([0x3800, 0xb400]);
  expect(data[20]).toEqual(0x7bff);
});

test('the transferable buffers preserve dated bridges and accept empty layers', () => {
  const vertices = crossingMesh(crossings('london', 1894), [-0.138, 51.5126]);
  const tile = packed(vertices);
  expect(tile.data.byteLength).toEqual((vertices.length * stride) / 8);
  expect(tile.bounds.every(Number.isFinite)).toBe(true);
  const clipped = new Float32Array(20);
  clipped[8] = -(2 ** -24);
  clipped[9] = 90000;
  expect([...packed(clipped.subarray(2, 10)).data.slice(-2)]).toEqual([0x8001, 0x7bff]);
  expect(packed(new Float32Array(0)).data.byteLength).toBe(0);
  expect(() => packed(new Float32Array(7))).toThrow('incomplete');
});
