import { expect, test } from 'vitest';
import type { Feature, Geography } from '../../contract/geography.ts';
import type { Pair } from '../../contract/places.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { rightBefore } from '../../contract/time/dates.ts';
import { geographyLimits, readGeography, sampleGeography } from '../../engine/act/dated.ts';

const first = '2000-02-29';
const second = '2000-03-01';
const last = '2000-03-03';
const expiry = '2000-03-04';
const calendar = calendarOf({ name: 'gregorian', dayZero: first }).value as Calendar;
const point = {
  kind: 'point',
  id: 'a',
  title: 'One stop',
  from: first,
  at: [170, 0],
  text: 'An observation',
  source: 'Notes <1>',
  group: 'One',
} as const;
const line = {
  kind: 'line',
  id: 'b',
  title: 'One line',
  text: 'Two ends',
  from: first,
  points: [
    [170, 0],
    [-170, 0],
  ],
} as const;
const area = {
  ...line,
  kind: 'area',
  id: 'c',
  title: 'One area',
  points: [
    [170, 0],
    [-170, 0],
    [-170, 10],
    [170, 10],
  ],
} as const;
const track = {
  kind: 'track',
  id: 'd',
  title: 'One path',
  text: 'An estimate',
  until: expiry,
  stops: [
    { date: first, at: [170, 0] },
    { date: second, at: [-170, 0] },
    { date: last, at: [-170, 40] },
  ],
} as const;
const module: Geography = {
  version: 1,
  id: 'test-1',
  title: 'A module',
  description: 'Independent facts',
  features: [point, line, area, track],
};

function checked(features: readonly Feature[], inCalendar = calendar) {
  const { value, fault } = readGeography({ ...module, features }, inCalendar);
  if (!value) throw new Error(fault);
  return value;
}

test('the portable data keeps its own order, words and dates, independent of the compiled days', () => {
  const data = JSON.parse(JSON.stringify(module));
  const { value } = readGeography(data, calendar);
  data.features[0].at[0] = 42;
  data.features[3].stops.pop();
  expect(value?.module).toEqual(module);
  expect(value?.entries.map(({ from, until, days }) => [from, until, days])).toEqual([
    [0, Infinity, [0]],
    [0, Infinity, [0]],
    [0, Infinity, [0]],
    [0, 4, [0, 1, 3]],
  ]);
  expect(readGeography(value?.module, calendar).value).toEqual(value);
  const shifted = calendarOf({ name: 'gregorian', dayZero: last }).value as Calendar;
  expect(checked([track], shifted).entries[0]?.days).toEqual([-3, -2, 0]);
});

test('two regions can replace one another at midnight while other facts coexist', () => {
  const before = { ...area, until: second };
  const after = { ...area, id: 'e', from: second, points: area.points.slice(1) };
  const compiled = checked([after, point, before, line]);
  const at = (day: number) => sampleGeography(compiled, { day, nanoseconds: 0 });
  expect(at(-1)).toEqual([]);
  expect(at(0)).toEqual([
    { feature: point, at: point.at },
    { feature: before, at: before.points[0], points: before.points },
    { feature: line, at: line.points[0], points: line.points },
  ]);
  expect(sampleGeography(compiled, rightBefore({ day: 1, nanoseconds: 0 }))).toEqual(at(0));
  expect(at(1).map(({ feature }) => feature)).toEqual([after, point, line]);
  expect(at(5000)).toEqual(at(1));
  expect(at(0).map(({ feature }) => feature)).toEqual([point, before, line]);
});

test('independent observations leave a gap even when they share a group', () => {
  const compiled = checked([
    { ...point, until: second },
    { ...point, id: 'another', from: last, at: [-170, 0] },
  ]);
  expect(sampleGeography(compiled, { day: 2, nanoseconds: 0 })).toEqual([]);
  for (const day of [3, 0, 5000]) {
    const samples = sampleGeography(compiled, { day, nanoseconds: 0 });
    expect(samples).toHaveLength(1);
    expect(samples[0]?.points).toBeUndefined();
  }
});

test('a track crosses the date line by the shorter arc, grows, waits and rewinds', () => {
  const compiled = checked([track]);
  const at = (day: number, hour = 0) =>
    sampleGeography(compiled, { day, nanoseconds: hour * 3_600_000_000_000 });
  const direct = at(0, 12);
  expect(Math.abs(direct[0]?.at[0] ?? 0)).toBeCloseTo(180, 10);
  expect(direct[0]?.at[1]).toBeCloseTo(0, 10);
  const points = track.stops.map((stop) => stop.at);
  expect(at(-1, 23)).toEqual([]);
  expect(at(0)[0]?.points).toEqual(points.slice(0, 1));
  expect(at(0, 6)[0]?.at[0]).toBeCloseTo(175, 10);
  expect(at(0, 18)[0]?.at[0]).toBeCloseTo(-175, 10);
  expect(at(1)[0]?.points).toEqual(points.slice(0, 2));
  const partial = at(1, 12)[0];
  expect(partial?.at[1]).toBeCloseTo(10, 10);
  expect(partial?.points).toEqual([...points.slice(0, 2), partial?.at]);
  expect(at(3, 23)).toEqual([{ feature: track, at: points[2], points }]);
  expect(at(4)).toEqual([]);
  expect(at(0, 12)).toEqual(direct);
  expect(at(0, 12)[0]?.points).toHaveLength(2);
});

