import { expect, test } from 'vitest';
import type { Body } from '../../contract/parts.ts';
import { addSpan, compareDates, type ExactDate, spanOf } from '../../contract/time/dates.ts';
import { ballAt } from '../oracles/ground.ts';
import { cosmos, dateOf, inCosmos, seen } from './sky.ts';

/*
 * The birth of the Solar System, held against itself: worlds that run into one another are in one place when they do, each
 * blow makes the world larger that takes it, and a star gives as much light as its size and its colour say.
 */

const IMPACT = dateOf('-4519000000-06-01 11:22');
const DAY = 86_400;

test('the great impact brings two worlds together, from far off, until the Earth has taken in the other', () => {
  const apart = (date: ExactDate) => seen('earth', 'theia', date).distance;
  const radius = (name: string, date: ExactDate) => ballAt(cosmos, inCosmos(name), date)?.radius ?? 0;
  const [touching, last] = [IMPACT, later(IMPACT, 38 * 60 - 1)];
  expect(apart(touching) / (radius('earth', touching) + radius('theia', touching))).toBeCloseTo(1, 1);
  // It is never seen to stop. In its last second it lies in the Earth as a whole.
  expect(apart(last) + radius('theia', last)).toBeLessThan(radius('earth', last));

  expect(apart(later(IMPACT, -DAY)) / 1000).toBeGreaterThan(300_000);
  // In the twenty years before, they pass each other by at every crossing of their ways.
  for (let days = -20 * 365; days < -30; days += 1) {
    expect(apart(later(IMPACT, days * DAY)) / 1000, `${-days} days before`).toBeGreaterThan(1_000_000);
  }
});

test('a small world is gone on the day on which it makes another one larger', () => {
  const small = cosmos.things.filter(({ becomes, parent }) => {
    return becomes !== undefined && parent === inCosmos('solar-system');
  });
  expect(small.length).toBeGreaterThan(10);
  for (const { id, life, becomes } of small) {
    if (!life.end || !becomes) throw new Error(`"${id}" becomes something, and never ends.`);
    const { end } = life;
    const grown = bodyOf(becomes).phases.some(({ date, radius }, at, all) => {
      const before = all[at - 1];
      const isThen = date !== undefined && Math.abs(date.date.day - end.date.day) <= 1;
      return isThen && before !== undefined && before.radius < radius;
    });
    expect(grown, id).toBe(true);
    // Nothing else is chosen as long as it is there, so what it becomes has to be there as well.
    const other = cosmos.things.find((thing) => thing.id === becomes);
    expect(compareDates(other?.life.start.date ?? end.date, end.date), id).toBeLessThan(0);
  }
});

test('the Sun gives as much light as its size and its colour say, from its first days on', () => {
  const glow = (radius: number, kelvin: number) => 4 * Math.PI * radius ** 2 * 5.670374e-8 * kelvin ** 4;
  const phases = bodyOf(inCosmos('sun')).phases.filter(({ date }) => {
    return !date || compareDates(date.date, dateOf('-4567300001')) > 0;
  });
  for (const { radius, light } of phases.slice(1)) {
    expect((light?.watts ?? 0) / glow(radius, light?.kelvin ?? 0)).toBeCloseTo(1, 1);
  }
  const now = phases.at(-1)?.light?.watts ?? 0;
  const young = ballAt(cosmos, inCosmos('sun'), dateOf('-4400000000'))?.light?.watts ?? 0;
  expect(young / now).toBeGreaterThan(0.67);
  expect(young / now).toBeLessThan(0.72);
});

function bodyOf(id: string): Body {
  const body = cosmos.parts.find((part) => part.kind === 'body' && part.of === id);
  if (body?.kind !== 'body') throw new Error(`"${id}" has no body.`);
  return body;
}

function later(date: ExactDate, seconds: number): ExactDate {
  return addSpan(date, spanOf(BigInt(seconds) * 1_000_000_000n));
}
