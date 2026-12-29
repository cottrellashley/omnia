import { expect, test } from 'vitest';
import type { Happening } from '../../contract/happenings.ts';
import type { Body, MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { Swarm } from '../../contract/swarms.ts';
import { addSpan, compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { angleBetween, toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { EARTH, underIce } from './covered.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * The great moments that are named on the line of time. They tell in words what the maps show, so the two must agree.
 */

function called(name: string): Happening {
  const found = cosmos.happenings.find(({ id }) => id === inCosmos(name));
  if (!found) throw new Error(`Nothing called "${name}" ever happened.`);
  return found;
}

function spanOf(name: string): readonly [start: ExactDate, end: ExactDate] {
  const { start, end } = called(name).life;
  if (!end) throw new Error(`"${name}" never ends.`);
  return [start.date, end.date];
}

const YEARS = 365.2425;

function later(date: ExactDate, years: number): ExactDate {
  return addSpan(date, { days: Math.round(years * YEARS), nanoseconds: 0 });
}

test('each great moment has a name that is short enough for the line of time, and tells where it is known from', () => {
  expect(cosmos.happenings.length).toBeGreaterThan(40);
  for (const { names, evidence } of cosmos.happenings) {
    for (const { name } of names) expect(name.length, name).toBeLessThanOrEqual(28);
    for (const { source } of evidence) expect(cosmos.sources.map(({ id }) => id)).toContain(source);
  }
});

test('no two that happened to one thing matter alike, so the line of time always names the same ones', () => {
  const ranks = new Map<string, string[]>();
  for (const { where, rank, id } of cosmos.happenings) {
    const place = `${where === 'everywhere' ? where : where.thing} ${rank}`;
    ranks.set(place, [...(ranks.get(place) ?? []), id]);
  }
  expect([...ranks.values()].filter((ids) => ids.length > 1)).toEqual([]);
});

test('nothing happens to a thing before there is one', () => {
  for (const { id, where, life } of cosmos.happenings) {
    if (where === 'everywhere') continue;
    const born = cosmos.things.find((thing) => thing.id === where.thing)?.life.start.date as ExactDate;
    expect(compareDates(born, life.start.date), id).toBeLessThanOrEqual(0);
  }
});

test('the Earth is told to be frozen just while ice lies on the equator', () => {
  for (const name of ['first-freeze', 'frozen-earth', 'second-frozen-earth']) {
    const [start, end] = spanOf(name);
    for (const longitude of [-120, 0, 120]) {
      const place: Pair = [longitude, 0];
      expect(underIce(place, later(start, 2e6)), name).toBe(true);
      expect(underIce(place, later(end, -2e6)), name).toBe(true);
      expect(underIce(place, later(start, -4e6)), name).toBe(false);
      expect(underIce(place, later(end, 2e6)), name).toBe(false);
    }
  }
});

test('Antarctica is told to freeze when its ice comes', () => {
  const [when] = spanOf('ice-on-antarctica');
  const inland: Pair = [60, -82];
  expect(underIce(inland, later(when, -2e6))).toBe(false);
  expect(underIce(inland, later(when, 2e6))).toBe(true);
});

test('while Pangaea lasts New York lies beside Africa, and once the Atlantic has opened it does not', () => {
  const apart = (date: ExactDate) => {
    const lay = (place: Pair, plate: string) => {
      return toDirection(inDegrees(carried(cosmos, EARTH, side(place), plate, date)));
    };
    return angleBetween(lay([-74, 40.7], 'north america'), lay([-13, 28], 'west africa')) * 6371;
  };
  const [start, end] = spanOf('pangaea');
  for (const years of [0, 40e6, 80e6, 120e6]) expect(apart(later(start, years))).toBeLessThan(900);
  expect(apart(end)).toBeLessThan(900);
  expect(apart(later(start, -40e6))).toBeGreaterThan(2000);
  const [opens, open] = spanOf('atlantic-opens');
  expect(opens).toEqual(end);
  expect(apart(open)).toBeGreaterThan(2500);
});

test('the land turns green once there are plants on it, and is green once there are forests', () => {
  const green = cosmos.parts.find(
    (part): part is MapOnGlobe => part.kind === 'map on a globe' && part.name === 'land that turns green',
  );
  const near = (name: string, date: ExactDate | undefined) => {
    const apart = Math.abs((date?.day ?? 0) - called(name).life.start.date.day) / YEARS;
    expect(apart, name).toBeLessThan(2e6);
  };
  near('plants-on-land', green?.life?.start.date);
  near('first-forests', green?.life?.end?.date);
  // The last ice stands at its widest on the coast of New York.
  expect(underIce([-74, 41.6], dateOf('-22000'))).toBe(true);
  expect(compareDates(dateOf('-22000'), spanOf('last-great-ice')[0])).toBeGreaterThan(0);
});

test('the arms of our galaxy and the crust of the Moon are told to form just while the pictures show them form', () => {
  const young = cosmos.parts.find((part): part is Swarm => {
    return part.kind === 'swarm' && part.of === inCosmos('milky-way') && part.name === 'young stars';
  });
  expect(young?.there?.slice(0, 2).map(({ share }) => share)).toEqual([0, 1]);
  expect(young?.there?.slice(0, 2).map(({ date }) => date?.date)).toEqual(spanOf('arms-form'));

  const moon = cosmos.parts.find(
    (part): part is Body => part.kind === 'body' && part.of === inCosmos('moon'),
  );
  const crust = moon?.phases.find(({ look }) => look === 'bare rock');
  expect(crust?.date?.date).toEqual(spanOf('moons-crust')[0]);
});
