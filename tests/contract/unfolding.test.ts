import { expect, test } from 'vitest';
import { rowsOfLifts, unfoldOnce } from '../../contract/unfolding.ts';
import { unfoldedOnce } from '../oracles/unfolding.ts';
import { randomWholes } from '../random.ts';

test('four lifts that go along together give the same numbers to the last bit as one after another', () => {
  const random = randomWholes(86n);
  // A plane of a picture is 264 or 132 numbers across, and its folds end in odd corners as well.
  for (const across of [264, 132, 67, 33, 17, 9, 5, 4, 3, 2]) {
    const rows = rowsOfLifts(across);
    for (const length of new Set([across, (across + 1) >> 1])) {
      if (length < 2) continue;
      for (const share of [1, 0.02]) {
        const folded = Float32Array.from({ length: across * across }, () => {
          return random(0, 1000) < 1000 * share ? random(-30_000, 30_001) / 7 : 0;
        });
        const undoes = Array.from({ length: 4 }, () => random(-2000, 2001) / 1013) as [
          number,
          number,
          number,
          number,
        ];
        const found = new Float32Array(folded.length);
        unfoldOnce(folded, found, across, length, undoes, rows);
        expect(found, `${length} of ${across}`).toEqual(unfoldedOnce(folded, across, length, undoes));
      }
    }
  }
});
