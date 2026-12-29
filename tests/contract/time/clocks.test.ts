import { expect, test } from 'vitest';
import { calendarOf } from '../../../contract/time/calendar.ts';
import { dateOfTick, readTick } from '../../../contract/time/clocks.ts';
import { addSpan, type Span, spanBetween } from '../../../contract/time/dates.ts';
import { readGivenDate } from '../../../contract/time/given.ts';
import { inOne } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';
import { LAST, RELEASE, sound } from './made-up.ts';

const calendar = sound(calendarOf(RELEASE.calendar));

test('ticks of 10^-43 of a second are placed exactly, one by one, and down to a nanosecond once that is close enough', () => {
  const doubt = sound(calendar.years(20_000_000));
  const clock = { name: 'first instants', tick: '1/10^43', zero: { date: RELEASE.first, doubt } };
  const after = (span: Span) => addSpan(RELEASE.first, span);
  const aNanosecond = 10n ** 34n;
  const exactly = (span: Span) => ({ date: after(span), doubt, exact: true });

  expect(dateOfTick(clock, 0n)).toEqual({ date: RELEASE.first, doubt, exact: true });
  expect(dateOfTick(clock, 1n)).toEqual(exactly({ days: 0, nanoseconds: 0, finer: `${'0'.repeat(33)}1` }));
  expect(dateOfTick(clock, aNanosecond - 1n)).toEqual(
    exactly({ days: 0, nanoseconds: 0, finer: '9'.repeat(34) }),
  );
  expect(dateOfTick(clock, aNanosecond)).toEqual(exactly({ days: 0, nanoseconds: 1 }));
  expect(dateOfTick(clock, -1n)).toEqual(exactly({ days: -1, nanoseconds: LAST, finer: '9'.repeat(34) }));
  const aDay = 86_400n * 10n ** 43n;
  expect(dateOfTick(clock, aDay)).toEqual(exactly({ days: 1, nanoseconds: 0 }));
  // A tick after a whole day falls inside a nanosecond, and nobody sees where.
  expect(dateOfTick(clock, aDay + 1n)).toEqual({ ...exactly({ days: 1, nanoseconds: 0 }), exact: false });
});

test('the hours of a collision are exact, though its year is in doubt by a million', () => {
  const zero = sound(readGivenDate({ year: -80_000_000, doubt: 1_000_000 }, calendar));
  const clock = { name: 'collision', tick: '1', zero };
  const [impact, tenHours, aSecondBefore] = [0n, 36_000n, -1n].map((tick) => dateOfTick(clock, tick));

  expect([impact, tenHours, aSecondBefore].map((tick) => calendar.inWords(tick?.date ?? zero.date))).toEqual([
    '-80000000-07-02 00:00:00',
    '-80000000-07-02 10:00:00',
    '-80000000-07-01 23:59:59',
  ]);
  for (const tick of [impact, tenHours, aSecondBefore]) {
    expect(tick).toMatchObject({ doubt: { days: 365_242_500, nanoseconds: 0 }, exact: true });
  }
});

test('a tick falls within the nanosecond that it is given, whatever its length', () => {
  const random = randomWholes(10n);
  const zero = { date: RELEASE.present, doubt: { days: 0, nanoseconds: 0 } };
  for (let count = 0; count < 10_000; count += 1) {
    const [over, under, tick] = [random(1, 1_000), random(1, 1_000_000), random(-1e12, 1e12)];
    const { date, exact } = dateOfTick({ name: 'any', tick: `${over}/${under}`, zero }, BigInt(tick));
    const begins = inOne(spanBetween(zero.date, date)) * BigInt(under);
    const falls = BigInt(tick) * BigInt(over) * 1_000_000_000n;
    expect(begins <= falls && falls < begins + BigInt(under)).toBe(true);
    expect(exact).toBe(begins === falls);
  }
});

test('the length of a tick is a fraction in words, and never a decimal number', () => {
  for (const second of [1, '1']) expect(readTick(second)).toEqual({ value: { over: 1n, under: 1n } });
  expect(readTick('3/1000')).toEqual({ value: { over: 3n, under: 1_000n } });
  expect(readTick('10^3')).toEqual({ value: { over: 1_000n, under: 1n } });
  expect(readTick('2^3/10^43')).toEqual({ value: { over: 8n, under: 10n ** 43n } });
  for (const words of ['', '0', '0/5', '1/0', '-1', '0.001', '1e-43', '10^-43', 'a second']) {
    expect(readTick(words).fault).toBe(
      `The length of a tick is "${words}". Give seconds as a fraction, as in 1, 1/1000 or 1/10^43.`,
    );
  }
  expect(readTick(0.001).fault).toContain('The length of a tick is 0.001. Give seconds as a fraction');
  expect(readTick(undefined).fault).toContain('The length of a tick is missing. Give seconds as a fraction');
  const zero = { date: RELEASE.present, doubt: { days: 0, nanoseconds: 0 } };
  expect(() => dateOfTick({ name: 'any', tick: 0, zero }, 1n)).toThrow('The length of a tick is 0.');
});
