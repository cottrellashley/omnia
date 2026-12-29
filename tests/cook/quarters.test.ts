import { describe, expect, test } from 'vitest';
import type { ShareByDate } from '../../contract/amounts.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import { leftOut, QUARTERS, quartersThere, quarterThere } from '../../cook/ground/quarters.ts';
import { randomWholes } from '../random.ts';

/* A crowd that is there by shares comes in quarters. An oracle works out the share of each date with plain numbers. */

const random = randomWholes(101n);
const NEVER_SURE = { days: 1, nanoseconds: 0 };
/** An hour on some day after the first one of these tests. */
const on = (hours: number): ExactDate => ({
  day: Math.floor(hours / 24),
  nanoseconds: (hours - 24 * Math.floor(hours / 24)) * 3_600_000_000_000,
});
const dated = (hours: number) => ({ date: on(hours), doubt: NEVER_SURE });
const hoursOf = ({ day, nanoseconds }: ExactDate) => 24 * day + nanoseconds / 3_600_000_000_000;

interface Told {
  readonly there: readonly ShareByDate[];
  readonly life: Life;
  /** The hour of the last share. */
  readonly over: number;
}

/** Up to six shares, over a few days or over thousands of years, and a life that begins and ends somewhere among them. */
function someShares(): Told {
  const step = random(0, 2) ? 40 : 2_000_000;
  let at = random(0, step);
  const there = Array.from({ length: random(2, 7) }, (_, place): ShareByDate => {
    at += random(1, step);
    const share = [0, 1, random(0, 1001) / 1000][random(0, 3)] as number;
    return { ...((place > 0 || random(0, 3) > 0) && { date: dated(at) }), share };
  });
  const start = random(0, at);
  const end = random(0, 2) ? { end: dated(random(start + 1, at + step + 2)) } : {};
  return { there, life: { start: dated(start), ...end }, over: at };
}

/** The share at a date. */
function shareAt(there: readonly ShareByDate[], hours: number): number {
  const keys = there.map(({ date, share }) => ({ at: date && hoursOf(date.date), share }));
  const next = keys.findIndex(({ at }) => at !== undefined && at > hours);
  const [before, after] = [keys[next < 0 ? keys.length - 1 : next - 1], keys[next]];
  if (!before) return (after as (typeof keys)[0]).share;
  if (!after || before.at === undefined) return before.share;
  return (
    before.share + ((after.share - before.share) * (hours - before.at)) / ((after.at as number) - before.at)
  );
}

const isIn = ({ start, end }: Life, hours: number) => {
  return hoursOf(start.date) <= hours && (!end || hours < hoursOf(end.date));
};

describe('a crowd that is there by shares', () => {
  test('has as many quarters on each date as the share has gone past', () => {
    let [several, none] = [0, 0];
    for (let round = 0; round < 3000; round += 1) {
      const { there, life, over } = someShares();
      const chance = random(0, 256) / 256;
      const all = quartersThere(there, life, chance);
      if (all.length > 2) several += 1;
      for (let asked = 0; asked < 20; asked += 1) {
        const hours = random(0, 2 * over + 2);
        const [now] = all.filter(({ life }) => isIn(life, hours));
        expect(all.filter(({ life }) => isIn(life, hours)).length).toBeLessThanOrEqual(1);
        if (!isIn(life, hours)) {
          expect(now).toBeUndefined();
          continue;
        }
        // What changes on a long way changes at midnight, so up to a day too early. The share is asked for a day later too.
        const many = [hours, hours + 24].map((at) => {
          const share = shareAt(there, at);
          return [0, 1, 2, 3].filter((before) => share - (before + chance) / QUARTERS > 1e-9).length;
        });
        const told = now?.many ?? 0;
        expect(told).toBeGreaterThanOrEqual(Math.min(...many));
        expect(told).toBeLessThanOrEqual(Math.max(...many));
        if (told === 0) none += 1;
      }
    }
    expect(several).toBeGreaterThan(500);
    expect(none).toBeGreaterThan(500);
  });

  test('keeps to its life, in order, and with no two stretches that say the same', () => {
    for (let round = 0; round < 2000; round += 1) {
      const { there, life } = someShares();
      const all = quartersThere(there, life, random(0, 256) / 256);
      for (const [at, { many, life: own }] of all.entries()) {
        expect(many).toBeGreaterThanOrEqual(1);
        expect(many).toBeLessThanOrEqual(QUARTERS);
        expect(compareDates(own.start.date, life.start.date)).toBeGreaterThanOrEqual(0);
        if (life.end) expect(compareDates(own.end?.date as ExactDate, life.end.date)).toBeLessThanOrEqual(0);
        if (own.end) expect(compareDates(own.start.date, own.end.date)).toBeLessThan(0);
        const next = all[at + 1];
        if (!next) continue;
        expect(compareDates(own.end?.date as ExactDate, next.life.start.date)).toBeLessThanOrEqual(0);
      }
      // Each quarter by itself is there on the same dates.
      for (const before of [0, 1, 2, 3]) {
        const lives = quarterThere(all, before);
        for (const { many, life: own } of all) {
          const at = hoursOf(own.start.date);
          expect(lives.some((life) => isIn(life, at))).toBe(many > before);
        }
        for (const [at, { end }] of lives.entries()) {
          const next = lives[at + 1];
          if (next) expect(compareDates(end?.date as ExactDate, next.start.date)).toBeLessThan(0);
        }
      }
    }
  });

  test('is all there where nobody says a share', () => {
    const life = { start: dated(5), end: dated(90) };
    expect(quartersThere(undefined, life, 0.3)).toEqual([{ many: QUARTERS, life }]);
    expect(quarterThere(quartersThere(undefined, life, 0.3), 3)).toEqual([life]);
  });

  test('has the share that the recipe gives over many lines, on every date', () => {
    const there = [
      { date: dated(0), share: 0 },
      { date: dated(480_000), share: 0.3 },
      { date: dated(600_000), share: 1 },
    ];
    const life = { start: dated(0) };
    const lines = Array.from({ length: 4096 }, (_, line) => quartersThere(there, life, (line % 256) / 256));
    for (const hours of [90_000, 300_000, 480_000, 510_000, 599_000, 700_000]) {
      const sum = lines.reduce((sum, all) => sum + (all.find(({ life }) => isIn(life, hours))?.many ?? 0), 0);
      expect(sum / lines.length / QUARTERS).toBeCloseTo(shareAt(there, hours), 2);
    }
  });

  test('never moves who was there when others come', () => {
    const out = [1, 2, 3, 4].map(leftOut);
    expect(out).toEqual([0b1110, 0b1010, 0b1000, 0]);
    // Two of four lie evenly between the two that are not there.
    expect((leftOut(2) * 2) % 15).toBe(0b0101);
  });
});
