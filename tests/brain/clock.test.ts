import { describe, expect, test } from 'vitest';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import {
  byOne,
  type Change,
  countedFrom,
  dateOf,
  isChanging,
  isOverAt,
  type Run,
  roundsByOf,
  runWithChange,
  secondsByFlow,
  speedOf,
  type TurnOver,
} from '../../engine/brain/clock.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { ran } from '../oracles/moves.ts';
import { dateIn, dateInFinest, FINEST, inFinest, inOne, toldIn } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

/* To which date a run of time comes, by the count of its pictures. */

/** A length of time of so many of the finest steps. */
function spanInFinest(steps: bigint): Span {
  const { day: days, ...rest } = dateInFinest(steps);
  return { days, ...rest };
}

/** A length of time of so many nanoseconds. */
const span = (nanoseconds: bigint) => spanInFinest(nanoseconds * FINEST);

const YEAR = 365n * 86_400_000_000_000n;
const changes = limits.pictures.changeOfPace;

describe.for(WORLDS)('in tiny world %s', (name) => {
  const world = tinyWorld(name);
  const { release } = world;
  const [start, present] = [inOne(release.start), inOne(release.present)];
  // The root is there from the start to the present, so nothing but the end stops the run.
  const root = world.things.find(({ parent }) => parent === undefined)?.id ?? '';
  const whole = randomWholes(81n);
  const share = () => BigInt(whole(0, 1_000_001));
  const dateWithin = () => dateIn(start + ((present - start) * share()) / 1_000_000n);
  /** A pace of some seconds up to billions of years in each second, on or back. One in four is far slower than that. */
  const pace = () => {
    const power = whole(0, 4) === 0 ? whole(-45, 0) : whole(0, 15);
    const covered = (BigInt(whole(1, 1000)) * YEAR * FINEST * 10n ** BigInt(power + 45)) / 10n ** 52n;
    return spanInFinest(whole(0, 2) === 0 ? covered : -covered);
  };

  /** To which date a run at a pace has come, and whether it is over there. */
  const comesTo = (run: Run, pace: Pace) => {
    const date = dateOf(run, pace, release);
    return { date, isOver: isOverAt(date, pace, release) };
  };

  test('a run comes to the date of the oracle, on and back, and is over at an end', () => {
    let ends = 0;
    for (let at = 0; at < 300; at += 1) {
      const run: Run = { from: dateWithin(), aSecond: whole(1, 241), pictures: whole(1, 20_000) };
      const view = { ...release.firstView, chosen: root, date: run.from, pace: pace() };
      const wanted = ran(world, view, run.aSecond, run.pictures);
      const isOver = wanted.pace === STILL;
      expect(comesTo(run, view.pace)).toEqual({ date: wanted.date, isOver });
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
      const { date } = comesTo({ from, aSecond, pictures: seconds * aSecond }, span(covered));
      expect(inOne(date) - inOne(from)).toBe(covered * BigInt(seconds));
    }
  });

  test('a run that is counted anew again and again loses less than a nanosecond each time', () => {
    const pace = span(86_399_999_999_983n);
    const first = dateIn((start + present) / 2n);
    let [run, gone, anew]: [Run, number, number] = [{ from: first, aSecond: 60, pictures: 0 }, 0, 0];
    for (; gone < 60_000; gone += 1) {
      if (whole(0, 5) === 0) {
        run = { ...run, from: comesTo(run, pace).date, pictures: 0 };
        anew += 1;
      }
      run = { ...run, pictures: run.pictures + 1 };
    }
    const wanted = inOne(comesTo({ from: first, aSecond: 60, pictures: gone }, pace).date);
    const lost = wanted - inOne(comesTo(run, pace).date);
    expect(lost).toBeGreaterThanOrEqual(0n);
    expect(lost).toBeLessThanOrEqual(BigInt(anew));
  });

  /**
   * What a run covers while its pace comes in, half a picture after half a picture. In each of them time runs as fast in
   * the mean as in its middle. It is given with what it has to be divided by. While all that goes round turns over first,
   * time still runs as it did before.
   */
  const coveredSlowly = ({ pictures, aSecond, change }: Run, pace: Pace): readonly [bigint, bigint] => {
    const { before, halves, turn } = change as Change;
    const [was, on, all] = [inFinest(before), inFinest(pace), BigInt(halves)];
    const waits = turn?.isFirst ? BigInt(turn.halves - turn.gone) : 0n;
    let sum = 0n;
    for (let half = 1n - waits; half <= 2n * BigInt(pictures) - waits; half += 1n) {
      if (half <= 0n) sum += 2n * all * was;
      else sum += half <= all ? 2n * all * was + (on - was) * (2n * half - 1n) : 2n * all * on;
    }
    return [sum, 4n * all * BigInt(aSecond)];
  };

  /** A change in which whatever goes round turns over as well, before the speed changes or after it. */
  const turning = (run: Run, isFirst: boolean, halves = whole(0, 2 * run.aSecond)): Run => {
    const { from, change } = run;
    const { before } = change as Change;
    const turn = { from: byOne(before, from), since: from, halves, gone: 0, isFirst };
    return { ...run, change: { ...(change as Change), turn } };
  };

  test('while another pace comes in, a run covers what its speed gives in each picture, and the speed never jumps', () => {
    let ends = 0;
    for (let at = 0; at < 300; at += 1) {
      const [from, before, to] = [dateWithin(), whole(0, 4) === 0 ? STILL : pace(), pace()];
      const aSecond = whole(1, 241);
      const asked = whole(0, 4) === 0 ? STILL : to;
      const plain = runWithChange(from, before, asked, aSecond);
      const seconds = isStill(asked) ? changes.stopsInSeconds : changes.comesInSeconds;
      expect(plain.change?.halves).toBe(Math.round(2 * seconds * aSecond));
      const begun = whole(0, 2) === 0 ? plain : turning(plain, whole(0, 2) === 0);
      expect(speedOf(begun, asked)).toEqual(before);
      const run = { ...begun, pictures: whole(0, 3 * aSecond) };
      const { halves, turn } = run.change as Change;
      expect(isChanging(run)).toBe(2 * run.pictures < halves + (turn?.halves ?? 0));
      if (!isChanging(run)) expect(speedOf(run, asked)).toBe(asked);
      const [covered, by] = coveredSlowly(run, asked);
      const [low, high] = [start, present].map((end) => (end - inOne(from)) * FINEST) as [bigint, bigint];
      const gone = inFinest(dateOf(run, asked, release)) - inFinest(from);
      const isOver = covered <= low * by || covered >= high * by;
      if (isOver) expect(gone).toBe(covered <= low * by ? low : high);
      else expect(gone).toBe(toldIn(covered, by));
      if (isOver) ends += 1;
    }
    expect(ends).toBeLessThan(250);
  });

  test('a run that is counted anew while its pace comes in goes on along the same curve', () => {
    const middle = dateIn((start + present) / 2n);
    for (let at = 0; at < 300; at += 1) {
      const [before, asked] = [
        span(BigInt(whole(-1e9, 1e9)) * 86_399_999n),
        span(BigInt(whole(-1e9, 1e9)) * 7n),
      ];
      const aSecond = whole(2, 241);
      const plain = runWithChange(middle, before, asked, aSecond);
      const all = whole(0, 2) === 0 ? plain : turning(plain, whole(0, 2) === 0);
      const [first, second] = [whole(0, 2 * aSecond), whole(0, 2 * aSecond)];
      const half = { ...all, pictures: first };
      const anew = countedFrom(half, dateOf(half, asked, release), asked);
      expect(anew.pictures).toBe(0);
      const [straight, inTwo] = [
        dateOf({ ...all, pictures: first + second }, asked, release),
        dateOf({ ...anew, pictures: second }, asked, release),
      ];
      // The speed in between is rounded to a nanosecond, and so is the date.
      const lost = Number(inFinest(straight) - inFinest(inTwo)) / Number(FINEST);
      expect(Math.abs(lost)).toBeLessThanOrEqual(2 + second / aSecond);
      if (!all.change?.turn || !anew.change) continue;
      const [one, two] = [
        { ...all, pictures: first + second },
        { ...anew, pictures: second },
      ].map((run) => {
        return roundsByOf(run, asked).map(({ counts }) => counts);
      });
      expect(two).toEqual(one);
    }
  });

  test('all that goes round turns over from the paces before to the new one alone, and all of them count as one', () => {
    const middle = dateIn((start + present) / 2n);
    for (let at = 0; at < 200; at += 1) {
      const [first, asked, last] = [pace(), pace(), pace()];
      const aSecond = whole(24, 241);
      const isFirst = whole(0, 2) === 0;
      const begun = turning(runWithChange(middle, first, asked, aSecond), isFirst, whole(2, aSecond));
      const { halves, turn } = begun.change as Change & { turn: TurnOver };
      expect(roundsByOf(begun, asked)).toEqual(turn.from);
      const over = { ...begun, pictures: Math.ceil((halves + turn.halves) / 2) };
      expect(roundsByOf(over, asked)).toEqual(byOne(asked, middle));
      // Amid that somebody sets one more pace.
      const waits = isFirst ? 0 : halves;
      const amid = { ...begun, pictures: Math.floor(waits / 2) + whole(1, Math.ceil(turn.halves / 2) + 1) };
      const from = roundsByOf(amid, asked);
      const again = { ...runWithChange(middle, speedOf(amid, asked), last, aSecond), pictures: 1 };
      const then = {
        ...again,
        change: { ...(again.change as Change), turn: { ...turn, from, halves: 60, isFirst: true } },
      };
      const paces = roundsByOf(then, last);
      expect(paces.map(({ pace }) => pace)).toEqual([...from.map(({ pace }) => pace), last]);
      expect(paces.reduce((sum, { counts }) => sum + counts, 0)).toBeCloseTo(1, 12);
    }
  });

  test('on the way to a slower pace, time covers no more than about half of what is left to an end', () => {
    for (let at = 0; at < 200; at += 1) {
      const aSecond = whole(24, 241);
      const seconds = whole(1, 3000) / 1000;
      // It would take so many seconds to the end at the speed that it has.
      const from = dateIn(present - 86_400_000_000_000n * BigInt(whole(1, 1_000_000)));
      const left = present - inOne(from);
      const before = span((left * 1_000_000n) / BigInt(Math.round(seconds * 1_000_000)));
      const slower = span(inFinest(before) / FINEST / BigInt(whole(2, 1_000_000)));
      const run = runWithChange(from, before, slower, aSecond, seconds);
      const { halves } = run.change as Change;
      expect(halves).toBe(Math.round(2 * Math.min(seconds, changes.comesInSeconds) * aSecond));
      const gone = inOne(dateOf({ ...run, pictures: Math.ceil(halves / 2) }, slower, release)) - inOne(from);
      // The slower pace covers a part of it as well, and the last picture may be counted in full.
      expect(Number(gone) / Number(left)).toBeLessThan(0.76 + 2 / aSecond / seconds);
    }
  });

  test('a run on a screen that shows another count of pictures is as fast, and its change takes as long', () => {
    const run = { ...runWithChange(dateIn(present / 2n), STILL, span(10n ** 15n), 60), pictures: 20 };
    const anew = countedFrom(run, run.from, span(10n ** 15n), 120);
    expect(speedOf(anew, span(10n ** 15n))).toEqual(speedOf(run, span(10n ** 15n)));
    expect(anew.change?.halves).toBe(160);
    const { change } = countedFrom(turning(run, true, 60), run.from, span(10n ** 15n), 120);
    expect(change).toMatchObject({ halves: 240, turn: { halves: 120, gone: 80 } });
  });

  test('the flow comes in as any pace does', () => {
    for (let at = 0; at < 100; at += 1) {
      const aSecond = whole(1, 241);
      const run = runWithChange(release.start, STILL, 'flow', aSecond);
      const pictures = whole(0, 3 * aSecond);
      const halves = (run.change as Change).halves;
      let sum = 0;
      for (let half = 1; half <= 2 * pictures; half += 1) sum += Math.min(1, (half - 0.5) / halves);
      expect(secondsByFlow({ ...run, pictures })).toBeCloseTo(sum / (2 * aSecond), 9);
    }
    expect(secondsByFlow({ from: release.start, pictures: 90, aSecond: 60 })).toBe(1.5);
  });

  test.for([
    ['the largest pace that can be written', span(BigInt(Number.MAX_SAFE_INTEGER) * 86_400_000_000_000n)],
    ['the largest pace back', span(BigInt(Number.MIN_SAFE_INTEGER) * 86_400_000_000_000n)],
  ] as const)('%s stops at the end', ([, pace]) => {
    const end: ExactDate = pace.days < 0 ? release.start : release.present;
    for (const pictures of [1, 60, 1_000_000_000]) {
      expect(comesTo({ from: dateWithin(), aSecond: 60, pictures }, pace)).toEqual({
        date: end,
        isOver: true,
      });
    }
  });

  test('a run away from an end begins there, and one toward it is over before it begins', () => {
    const day = { days: 1, nanoseconds: 0 };
    const back = { days: -1, nanoseconds: 0 };
    const still = { aSecond: 60, pictures: 0 };
    const { start, present } = release;
    for (const [from, pace, isOver] of [
      [present, day, true],
      [present, back, false],
      [start, back, true],
      [start, day, false],
    ] as const) {
      expect(comesTo({ from, ...still }, pace)).toEqual({ date: from, isOver });
    }
    expect(comesTo({ from: present, ...still }, STILL)).toEqual({ date: present, isOver: false });
  });
});
