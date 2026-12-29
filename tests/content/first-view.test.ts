import { expect, test } from 'vitest';
import { agesOf } from '../../apps/omnia/ages.ts';
import type { Pair } from '../../contract/places.ts';
import { compareDates, inSeconds } from '../../contract/time/dates.ts';
import { type Flow, paceAt } from '../../contract/time/flow.ts';
import { paceIn } from '../oracles/flow.ts';
import { groundAxes, starAxes } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import type { Axes } from '../oracles/vectors.ts';
import { axesOf, between, cosmos, dateOf, inCosmos, placeUnder, type Way } from './sky.ts';

/* The first picture that anybody sees of our own block, and what they come to when they only zoom. */

const { chosen, angles, date } = cosmos.release.firstView;
const NEW_YORK: Pair = [-74.006, 40.713];

/** Which way a pair of angles lies along some axes. */
function wayOf([longitude, latitude]: Pair, axes: Axes): Way {
  const [east, north] = [longitude, latitude].map((angle) => (angle * Math.PI) / 180) as [number, number];
  const along = [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)];
  const [x, y, z] = [0, 1, 2].map((part) => {
    return axes.reduce(
      (sum, axis, at) => sum + toNumber(axis[part] as Axes[0][0]) * (along[at] as number),
      0,
    );
  });
  return [x, y, z] as Way;
}

const overGround = wayOf(angles.ground as Pair, groundAxes(cosmos, chosen, date));
const amongStars = wayOf(angles.stars, starAxes(cosmos, chosen));

test('whoever zooms in from the first view comes to New York', () => {
  expect(chosen).toBe(inCosmos('earth'));
  const [longitude, latitude] = angles.ground as Pair;
  // By 2 km at the most, so the southern tip of Manhattan is in the picture down to a width of 4 km.
  expect(Math.abs(latitude - NEW_YORK[1]) * 111).toBeLessThan(2);
  expect(Math.abs(longitude - NEW_YORK[0]) * 84).toBeLessThan(2);
});

test('zooming out from the first view turns nothing, because both pairs look from the same side', () => {
  expect(between(overGround, amongStars)).toBeLessThan(0.01);
});

test('the first view has the Sun well over New York, and sees the planets from half above', () => {
  const [longitude, latitude] = placeUnder('earth', 'sun', date);
  const sunOver = wayOf([longitude, latitude], groundAxes(cosmos, chosen, date));
  expect(90 - between(overGround, sunOver)).toBeGreaterThan(30);
  const [, , north] = axesOf(inCosmos('solar-system'));
  expect(90 - between(amongStars, north)).toBeGreaterThan(40);
});

test('whoever lets time run from the first view sees each thing at its own pace of today', () => {
  const flowing = cosmos.things.flatMap(({ id, flow }) => (flow ? [{ id, flow }] : []));
  // While a pace still slows down from that of ages past, an Earth goes round far too fast to be seen turning.
  for (const { id, flow } of flowing) {
    const [now, last] = [paceAt(flow, date), flow.at(-1)?.pace ?? paceAt(flow, date)].map(inSeconds);
    expect((now as number) / (last as number), id).toBeCloseTo(1, 4);
  }
  expect(flowing.length).toBeGreaterThan(20);
});

test('on the line of time of each thing this year leaves the ages before it their room', () => {
  const { start, present } = cosmos.release;
  const newYear = dateOf('2026-01-01 00:00');
  const old = cosmos.things.filter(({ flow, life }) => flow && compareDates(life.start.date, newYear) < 0);
  for (const { id, flow, life } of old) {
    const from = compareDates(life.start.date, start) > 0 ? life.start.date : start;
    const ages = agesOf({ of: id, within: [], from, to: present, flow: flow as Flow });
    expect(ages.shareOf(newYear), id).toBeGreaterThan(0.9);
  }
  expect(old.length).toBeGreaterThan(20);
});

test('on the way down to New York time slows down, until a car can be seen crossing the street', () => {
  const { firstView } = cosmos.release;
  const secondsAt = (width: number) => inSeconds(paceIn(cosmos, { ...firstView, width, pace: 'flow' }));
  // From space and over the whole city a day passes in 12 seconds.
  expect([firstView.width, 1e6, 1e4, 2000].map(secondsAt)).toEqual([7200, 7200, 7200, 7200]);
  // A car goes some 8 metres in a second. In each picture from there down to a house it is there for as long.
  for (const width of [1000, 500, 200, 80]) expect(width / 8 / secondsAt(width)).toBeCloseTo(8.33, 1);
  expect([60, 10, 0.1, 1e-9].map(secondsAt)).toEqual([1, 1, 1, 1]);
});
