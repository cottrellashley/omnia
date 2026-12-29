import { PNG } from 'pngjs';
import { describe, expect, test } from 'vitest';
import { stepBetween } from '../../tools/film/apart.ts';
import type { Drawn } from '../../tools/film/in-page.ts';
import { unevenIn } from '../../tools/film/jumps.ts';
import { dateInLink, lengthInWords, zoomOf } from '../../tools/film/way.ts';

/** A film of which only the steps matter. The first picture has none. */
function filmWith(...steps: readonly number[]): Drawn[] {
  return [undefined, ...steps].map((step, at) => {
    return { label: `picture ${at}`, width: 1, light: 100, step, isSettled: true, took: 0, picture: '' };
  });
}

describe('the steps that stand out', () => {
  test('a way on which each picture changes by a little more than the last one is even', () => {
    expect(unevenIn(filmWith(1, 2, 3.5, 6, 10, 6, 3.5, 2, 1))).toEqual([]);
  });

  test('a change that comes at once is named, with the pictures on both sides of it', () => {
    const [first, ...more] = unevenIn(filmWith(0.8, 0.8, 11.4, 1.5, 1.4));
    expect(more).toEqual([]);
    expect(first).toEqual({ at: 3, from: 'picture 2', to: 'picture 3', step: 11.4, beside: 1.5 });
  });

  test('a single picture that is unlike both of its neighbours is named, with those two', () => {
    const [first, ...more] = unevenIn(filmWith(1, 2, 80, 78, 2, 1));
    expect(more).toEqual([]);
    expect(first).toEqual({ at: 3, from: 'picture 2', to: 'picture 4', step: 80, beside: 2 });
    // One that differs far more from the one side than from the other is a jump, and is named once.
    expect(unevenIn(filmWith(1, 1, 20, 6, 1, 1)).map(({ at }) => at)).toEqual([3]);
    expect(unevenIn(filmWith(1, 1, 6, 20, 1, 1)).map(({ at }) => at)).toEqual([4]);
  });

  test('a film that begins or ends while something goes over evenly names no flash there', () => {
    expect(unevenIn(filmWith(0.7, 0.8, 4.2, 9.7, 14.2))).toEqual([]);
    expect(unevenIn(filmWith(14.2, 9.7, 4.2, 0.8, 0.7))).toEqual([]);
  });

  test('the worst comes first, and what no eye sees is left out', () => {
    const film = filmWith(0.1, 1.2, 0.1, 5, 0.3, 0.2, 9, 0.4);
    expect(unevenIn(film).map(({ step }) => step)).toEqual([9, 5]);
  });

  test('the first and the last step have one neighbour each', () => {
    expect(unevenIn(filmWith(7, 1, 1, 1)).map(({ at }) => at)).toEqual([1]);
    expect(unevenIn(filmWith(1, 1, 1, 7)).map(({ at }) => at)).toEqual([4]);
  });
});

describe('how far two pictures of a zoom are apart', () => {
  /** A picture with a white square in its middle on black, so many of its own widths across. */
  const square = (wide: number) => {
    const picture = new PNG({ width: 160, height: 120 });
    for (let at = 0; at < 160 * 120; at++) {
      const [x, y] = [(at % 160) - 79.5, Math.floor(at / 160) - 59.5];
      picture.data.fill(Math.max(Math.abs(x), Math.abs(y)) < 80 * wide ? 255 : 0, 4 * at, 4 * at + 3);
    }
    return picture;
  };

  test('what only grows by the zoom has not changed', () => {
    expect(stepBetween(square(0.2), square(0.4), 2)).toBe(0);
    expect(stepBetween(square(0.4), square(0.2), 0.5)).toBe(0);
  });

  test('what the zoom does not move has not changed either', () => {
    expect(stepBetween(square(0.4), square(0.4), 2)).toBe(0);
  });

  test('what goes at once counts by how much of the picture it took', () => {
    // It was 40 pixels wide and high, in a picture of 160 by 120.
    expect(stepBetween(square(0.25), square(0), 2)).toBeCloseTo((255 * 40 * 40) / (160 * 120), 6);
  });
});

describe('the pictures of a zoom', () => {
  test('they go evenly by halves from one width to the other, and both ends are among them', () => {
    const widths = zoomOf(800, 100, 2).map(({ words }) => Number(words.width));
    expect(widths).toHaveLength(7);
    expect([widths.at(0), widths.at(-1)]).toEqual([800, 100]);
    for (const [at, width] of widths.entries()) {
      if (at > 0) expect((widths[at - 1] ?? 0) / width).toBeCloseTo(Math.SQRT2, 9);
    }
  });

  test('a way out is as long as the way in', () => {
    expect(zoomOf(1, 1e3, 5)).toHaveLength(zoomOf(1e3, 1, 5).length);
  });

  test('a width is told in three digits, in the unit that it fills', () => {
    const told = [1.2e27, 2.2e7, 1500, 999.9, 0.124, 3e-9].map(lengthInWords);
    expect(told).toEqual(['127 billion ly', '22,000 km', '1.5 km', '1 km', '12.4 cm', '3 nm']);
  });
});

describe('a date as somebody writes it', () => {
  test('it becomes the day and the nanoseconds of a link', () => {
    expect(dateInLink('2026-06-21 04:00')).toBe('9668,14400000000000');
    expect(dateInLink('2000-01-01 00:00')).toBe('0,0');
  });

  test('a year stands for its middle, however long ago it was', () => {
    const [day = Number.NaN] = dateInLink('1850').split(',').map(Number);
    expect(day).toBe(-54_786 + 182);
    const [ago = Number.NaN] = dateInLink('-655000000').split(',').map(Number);
    expect(ago / 365.2425).toBeCloseTo(-655_002_000 + 0.5, 0);
  });

  test('what is no date is refused, and it says what to give', () => {
    expect(() => dateInLink('last summer')).toThrow('is no date');
  });
});
