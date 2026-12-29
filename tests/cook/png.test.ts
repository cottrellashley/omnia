import { PNG, type PNGOptions } from 'pngjs';
import { expect, test } from 'vitest';
import { rasterIn } from '../../cook/map/png.ts';
import { randomWholes } from '../random.ts';

const [ACROSS, DOWN] = [23, 11];

/** A picture whose rows change in every way that a filter is made for: evenly to the right, evenly down, and not at all. */
function numbers(): Uint8Array {
  const random = randomWholes(91n);
  const read = (column: number, row: number, at: number) => {
    if (row < 3) return 7 * column + at;
    return row < 6 ? 31 * row + at : random(0, 256);
  };
  return Uint8Array.from({ length: 4 * ACROSS * DOWN }, (_, place) => {
    const pixel = Math.floor(place / 4);
    return read(pixel % ACROSS, Math.floor(pixel / ACROSS), place % 4);
  });
}

function written(options: PNGOptions): Uint8Array {
  const png = new PNG({ width: ACROSS, height: DOWN });
  png.data.set(numbers());
  return new Uint8Array(PNG.sync.write(png, options));
}

test('a file is read as it was drawn, whichever filters its rows went through', () => {
  for (const filterType of [0, 1, 2, 3, 4, -1]) {
    const { value } = rasterIn(written({ filterType: filterType as never }));
    expect(value?.across).toBe(ACROSS);
    expect(value?.down).toBe(DOWN);
    expect([...(value?.numbers ?? [])]).toEqual([...numbers()]);
  }
});

test('a file with one number for each pixel is read as it was drawn as well', () => {
  const grey = numbers().filter((_, place) => place % 4 === 0);
  const png = new PNG({ width: ACROSS, height: DOWN, colorType: 0 });
  for (const [pixel, number] of grey.entries()) png.data.set([number, number, number, 255], 4 * pixel);
  const file = new Uint8Array(PNG.sync.write(png, { colorType: 0, inputColorType: 6 }));
  expect(rasterIn(file, 1).value).toEqual({ across: ACROSS, down: DOWN, numbers: grey });
  expect(rasterIn(file).fault).toMatch(/Write it with red, green, blue and alpha/);
  expect(rasterIn(written({ filterType: 0 as never }), 1).fault).toMatch(/Write it with shades of grey/);
});

test('a file of another sort, or of other numbers, is refused in words', () => {
  expect(rasterIn(new TextEncoder().encode('GIF89a')).fault).toContain('no PNG');
  expect(rasterIn(new Uint8Array(0)).fault).toContain('no PNG');
  for (const other of [{ colorType: 2 }, { colorType: 0 }, { bitDepth: 16 }] as PNGOptions[]) {
    expect(rasterIn(written(other)).fault).toContain('red, green, blue and alpha');
  }
});

test('a file that is cut short or damaged is refused', () => {
  const file = written({});
  for (const length of [40, file.length / 2, file.length - 20]) {
    expect(rasterIn(file.subarray(0, length)).fault).toContain('cut short');
  }
  const damaged = Uint8Array.from(file, (byte, at) => (at === file.length >> 1 ? byte ^ 255 : byte));
  expect(rasterIn(damaged).value?.numbers).not.toEqual(numbers());
});
