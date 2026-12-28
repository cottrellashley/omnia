import { expect, test } from 'vitest';
import { addSpan, spanOf } from '../../../contract/time/dates.ts';
import { onChip } from '../../../contract/time/on-chip.ts';
import { inOne } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';
import { RELEASE, randomDates } from './made-up.ts';

const AN_HOUR = { days: 0, nanoseconds: 3_600_000_000_000 };
const FURTHEST = 16_777_216;

test('a date on a page comes back from a 32-bit number as the same date', () => {
  const random = randomWholes(12n);
  for (const epoch of randomDates(13n)) {
    const unit = spanOf(BigInt(random(1, 10 ** random(1, 16))));
    const count = random(-FURTHEST, FURTHEST + 1);
    const date = addSpan(epoch, spanOf(inOne(unit) * BigInt(count)));
    const [onTheChip = Number.NaN] = Float32Array.of(onChip(date, { epoch, unit }).value ?? Number.NaN);
    expect(addSpan(epoch, spanOf(inOne(unit) * BigInt(onTheChip)))).toEqual(date);
  }
});

test('a date further from its epoch than a 32-bit number can count is refused', () => {
  const page = { epoch: RELEASE.first, unit: AN_HOUR };
  const at = (count: number) => onChip(addSpan(page.epoch, spanOf(inOne(AN_HOUR) * BigInt(count))), page);
  expect(at(FURTHEST)).toEqual({ value: FURTHEST });
  expect(at(-FURTHEST)).toEqual({ value: -FURTHEST });
  expect(Math.fround(FURTHEST + 1)).not.toBe(FURTHEST + 1);
  for (const count of [FURTHEST + 1, -FURTHEST - 1]) {
    expect(at(count).fault).toBe(
      'The date lies 16,777,217 units from the epoch of its page, and a 32-bit number is exact only up to ' +
        '16,777,216. Cut the page shorter in time, or count it in a coarser unit.',
    );
  }
});

test('a date between two units of its page is refused, and never rounded', () => {
  const page = { epoch: RELEASE.present, unit: AN_HOUR };
  for (const nanoseconds of [1n, -1n, 1_800_000_000_000n]) {
    expect(onChip(addSpan(page.epoch, spanOf(nanoseconds)), page).fault).toBe(
      'The date falls between two units of its page. Count the page in a finer unit.',
    );
  }
});

test('a page cannot be counted in units of no length', () => {
  const units = [spanOf(0n), spanOf(-1n)];
  for (const unit of units) {
    expect(() => onChip(RELEASE.present, { epoch: RELEASE.present, unit })).toThrow('longer than nothing');
  }
});
