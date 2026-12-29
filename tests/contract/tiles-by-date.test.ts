import { expect, test } from 'vitest';
import { type MapPieces, pieceAt, pieceBelow, piecesOver, shortestAt } from '../../contract/tiles-by-date.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { randomWholes } from '../random.ts';

const whole = randomWholes(157n);

/** Pieces that begin on random dates, all of them in the same few days, so that a random date often is one of those. */
function randomPieces(): MapPieces {
  const starts = new Set(Array.from({ length: whole(1, 20) }, () => whole(-40, 40)));
  return {
    starts: [...starts].sort((a, b) => a - b).map((day) => ({ day, nanoseconds: 0 })),
    together: Array.from({ length: whole(0, 5) }, () => 2 ** whole(0, 4)),
  };
}

test('every date lies in just one piece at each level, and that is the one to ask for', () => {
  for (let round = 0; round < 2_000; round += 1) {
    const pieces = randomPieces();
    const over = { face: 0, level: whole(0, 7), x: 0, y: 0 };
    const date: ExactDate = { day: whole(-50, 50), nanoseconds: whole(0, 2) };
    const holds = piecesOver({ pieces }, over).filter(({ from, to }) => {
      return (!from || compareDates(from, date) <= 0) && (!to || compareDates(date, to) < 0);
    });
    expect(holds.map(({ piece }) => piece)).toEqual([pieceAt({ pieces }, over, date)]);
  }
});

test('two dates in the same one of the shortest pieces have the same pages at every level', () => {
  let alike = 0;
  for (let round = 0; round < 2_000; round += 1) {
    const pieces = randomPieces();
    const [one, other] = [whole(-50, 50), whole(-50, 50)].map((day) => ({ day, nanoseconds: 0 })) as [
      ExactDate,
      ExactDate,
    ];
    if (shortestAt({ pieces }, one) !== shortestAt({ pieces }, other)) continue;
    alike += 1;
    for (let level = 0; level < 7; level += 1) {
      const over = { face: 0, level, x: 0, y: 0 };
      expect(pieceAt({ pieces }, over, one)).toBe(pieceAt({ pieces }, over, other));
    }
  }
  expect(alike).toBeGreaterThan(200);
});

test('where no level has longer pieces than the next finer one, each lies whole in the one below it', () => {
  for (let round = 0; round < 2_000; round += 1) {
    const { starts, together } = randomPieces();
    const pieces = { starts, together: [...together, 64, 64, 64].sort((a, b) => a - b) };
    const level = whole(0, pieces.together.length - 1);
    const date = { day: whole(-50, 50), nanoseconds: 0 };
    const [piece = 0, below] = [level, level + 1].map((level) => {
      return pieceAt({ pieces }, { face: 0, level, x: 0, y: 0 }, date);
    });
    expect(pieceBelow(pieces, piece, level)).toBe(below);
  }
});

test('a map that is not cut by date has one page for all dates, and its address names no piece', () => {
  const over = { face: 0, level: 0, x: 0, y: 0 };
  expect(piecesOver({}, over)).toEqual([{}]);
  expect(pieceAt({}, over, { day: 3, nanoseconds: 0 })).toBeUndefined();
});
