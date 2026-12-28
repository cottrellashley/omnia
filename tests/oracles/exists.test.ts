import { describe, expect, test } from 'vitest';
import type { Checked } from '../../contract/checked.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { whatExists } from './exists.ts';

const TICK = { days: 0, nanoseconds: 1 };
const BACK = { days: -1, nanoseconds: 86_399_999_999_999 };

/** What was there on a date, worked out by hand from the recipes. The dates are those that the recipes give. */
const BY_HAND: Readonly<Record<TinyWorld, readonly [date: string, things: string, happenings: string][]>> = {
  one: [
    ['-13800000000-07-01 23:59:59.999999999', '', ''],
    ['-13800000000-07-02 00:00', 'all', 'bang'],
    ['-13800000000-07-02 00:00:00.000000001', 'all', ''],
    ['-13000000000-01-01 00:00', 'all galaxy', ''],
    ['-4550000000-01-01 00:00', 'all galaxy system sun giant', ''],
    ['-4510000000-03-09 05:59:59.999999999', 'all galaxy system sun giant home striker', ''],
    ['-4510000000-03-09 06:00', 'all galaxy system sun giant home striker', 'collision'],
    ['-4510000000-03-10 05:59:59.999999999', 'all galaxy system sun giant home striker', 'collision'],
    ['-4510000000-03-10 06:00', 'all galaxy system sun giant home moon', 'collision'],
    ['-4510000000-03-10 18:00', 'all galaxy system sun giant home moon', ''],
    ['2027-01-01 00:00', 'all galaxy system sun giant home moon town', ''],
  ],
  two: [
    ['-10000000000-01-01 00:00', '', ''],
    ['-61000000-07-01 23:59:59.999999999', 'παν 銀河 δίδυμοι 兄 弟 सूखा 왼쪽 오른쪽 месяц', ''],
    ['-61000000-07-02 00:00', 'παν 銀河 δίδυμοι 兄 弟 सूखा 왼쪽 오른쪽 половина-1 половина-2', 'раскол'],
    [
      '-61000000-07-02 00:00:00.000000001',
      'παν 銀河 δίδυμοι 兄 弟 सूखा 왼쪽 오른쪽 половина-1 половина-2',
      '',
    ],
    [
      '0732-10-10 17:00:00.000000001',
      'παν 銀河 δίδυμοι 兄 弟 सूखा 왼쪽 오른쪽 половина-1 половина-2 เมือง',
      '閃光',
    ],
    [
      '0988-08-01 11:59:59.999999999',
      'παν 銀河 δίδυμοι 兄 弟 सूखा 왼쪽 오른쪽 половина-1 половина-2 เมือง',
      '만남',
    ],
    ['0988-08-01 12:00', 'παν 銀河 δίδυμοι 兄 弟 सूखा 하나 половина-1 половина-2 เมือง', '만남'],
    ['1066-10-14 09:00', 'παν 銀河 δίδυμοι 兄 弟 सूखा 하나 половина-1 половина-2', ''],
  ],
};

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);

  test.for(BY_HAND[name])('holds on %s what the recipes say', ([words, things, happenings]) => {
    const there = whatExists(world, dateIn(name, words));
    const ids = (names: string) =>
      new Set(names.split(' ').flatMap((id) => (id ? `block:${name}/${id}` : [])));
    expect(new Set(there.things)).toEqual(ids(things));
    expect(new Set(there.happenings)).toEqual(ids(happenings));
  });

  test('has each of its things from the tick of its start until the tick of its end', () => {
    for (const { id, life } of [...world.things, ...world.happenings]) {
      const isIn = (date: ExactDate) => {
        const { things, happenings } = whatExists(world, date);
        const found = [...things, ...happenings].includes(id);
        expect(isThere(date, life)).toBe(found);
        return found;
      };
      const around = (date: ExactDate) => [addSpan(date, BACK), date, addSpan(date, TICK)].map(isIn);
      const lastsOneTick = life.end && isSame(addSpan(life.start.date, TICK), life.end.date);
      expect(around(life.start.date)).toEqual([false, true, !lastsOneTick]);
      if (life.end) expect(around(life.end.date)).toEqual([true, false, false]);
    }
  });

  test('is one tree at every start and every end', () => {
    const parents = new Map(world.things.map(({ id, parent }) => [id, parent]));
    for (const { life } of world.things) {
      for (const edge of [life.start.date, addSpan((life.end ?? life.start).date, BACK)]) {
        const { things } = whatExists(world, edge);
        const roots = things.filter((id) => !things.includes(parents.get(id) ?? ''));
        expect(roots.length).toBeLessThanOrEqual(1);
      }
    }
  });
});

function dateIn(name: TinyWorld, words: string): ExactDate {
  const { calendar } = tinyWorld(name).release;
  return sound(sound(calendarOf(calendar)).read(words)).from;
}

function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (fault !== undefined) throw new Error(fault);
  return value as Value;
}

function isSame(a: ExactDate, b: ExactDate): boolean {
  return a.day === b.day && a.nanoseconds === b.nanoseconds;
}
