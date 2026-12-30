import type { Terrain } from '../act/threads.ts';
import type { ElevationSource } from '../stages/surface/elevation.ts';

export type TerrainSource = ElevationSource;

const SIDE = 256;

/** The three PNG channels are consecutive bytes of one height, in units of 1/256 metre. */
export function metresOf(bytes: Uint8ClampedArray, level = 0): Float32Array {
  if (bytes.length !== SIDE * SIDE * 4) throw new Error('Incomplete height tile.');
  const heights = new Float32Array(SIDE * SIDE);
  for (let i = 0; i < heights.length; i++) {
    const at = i * 4;
    if (bytes[at + 3] !== 255) throw new Error('Missing height in tile.');
    heights[i] = ((bytes[at] ?? 0) - 128) * 256 + (bytes[at + 1] ?? 0) + (bytes[at + 2] ?? 0) / 256;
  }
  // A few high resolution source strips contain a single scanline of
  // invalid heights. Repair only an isolated excursion of several km
  // between two close neighbours. A step, even a large one, must stay.
  if (level >= 10) {
    for (const stride of [SIDE, 1]) {
      for (let i = stride; i < heights.length - stride; i++) {
        if (stride === 1 && (i % SIDE === 0 || i % SIDE === SIDE - 1)) continue;
        const value = heights[i] ?? 0;
        const a = heights[i - stride] ?? value;
        if (Math.abs(value - a) < 4096) continue;
        const b = heights[i + stride] ?? value;
        if (Math.abs(a - b) < 160 && Math.abs(value - b) >= 4096) heights[i] = (a + b) / 2;
      }
    }
  }
  return heights;
}

/**
 * A missing tile leaves the broader survey in place. Pressure on this server must never
 * hold up the release itself. Share a CPU canvas across decodes, entirely inside the worker.
 */
function reader(url: string) {
  return async (until: AbortSignal) => {
    const result = await fetch(url, {
      signal: AbortSignal.any([until, AbortSignal.timeout(30_000)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!result.ok) throw new Error('Unable to load height map.');
    return new Uint8Array(await result.arrayBuffer());
  };
}

export function terrainSource({ thing, base, survey, ages }: Terrain): TerrainSource {
  const root = base.endsWith('/') ? base : `${base}/`;
  let canvas: OffscreenCanvasRenderingContext2D | null | undefined;
  return {
    thing,
    ...(survey && { survey: { ...survey, read: reader(survey.url) } }),
    ...(ages && { ages: { ...ages, read: reader(ages.url) } }),
    async read(z, x, y, until) {
      const signal = AbortSignal.any([until, AbortSignal.timeout(12_000)]);
      const response = await fetch(new URL(`${z}/${x}/${y}.png`, root), {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal,
      });
      if (!response.ok) throw new Error(`Height tile unavailable (${response.status}).`);
      const body = await response.blob();
      signal.throwIfAborted();
      const image = await createImageBitmap(body, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      try {
        signal.throwIfAborted();
        if (image.width !== SIDE || image.height !== SIDE)
          throw new Error('Wrong dimensions for height tile.');
        canvas ??= new OffscreenCanvas(SIDE, SIDE).getContext('2d', { willReadFrequently: true });
        if (!canvas) throw new Error('Cannot read height tiles.');
        // A transparent sample must never inherit the last tile's heights.
        canvas.globalCompositeOperation = 'copy';
        canvas.drawImage(image, 0, 0);
        return metresOf(canvas.getImageData(0, 0, SIDE, SIDE).data, z);
      } finally {
        image.close();
      }
    },
  };
}
