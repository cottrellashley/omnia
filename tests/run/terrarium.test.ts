import { afterEach, expect, test, vi } from 'vitest';
import { metresOf, terrainSource } from '../../engine/run/terrarium.ts';

const SOURCE = { thing: 'body', base: 'https://maps.example/tiles' };
const pixels = () => new Uint8ClampedArray(256 * 256 * 4).fill(255);
afterEach(() => vi.unstubAllGlobals());

test('three bytes give signed heights down to 1/256 metre in north-to-south row order', () => {
  const rgba = pixels();
  rgba.set([128, 0, 0, 255, 127, 255, 255, 255, 128, 1, 128, 255]);
  rgba.set([0, 0, 0, 255], 256 * 4);
  const heights = metresOf(rgba);
  expect(heights).toHaveLength(256 * 256);
  expect(Array.from(heights.subarray(0, 3))).toEqual([0, -1 / 256, 1.5]);
  expect(heights[256]).toBe(-32768);
  expect(heights.at(-1)).toBe(32768 - 1 / 256);
  expect(() => metresOf(rgba.subarray(1))).toThrow('Incomplete');
  rgba[3] = 0;
  expect(() => metresOf(rgba)).toThrow('Missing height');
});

test('a bad scanline does not cut through a ridge, while a real step remains', () => {
  const rgba = pixels();
  for (let row = 0; row < 256; row++) {
    for (let col = 0; col < 256; col++) {
      const height = row === 183 ? -878 : row < 100 ? 50 : 7612 + row;
      rgba.set([128 + (height >> 8), height & 255, 0, 255], 4 * (row * 256 + col));
    }
  }
  const line = 183 * 256;
  expect(metresOf(rgba, 9)[line]).toBe(-878);
  const corrected = metresOf(rgba, 14);
  expect(corrected[line]).toBe(7795);
  expect(corrected[line + 255]).toBe(7795);
  expect(corrected[100 * 256 - 1]).toBe(50);
  expect(corrected[100 * 256]).toBe(7712);
});

test('only the requested tile address reaches the service, without cookies or a referrer', async () => {
  const call = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', call);
  const source = terrainSource(SOURCE);
  const controller = new AbortController();
  expect(source.thing).toBe(SOURCE.thing);
  await expect(source.read(9, 12, 31, controller.signal)).rejects.toThrow('404');
  expect(call).toHaveBeenCalledWith(
    new URL('https://maps.example/tiles/9/12/31.png'),
    expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' }),
  );
});

test('a late decoder releases its image without writing an abandoned tile', async () => {
  const controller = new AbortController();
  const close = vi.fn();
  vi.stubGlobal('fetch', async () => new Response());
  vi.stubGlobal('createImageBitmap', async () => {
    controller.abort();
    return { width: 256, height: 256, close };
  });
  await expect(terrainSource(SOURCE).read(4, 6, 7, controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(close).toHaveBeenCalledOnce();
});
