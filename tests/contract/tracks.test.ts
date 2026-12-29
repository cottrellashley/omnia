import { expect, test } from 'vitest';
import { fitTrack, type NumericObservation, trackAt } from '../../contract/tracks.ts';

test('a placed observation corrects both sides of one span and its withdrawal rejoins them', () => {
  const rule = (t: number) => t * t + 1;
  const observations = [-4, 0, 8, 12].map((at) => ({ at, value: rule(at) }));
  const base = fitTrack(observations, rule);
  const placed = { at: 4, value: -3 };
  const revised = observations.toSpliced(2, 0, placed);
  const edited = fitTrack(revised, rule);
  const removed = fitTrack(
    revised.filter((o) => o !== placed),
    rule,
  );

  // The observation is 20 below the prediction. Half the correction belongs
  // either side of it at half the distance to the next unchanged observation.
  expect(edited(2)).toBe(rule(2) - 10);
  expect(edited(6)).toBe(rule(6) - 10);
  expect(edited(1)).toBe(rule(1) - 20 * (5 / 32));
  for (const { at, value } of revised) expect(edited(at)).toBe(value);
  for (const t of [9, -2, 10.25, -3, 8, 0]) expect(edited(t)).toBe(base(t));
  for (const t of [12, 4, 1, -3, 7, 2, 4, 0]) {
    expect(base(t)).toBe(rule(t));
    expect(removed(t)).toBe(base(t));
  }
});

test('a cut belongs to its right side and blocks influence from the next state', () => {
  const known: NumericObservation[] = [
    { at: -4, value: 2 },
    { at: -1, value: 4 },
    { at: 3, value: 0, cut: true },
    { at: 7, value: 4 },
  ];
  const called: number[] = [];
  const sample = fitTrack(known, (t) => {
    called.push(t);
    return t;
  });
  called.length = 0;
  for (const t of [3, 2.999, 0, -1, 3, 7]) expect(sample(t)).toBe(t === 3 ? 0 : 4);
  for (const t of [-5, 10]) expect(sample(t)).toBeUndefined();
  expect(called).toEqual([]);
  expect(sample(5)).toBe(2);
  expect(called).toEqual([5]);
  // No evaluation at all is needed where every change is a jump.
  const steps = fitTrack(
    known.map((node) => ({ ...node, cut: true })),
    () => {
      throw new Error('No model for a jump.');
    },
  );
  expect(steps(-2)).toBe(2);
  expect(steps(3)).toBe(0);
  const straight = fitTrack(known);
  expect(straight(1)).toBe(4);
  expect(straight(3)).toBe(0);
  expect(straight(6)).toBe(3);
});

test('an incomplete series has no implied endpoints or unobserved zeroes', () => {
  expect(fitTrack([])(0)).toBeUndefined();
  const one = fitTrack([{ at: 2.5, value: 0 }]);
  expect(one(2.4)).toBeUndefined();
  expect(one(2.5)).toBe(0);
  expect(one(2.6)).toBeUndefined();
  const extreme = fitTrack([
    { at: 0, value: -Number.MAX_VALUE },
    { at: 2, value: Number.MAX_VALUE },
  ]);
  expect(extreme(1)).toBe(0);
  for (const at of [-1, 0, NaN, Infinity]) {
    expect(() =>
      fitTrack([
        { at: 0, value: 1 },
        { at, value: 2 },
      ]),
    ).toThrow(RangeError);
  }
  expect(() => fitTrack([{ at: 0, value: NaN }])).toThrow(RangeError);
  const pair = [
    { at: 0, value: 0 },
    { at: 2, value: 2 },
  ];
  expect(() => fitTrack(pair, () => Infinity)).toThrow(RangeError);
  const broken = fitTrack(pair, (t) => (t === 1 ? NaN : t));
  expect(() => broken(1)).toThrow(RangeError);
});

test('seeking into a long track only visits the search path and neighbouring keys', () => {
  const records = Array.from({ length: 65536 }, (_, i) => i);
  let visits = 0;
  const read = {
    at: (n: number) => {
      visits++;
      return n;
    },
    value: (n: number) => n * 3,
  };
  for (const at of [65000.125, 0.5, 120.25, 65000.125]) {
    visits = 0;
    expect(trackAt(records, at, read)).toBe(at * 3);
    expect(visits).toBeLessThanOrEqual(19);
  }
});
