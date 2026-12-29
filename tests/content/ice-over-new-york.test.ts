import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { heightOf } from '../oracles/heights.ts';
import { inOne } from '../oracles/time.ts';
import { coverAt, groundOf, lasts, placeOn, thingOf } from './covers.ts';
import { dateOf } from './sky.ts';

/*
 * The ice over the place where New York stands now, held against what is known of it: how far it came, how it went back, and
 * the lake that it left behind.
 */

/** The grounds that lie there one after the other, from the ice at its farthest to the last day before the town. */
const GROUNDS = [
  'the-ice-at-its-farthest',
  'the-ice-going-back-1',
  'the-ice-going-back-2',
  'the-ice-going-back-3',
  'the-ice-going-back-4',
  'the-lake-behind-the-ridge',
  'before-the-town',
].map((name) => `block:new-york/${name}`);

const CENTRAL_PARK: Pair = [-73.9654, 40.7829];
const WASHINGTON_HEIGHTS: Pair = [-73.94, 40.845];
const UPPER_BAY: Pair = [-74.05, 40.683];
const MEADOWS: Pair = [-74.07, 40.8];

/** What lies on top at a place on the first of July of a year, and how high that is, in metres. */
function there(at: Pair, year: number) {
  const date = dateOf(`${year}-07-01`);
  const id = GROUNDS.find((id) => lasts(thingOf(id).life, date));
  if (!id) throw new Error(`No ground lies there in the year ${year}.`);
  const [ground, place] = [groundOf(id), placeOn(id, at)];
  return { cover: coverAt(ground, place, date) ?? 'nothing', high: heightOf(ground, 0, place) };
}

const isIce = ({ cover }: ReturnType<typeof there>) => /\bice$/.test(cover);

test('one ground follows on the other, from the ice at its farthest until the town is founded', () => {
  const lives = GROUNDS.map((id) => thingOf(id).life);
  for (const [at, { end }] of lives.slice(0, -1).entries())
    expect(end?.date).toEqual(lives[at + 1]?.start.date);
  expect(inOne(lives[0]?.start.date ?? dateOf('2000-01-01'))).toBeLessThan(inOne(dateOf('-24000-01-01')));
  expect(lives.at(-1)?.end?.date).toEqual(dateOf('1624-07-02 12:00'));
});

/* The ridge of stones that the ice left still runs over Staten Island, through Brooklyn and through Queens. */
describe('at its farthest the ice ends at the ridge that it left', () => {
  test.each<readonly [string, Pair]>([
    ['Central Park', CENTRAL_PARK],
    ['the Bronx', [-73.88, 40.85]],
    ['the Battery', [-74.017, 40.703]],
    ['the Upper Bay', UPPER_BAY],
    ['Flushing', [-73.84, 40.75]],
    ['Newark Bay', [-74.128, 40.67]],
  ])('%s lies under it', (_, at) => {
    expect(isIce(there(at, -23000))).toBe(true);
  });
  test.each<readonly [string, Pair]>([
    ['Prospect Park', [-73.969, 40.66]],
    ['Forest Park', [-73.845, 40.7]],
    ['Coney Island', [-73.98, 40.577]],
    ['New Dorp', [-74.105, 40.565]],
    ['Jamaica Bay', [-73.83, 40.612]],
  ])('%s is free of it', (_, at) => {
    expect(isIce(there(at, -23000))).toBe(false);
  });
});

test('it is steep at its edge, and some 500 m high over Manhattan', () => {
  // From its edge at the Narrows it rises to the north, along the Hudson.
  const [edge, further] = [there([-74.05, 40.63], -23000), there([-74.03, 40.75], -23000)];
  expect(edge.high).toBeGreaterThan(60);
  expect(there([-74.046, 40.606], -23000).high).toBeLessThan(5);
  expect(further.high - edge.high).toBeGreaterThan(200);
  expect(there(CENTRAL_PARK, -23000).high).toBeGreaterThan(400);
  expect(there(CENTRAL_PARK, -23000).high).toBeLessThan(700);
});

test('it goes back to the north, and lies lower each time', () => {
  const YEARS = [-23000, -22000, -21920, -21830, -21745];
  const freeFrom = (at: Pair) => YEARS.find((year) => !isIce(there(at, year))) ?? 0;
  expect(freeFrom(UPPER_BAY)).toBe(-21920);
  expect(freeFrom(CENTRAL_PARK)).toBe(-21830);
  expect(freeFrom(WASHINGTON_HEIGHTS)).toBe(-21745);
  const highs = YEARS.slice(0, 4).map((year) => there(WASHINGTON_HEIGHTS, year).high);
  expect(highs.toSorted((one, other) => other - one)).toEqual(highs);
});

test('a lake stands behind the ridge, and the lowlands come out of it long before the valley of the Hudson does', () => {
  const HUDSON: Pair = [-73.96, 40.83];
  for (const at of [UPPER_BAY, MEADOWS, HUDSON]) expect(there(at, -20000).cover).toBe('lake');
  for (const at of [UPPER_BAY, MEADOWS]) expect(there(at, -15000).cover).not.toBe('lake');
  expect(there(HUDSON, -15000).cover).toBe('lake');
});
