import { expect, test } from 'vitest';
import { signalAt, travelTime } from '../../apps/omnia/flash.ts';
import type { Look } from '../../apps/omnia/look.ts';
import { nearbyReadings, scaleOffset, tileFocus } from '../../apps/omnia/tile-state.ts';
import { LIGHT_YEAR } from '../../apps/omnia/words.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Around } from '../../engine/act/notices.ts';

const earth = { id: 'block:cosmos/earth', name: 'The Earth', kind: 'thing' } as const;
const whole = { id: 'block:cosmos/universe', name: 'The observable universe', kind: 'thing' } as const;
const galaxy = { id: 'block:cosmos/milky-way', name: 'The Milky Way', kind: 'thing' } as const;
const view: View = {
  release: 'cosmos',
  chosen: earth.id,
  pin: { follows: 'body' },
  angles: { stars: [0, 0], ground: [0, 0] },
  width: 1.2e27,
  date: { day: 0, nanoseconds: 0 },
  pace: STILL,
  layers: [],
  marks: [],
};

test('the scale leads even while the camera keeps the Earth, and a pointer only borrows the selection', () => {
  const focus = (look: Look) => tileFocus({ view }, look);
  expect(focus({ view: whole })).toMatchObject({ subject: whole, picture: 'web', label: 'In view' });
  expect(focus({ view: whole, pointed: galaxy })).toMatchObject({
    subject: galaxy,
    context: whole.name,
    picture: 'spiral',
    label: 'Pointing at',
  });
  const picked = { view: whole, picked: galaxy };
  expect(focus({ ...picked, pointed: whole })).toMatchObject({
    subject: whole,
    context: galaxy.name,
    picture: 'web',
  });
  expect(focus(picked)).toMatchObject({ subject: galaxy, label: 'Selected' });
});

test('temporary daylight uses the pointer but a lesson keeps the latitude left by a click', () => {
  const state: Look = { view: earth, centre: [0, 0], marked: [90, 42], body: earth.id };
  expect(tileFocus({ view }, { ...state, point: [-90, -14] })).toMatchObject({
    label: 'Pointing at',
    sky: { latitude: -14, hour: 18 },
    latitude: 42,
  });
  expect(tileFocus({ view }, state)).toMatchObject({
    label: 'Selected',
    sky: { latitude: 42, hour: 6 },
    latitude: 42,
  });
  expect(
    tileFocus({ view }, { view: earth, body: earth.id, centre: [0, 0], pointed: galaxy }).sky,
  ).toBeUndefined();
});

test('neighboring readings skip the current page and locations that require a different ground point', () => {
  const around: Around[] = [
    { thing: 'broad', name: 'The broad region', width: 1000 },
    { thing: 'middle', name: 'Town', width: 500 },
    { thing: 'elsewhere', name: 'Elsewhere', width: 450, isElsewhere: true },
    { thing: 'small', name: 'The square', width: 300 },
    { thing: 'tiny', name: 'Shop', width: 20 },
  ];
  expect(nearbyReadings({ view, around }, 'middle')).toEqual([
    ['small', 'Square'],
    ['broad', 'Broad region'],
  ]);
  expect(nearbyReadings({ view, around }, whole.id)[0]).toEqual([galaxy.id, 'Milky Way']);
});

test('the fixed ruler agrees with one second and one Julian year of light travel at every scale', () => {
  expect(travelTime(0)).toBe('0 s');
  expect(travelTime(299792458)).toBe('1 s');
  expect(travelTime(0.299792458)).toBe('1 ns');
  expect(travelTime(LIGHT_YEAR)).toBe('1 year');
  expect(travelTime(1.2e27)).toBe('127 billion years');
  expect(travelTime(1e-35)).toMatch(/e-44 s$/);
});

test('the mirror sends the pulse back at the same speed and it stops at its source', () => {
  for (let i = 5; i <= 100; i++) {
    const share = i / 100;
    expect(signalAt(share, 0)).toMatchObject({ position: 0, done: false, returning: false });
    expect(signalAt(share, share)).toMatchObject({ position: share, done: false, returning: true });
    for (let j = 0; j < 8; j++) {
      const time = (share * j) / 8;
      expect(signalAt(share, time).position).toBeCloseTo(time, 12);
      expect(signalAt(share, share * 2 - time).position).toBeCloseTo(time, 12);
    }
    expect(signalAt(share, 3)).toEqual({ position: 0, done: true, returning: true, distance: share * 2 });
  }
});

test('the moving mark meets halfway on a log scale and stops at a change of place', () => {
  const path: Around[] = [
    { thing: 'far', name: 'Far', width: 10000 },
    { thing: 'near', name: 'Near', width: 1 },
    { thing: 'away', name: 'Away', width: 0.1, isElsewhere: true },
  ];
  expect(scaleOffset(path, 0, 1e5)).toBe(0);
  expect(scaleOffset(path, 0, 1e3)).toBeCloseTo(0.25);
  expect(scaleOffset(path, 0, 100)).toBeCloseTo(1 + scaleOffset(path, 1, 100));
  expect(scaleOffset(path, 1, 1)).toBe(0);
  expect(scaleOffset(path, 1, 0.2)).toBe(0);
  expect(scaleOffset([], -1, 1)).toBe(0);
});
