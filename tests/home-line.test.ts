import { expect, test } from 'vitest';
import { HomeLine } from './home-line.ts';

/** The instants in ms at which pages are whole, when they are all asked for at once on a line of 30 Mbit/s and 60 ms. */
function arrivals(sizes: readonly number[], line = new HomeLine<number>(30, 60)): number[] {
  for (const [page, bytes] of sizes.entries()) line.ask(page, bytes);
  const at: number[] = [];
  for (let ms = 1; at.length < sizes.length; ms += 1) {
    for (const page of line.step()) {
      expect(page).toBe(at.length);
      at.push(ms);
    }
  }
  return at;
}

test('a small page comes after a round trip, and the time that its bytes take', () => {
  // 30 megabits are 3,750 bytes in 1 ms. After the heads of the packets, 3,562 are left for answers.
  expect(arrivals([3_000])).toEqual([60]);
  expect(arrivals([13_000])).toEqual([63]);
});

test('pages come one after another, in the order in which they were asked for', () => {
  const at = arrivals(Array.from({ length: 50 }, () => 1_000));
  expect(at).toEqual(at.toSorted((one, other) => one - other));
});

test('the first bytes on a line that rested come slowly', () => {
  // Four round trips bring 14,600 bytes, then two, four and eight times as many. From then on the line itself holds back.
  const [whole = 0] = arrivals([2_000_000]);
  const byHand = 5 * 60 + (2_000_200 - 15 * 14_600) / 3_562;
  expect(Math.abs(whole - byHand)).toBeLessThan(5);
});

test('a full line brings all that it can', () => {
  const at = arrivals(Array.from({ length: 400 }, () => 24_000));
  const [from = 0, to = 0] = [at[100], at.at(-1)];
  expect((299 * 24_200) / (to - from)).toBeGreaterThan(0.99 * 3_562);
});

test('a line that rests for long starts slowly again', () => {
  const line = new HomeLine<number>(30, 60);
  const [cold = 0] = arrivals([500_000], line);
  const [warm = 0] = arrivals([500_000], line);
  expect(warm).toBeLessThan(cold - 100);
  for (let ms = 0; ms < 3_000; ms += 1) line.step();
  expect(arrivals([500_000], line)).toEqual([cold]);
});

test('it says how many bytes were asked for and are not here', () => {
  const line = new HomeLine<number>(30, 60);
  line.ask(0, 5_000);
  line.ask(1, 7_000);
  expect(line.underWay).toBe(12_000);
  while (line.step().length === 0);
  expect(line.underWay).toBe(7_000);
});

test('it can become another line, and what was asked for still comes', () => {
  const line = new HomeLine<number>(30, 60);
  line.ask(0, 3_000);
  line.become(15, 100);
  // It takes 30 ms to the host as before, 1 ms more to be sent at half the speed, and 50 ms back.
  let ms = 1;
  while (line.step().length === 0) ms += 1;
  expect(ms).toBe(81);
  expect(arrivals([3_000], line)).toEqual([101]);
});