test('a great circle bends towards the pole, even with day zero far from the stops', () => {
  const distant = calendarOf({ name: 'gregorian', dayZero: '-9000000000000-01-01' }).value as Calendar;
  const stops = [
    { date: first, at: [-45, 60] },
    { date: second, at: [45, 60] },
  ] as const;
  const compiled = checked([{ ...track, stops }], distant);
  const noon = distant.read(`${first} 12:00`).value?.from;
  if (!noon) throw new Error('No noon');
  const middle = sampleGeography(compiled, noon)[0]?.at;
  expect(middle?.[0]).toBeCloseTo(0, 10);
  // The midpoint points along the sum of the two unit vectors.
  expect(middle?.[1]).toBeCloseTo((Math.atan(Math.sqrt(6)) * 180) / Math.PI, 10);
});

test('two dates at the same place can express a pause, with no expiry required', () => {
  const stops = [
    { date: first, at: point.at },
    { date: second, at: point.at },
  ];
  const journey = { kind: 'track', id: 'trip', title: 'A pause', text: 'Staying here', stops } as const;
  const compiled = checked([journey]);
  for (const day of [0, 1, 24])
    expect(sampleGeography(compiled, { day, nanoseconds: 100 })[0]?.at).toEqual(point.at);
});

function refused(input: unknown, path: string) {
  const result = readGeography(input, calendar);
  expect(result.value).toBeUndefined();
  expect(result.fault).toContain(path);
}

test('a malformed module gives one actionable path and no partial result', () => {
  for (const bad of [null, [], false]) refused(bad, 'module');
  for (const [field, value] of Object.entries({
    version: 2,
    title: ' ',
    id: 'Not an id',
    description: 'x'.repeat(geographyLimits.description + 1),
    unknown: true,
    features: [],
  }))
    refused({ ...module, [field]: value }, `module.${field}`);
  refused({ ...module, features: [point, point] }, 'features[1].id');
  refused({ ...module, features: Array(geographyLimits.features + 1).fill(point) }, 'features');
  const tooMany = Array.from({ length: geographyLimits.coordinates }, (_, i) => [i % 2, 0]);
  refused({ ...module, features: [{ ...line, points: tooMany }, point] }, 'features[1]');
  for (const [field, value] of Object.entries({
    id: 'x--y',
    kind: 'route',
    text: '',
    title: 17,
    group: null,
    source: [],
    from: '2000-2-29',
    until: first,
    points: [],
  }))
    refused({ ...module, features: [line, { ...point, [field]: value }] }, `features[1].${field}`);
  for (const from of ['1900-02-29', '2000-02-31', '2000-02', `${first} 10:00`, ` ${first}`])
    refused({ ...module, features: [{ ...point, from }] }, 'features[0].from');
  for (const at of [[0], [1, 2, 3], [181, 0], [0, -91], [0, Infinity], [NaN, 0], ['10', 0], null])
    refused({ ...module, features: [{ ...point, at }] }, 'features[0].at');
});

test('tracks need ordered, dated positions and one unambiguous route', () => {
  const start = track.stops[0];
  const end = track.stops[1];
  const reject = (changes: object, path: string) =>
    refused({ ...module, features: [{ ...track, ...changes }] }, `features[0].${path}`);
  reject({ from: first }, 'from');
  reject({ until: last }, 'until');
  reject({ stops: [start] }, 'stops');
  for (const date of [first, '1999-12-31', '2000-13-01'])
    reject({ stops: [start, { ...end, date }] }, 'stops[1].date');
  reject({ stops: [start, { ...end, note: 'extra' }] }, 'stops[1].note');
  reject({ stops: [start, { ...end, at: [-10, 0] }] }, 'stops[1]');
});

test('outlines enclose a region and never repeat the closing point, fold or cross', () => {
  function badRing(...points: Pair[]) {
    refused({ ...module, features: [{ ...area, points }] }, 'features[0].points');
  }
  badRing([0, 0], [2, 0]);
  badRing([0, 0], [2, 0], [3, 0]);
  badRing([0, 0], [1, 0], [1, 1], [0, 0]);
  badRing([180, 0], [179, 1], [179, 0], [-180, 0]);
  badRing([0, 90], [30, 90], [10, 40], [-10, 40]);
  badRing([0, 0], [0, 20], [180, 0]);
  badRing([0, 0], [120, 0], [-120, 0]);
  badRing([0, 0], [2, 2], [0, 2], [3, 0]);
  // A corner touches a non-adjacent arc at the equator. Rotating the ring changes only rounding.
  for (let x = -160; x <= 160; x += 10) {
    badRing([x, 0], [x + 2, 0], [x + 2, 20], [x + 1, 0], [x, 20]);
  }
  for (const points of [
    [[0, 0]],
    [
      [0, 0],
      [0, 0],
    ],
    [
      [0, 0],
      [180, 0],
    ],
  ])
    refused({ ...module, features: [{ ...line, points }] }, 'features[0].points');
  const concave = [
    [0, 0],
    [1, 1],
    [0, 2],
    [3, 0],
  ] as const;
  const polar = [
    [0, 80],
    [120, 80],
    [-120, 80],
  ] as const;
  for (const points of [concave, polar, polar.toReversed(), area.points, area.points.toReversed()])
    expect(checked([{ ...area, points }]).entries).toHaveLength(1);
});
