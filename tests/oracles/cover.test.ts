import { expect, test } from 'vitest';
import { randomWholes } from '../random.ts';
import { cover, type Piece } from './cover.ts';
import { inOne } from './time.ts';

/** A piece from one day to another, and from one width to another. Its dates may lie some nanoseconds after midnight. */
function piece(from: number, to: number, smallest: number, largest: number, late = [0, 0]): Piece {
  const [first = 0, second = 0] = late;
  return {
    dates: { from: { day: from, nanoseconds: first }, to: { day: to, nanoseconds: second } },
    widths: [smallest, largest],
  };
}

test('a grid of nine squares, worked by hand', () => {
  /*
   *            day 0       day 4      a tick later       day 10
   *   1000 m     +-----------+-----------+-----------+
   *              |    far    |    far    |    far    |
   *    100 m     +-----------+-----------+-----------+
   *              |   early   |           |           |
   *     50 m     +-----------+-----------+-----------+
   *              |   early   |           |   late    |
   *      1 m     +-----------+-----------+-----------+
   */
  const far = piece(0, 10, 100, 1000);
  const early = piece(0, 4, 1, 100);
  const late = piece(4, 10, 1, 50, [1, 0]);
  expect(cover(piece(0, 10, 1, 1000), [far, early, late])).toEqual([
    { ...piece(0, 4, 1, 50), by: [early] },
    { ...piece(0, 4, 50, 100), by: [early] },
    { ...piece(0, 4, 100, 1000), by: [far] },
    { ...piece(4, 4, 1, 50, [0, 1]), by: [] },
    { ...piece(4, 4, 50, 100, [0, 1]), by: [] },
    { ...piece(4, 4, 100, 1000, [0, 1]), by: [far] },
    { ...piece(4, 10, 1, 50, [1, 0]), by: [late] },
    { ...piece(4, 10, 50, 100, [1, 0]), by: [] },
    { ...piece(4, 10, 100, 1000, [1, 0]), by: [far] },
  ]);
});

test('where nothing is prepared, the whole is one hole', () => {
  const whole = piece(-5, 5, 2, 3);
  expect(cover(whole, [])).toEqual([{ ...whole, by: [] }]);
  // These touch the whole, and serve none of it.
  const beside = [piece(-9, -5, 2, 3), piece(5, 9, 2, 3), piece(-5, 5, 1, 2), piece(-5, 5, 3, 4)];
  expect(cover(whole, beside)).toEqual([{ ...whole, by: [] }]);
});

test('what is prepared beyond the whole is cut off, and what is prepared twice is named twice', () => {
  const whole = piece(0, 1, 10, 20);
  const both = [piece(-9, 9, 1, 99), piece(0, 1, 10, 20)];
  expect(cover(whole, both)).toEqual([{ ...whole, by: both }]);
});

test('the squares fill the whole once, and each point is served by what is prepared there', () => {
  const random = randomWholes(8n);
  const ordered = (from: number, to: number) => {
    const first = random(from, to);
    return [first, random(first + 1, to + 1)] as const;
  };
  const any = () => piece(...ordered(-3, 13), ...ordered(1, 14), [random(0, 3), random(3, 6)]);
  for (let round = 0; round < 200; round += 1) {
    const whole = piece(0, 10, 3, 12);
    const prepared = Array.from({ length: random(0, 8) }, any);
    const squares = cover(whole, prepared);
    expect(squares.reduce((sum, square) => sum + sizeOf(square), 0n)).toBe(sizeOf(whole));
    for (let point = 0; point < 20; point += 1) {
      // No piece starts or ends at this second, or at half a metre.
      const at: Point = { day: random(0, 10), nanoseconds: random(6, 9), width: random(3, 12) + 0.5 };
      const [square, ...others] = squares.filter((square) => holds(square, at));
      expect(others).toEqual([]);
      expect(square?.by).toEqual(prepared.filter((piece) => holds(piece, at)));
    }
  }
});

interface Point {
  readonly day: number;
  readonly nanoseconds: number;
  readonly width: number;
}

function holds({ dates, widths }: Piece, { width, ...date }: Point): boolean {
  const isDuring = inOne(dates.from) <= inOne(date) && inOne(date) < inOne(dates.to);
  return isDuring && widths[0] <= width && width <= widths[1];
}

function sizeOf({ dates, widths }: Piece): bigint {
  return (inOne(dates.to) - inOne(dates.from)) * BigInt(widths[1] - widths[0]);
}
