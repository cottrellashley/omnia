import { describe, expect, test } from 'vitest';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import { dateOf, type Run } from '../../engine/run/clock.ts';
import { ran } from '../oracles/moves.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/* To which date a run of time comes, by the count of its pictures. */

/** A length of time of so many nanoseconds. */
function span(nanoseconds: bigint): Span {
  const { day, nanoseconds: rest } = dateIn(nanoseconds);
  return { days: day, nanoseconds: rest };
}

const YEAR = 365n * 86_400_000_000_000n;

describe.for(WORLDS)('in tiny world %s', (name) => {
  const world = tinyWorld(name);
  const { release } = world;
  const [start, present] = [inOne(release.start), inOne(release.present)];
  // The root is there from the start to the present, so nothing but the end stops the run.
  const root = world.things.find(({ parent }) => parent === undefined)?.id ?? '';
  const whole = randomWholes(81n);
  const share = () => BigInt(whole(0, 1_000_001));
  const dateWithin = () => dateIn(start + ((present - start) * share()) / 1_000_000n);
  /** A pace of some seconds up to billions of years in each second, on or back. */
  const pace = () => {
    const covered = (BigInt(whole(1, 1000)) * YEAR * 10n ** BigInt(whole(0, 15))) / 10n ** 7n;
    return span(whole(0, 2) === 0 ? covered : -covered);
  };

  test('a run comes to the date of the oracle, on and back, and is over at an end', () => {
    let ends = 0;
    for (let at = 0; at < 300; at += 1) {
      const run: Run = {
        from: dateWithin(),
        pace: pace(),
        aSecond: whole(1, 241),
        pictures: whole(1, 20_000),
      };
      const view = { ...release.firstView, chosen: root, date: run.from, pace: run.pace };
      const wanted = ran(world, view, run.aSecond, run.pictures);
      const isOver = wanted.pace === STILL;
      expect(dateOf(run, release)).toEqual({ date: wanted.date, isOver });
      if (isOver) ends += 1;
    }
    expect(ends).toBeGreaterThan(20);
    expect(ends).toBeLessThan(280);
  });

  test('a second of pictures covers the pace exactly, however many pictures there are in it', () => {
    for (let at = 0; at < 300; at += 1) {
      const [aSecond, seconds] = [whole(1, 241), whole(0, 100)];
      const covered = BigInt(whole(-1_000_000_000, 1_000_000_000)) * 86_399_999_999_983n;
      const from = dateIn((start + present) / 2n);
      const { date } = dateOf({ from, pace: span(covered), aSecond, pictures: seconds * aSecond }, release);
      expect(inOne(date) - inOne(from)).toBe(covered * BigInt(seconds));
    }
  });

  test('a run that is counted anew again and again loses less than a nanosecond each time', () => {
    const pace = span(86_399_999_999_983n);
    const first = dateIn((start + present) / 2n);
    let [run, gone, anew]: [Run, number, number] = [{ from: first, pace, aSecond: 60, pictures: 0 }, 0, 0];
    for (; gone < 60_000; gone += 1) {
      if (whole(0, 5) === 0) {
        run = { ...run, from: dateOf(run, release).date, pictures: 0 };
        anew += 1;
      }
      run = { ...run, pictures: run.pictures + 1 };
    }
    const wanted = inOne(dateOf({ from: first, pace, aSecond: 60, pictures: gone }, release).date);
    const lost = wanted - inOne(dateOf(run, release).date);
    expect(lost).toBeGreaterThanOrEqual(0n);
    expect(lost).toBeLessThanOrEqual(BigInt(anew));
  });

  test.for([
    ['the largest pace that can be written', span(BigInt(Number.MAX_SAFE_INTEGER) * 86_400_000_000_000n)],
    ['the largest pace back', span(BigInt(Number.MIN_SAFE_INTEGER) * 86_400_000_000_000n)],
  ] as const)('%s stops at the end', ([, pace]) => {
    const end: ExactDate = pace.days < 0 ? release.start : release.present;
    for (const pictures of [1, 60, 1_000_000_000]) {
      const run = { from: dateWithin(), pace, aSecond: 60, pictures };
      expect(dateOf(run, release)).toEqual({ date: end, isOver: true });
    }
  });

  test('a run away from an end begins there, and one toward it is over before it begins', () => {
    const day = { days: 1, nanoseconds: 0 };
    const back = { days: -1, nanoseconds: 0 };
    const still = { aSecond: 60, pictures: 0 };
    const { start, present } = release;
    expect(dateOf({ from: present, pace: day, ...still }, release)).toEqual({ date: present, isOver: true });
    expect(dateOf({ from: present, pace: back, ...still }, release)).toEqual({
      date: present,
      isOver: false,
    });
    expect(dateOf({ from: start, pace: back, ...still }, release)).toEqual({ date: start, isOver: true });
    expect(dateOf({ from: start, pace: day, ...still }, release)).toEqual({ date: start, isOver: false });
  });
});
