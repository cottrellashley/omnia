import { expect, test } from 'vitest';
import { calendarOf } from '../../../contract/time/calendar.ts';
import { STILL, timeCovered } from '../../../contract/time/pace.ts';
import { inOne } from '../../oracles/time.ts';
import { randomWholes } from '../../random.ts';
import { LAST, RELEASE, sound } from './made-up.ts';

const A_SECOND = { days: 0, nanoseconds: 1_000_000_000 };

test('at one second a second, sixty pictures cover one second exactly', () => {
  expect(timeCovered(A_SECOND, 60)).toEqual({ days: 0, nanoseconds: 16_666_666 });
  expect(timeCovered(A_SECOND, 60, 59)).toEqual({ days: 0, nanoseconds: 983_333_333 });
  expect(timeCovered(A_SECOND, 60, 60)).toEqual(A_SECOND);
});

test('a pace of a million years a second is as exact as a pace of one second', () => {
  const pace = sound(sound(calendarOf(RELEASE.calendar)).years(1_000_000));
  expect(timeCovered(pace, 60)).toEqual({ days: 6_087_375, nanoseconds: 0 });
  expect(timeCovered(pace, 60, 60)).toEqual(pace);
});

test('a still covers nothing, however many pictures it is drawn in', () => {
  expect(timeCovered(STILL, 60)).toEqual({ days: 0, nanoseconds: 0 });
  expect(timeCovered(STILL, 60, 1_000_000)).toEqual({ days: 0, nanoseconds: 0 });
});

test('a pace far below a nanosecond a second is shared out over the pictures as well', () => {
  const pace = { days: 0, nanoseconds: 0, finer: `${'0'.repeat(26)}6` };
  expect(timeCovered(pace, 60)).toEqual({ ...pace, finer: `${'0'.repeat(27)}1` });
  expect(timeCovered(pace, 60, 60)).toEqual(pace);
  const third = timeCovered(pace, 36);
  expect(third).toEqual({ ...pace, finer: `${'0'.repeat(27)}1${'6'.repeat(17)}` });
});

test('a pace can run back', () => {
  const back = { days: -1, nanoseconds: LAST + 1 - A_SECOND.nanoseconds };
  expect(timeCovered(back, 60)).toEqual({ days: -1, nanoseconds: LAST + 1 - 16_666_667 });
  expect(timeCovered(back, 60, 60)).toEqual(back);
});

test('the date never drifts from the pace, after any count of pictures', () => {
  const random = randomWholes(11n);
  for (let count = 0; count < 10_000; count += 1) {
    const pace = { days: random(-84_000_000_000, 84_000_000_000), nanoseconds: random(0, LAST + 1) };
    const [picturesASecond, pictures] = [random(24, 241), random(0, 10_000)];
    const covered = (more: number) => inOne(timeCovered(pace, picturesASecond, pictures + more));
    expect(covered(picturesASecond) - covered(0)).toBe(inOne(pace));
  }
});

test('a count of pictures a second that cannot be is refused', () => {
  for (const picturesASecond of [0, -60, 59.94, Number.NaN]) {
    expect(() => timeCovered(A_SECOND, picturesASecond)).toThrow(
      `There are ${picturesASecond} pictures a second.`,
    );
  }
});
