import { expect, test } from 'vitest';
import { attentionOf, coordinates } from '../../apps/omnia/attention.ts';
import { eachTurned, turnedOnZ } from '../../contract/axes.ts';
import type { Pair } from '../../contract/places.ts';
import { STILL } from '../../contract/time/pace.ts';
import { project } from '../../engine/act/geography.ts';
import type { Around, Named, Shown, Surface } from '../../engine/act/notices.ts';

const world: Around = { thing: 'world', name: 'Globe', width: 2e7 };
const town: Around = { thing: 'town', name: 'Port', width: 8e3, isOnGround: true };
const moon: Named = { thing: 'moon', name: 'Moon', at: [0.5, 0], radius: 0.02, strength: 1 };
const shown: Shown = {
  picture: 1,
  view: {
    release: 'other',
    chosen: world.thing,
    pin: { follows: 'place' },
    angles: { stars: [0, 0], ground: [70, -20] },
    width: world.width,
    date: { day: 0, nanoseconds: 0 },
    pace: STILL,
    layers: [],
    marks: [],
  },
  chosen: { state: 'there', about: world.thing },
  quality: { across: 900, down: 600, pictures: 60 },
  pace: STILL,
  settled: 'yes',
  names: [moon],
  around: [world, town],
  done: [],
};

// The equator faces us at longitude zero with north at the top.
const surface: Surface = {
  thing: world.thing,
  at: [0, 0, 0],
  radius: 0.4,
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  perspective: 0,
};

test('a label can lie beyond the globe while the pick stays on the ground and Home follows the view', () => {
  const picture = { ...shown, surface, view: { ...shown.view, picked: town.thing } };
  const pointer = { hit: moon.thing, spot: [0.6, -0.01] } as const;
  const info = attentionOf(picture, pointer);
  expect(info).toEqual({
    view: { id: 'world', name: 'Globe', kind: 'thing' },
    picked: { id: 'town', name: 'Port', kind: 'place' },
    pointed: { id: 'moon', name: 'Moon', kind: 'thing' },
    body: 'world',
    centre: [0, 0],
  });
  expect(attentionOf(picture, { hit: moon.thing, spot: [0, 0] }).point).toBeUndefined();
  expect(attentionOf(picture).pointed).toBeUndefined();
  expect(attentionOf({ ...picture, names: [] }, pointer).pointed).toBeUndefined();
  expect(attentionOf(picture, { hit: 'town', spot: [0, 0] }).pointed).toBeUndefined();
});

test('a change of date renames a mark and a vanished choice cannot return through a pick or a hit', () => {
  const picture: Shown = {
    ...shown,
    names: [{ ...moon, thing: town.thing, name: 'The harbour' }],
    view: { ...shown.view, chosen: town.thing, picked: town.thing, width: town.width },
    chosen: { state: 'there', about: town.thing },
  };
  const pointer = { hit: town.thing, spot: [0, 0] } as const;
  const info = attentionOf(picture, pointer);
  expect(info.pointed).toEqual({ id: town.thing, kind: 'place', name: 'The harbour' });
  expect(info.picked).toEqual(info.pointed);
  expect(attentionOf({ ...picture, chosen: { state: 'gone', about: world.thing } }, pointer)).toEqual({
    view: { id: world.thing, name: world.name, kind: 'thing' },
  });
});

test('on a parallel globe the first crossing is visible and the limb ends the coordinates', () => {
  const at = (spot: Pair) => attentionOf({ ...shown, surface }, { spot }).point;
  expect(at([0.2, 0])?.[0]).toBeCloseTo(30, 10);
  expect(at([0, -0.2])?.[1]).toBeCloseTo(-30, 10);
  expect(at([-surface.radius, 0])).toEqual([-90, 0]);
  expect(at([-surface.radius - 1e-8, 0])).toBeUndefined();
});

test('a turned and offset globe in perspective recovers the projected places across the date line', () => {
  const globe: Surface = {
    ...surface,
    axes: eachTurned(turnedOnZ(surface.axes, 180), [0, 0, 1], 29),
    at: [0.08, -0.09, -0.37],
    perspective: 0.86,
  };
  const picture = { ...shown, surface: globe };
  const { across, down } = picture.quality;
  const short = Math.min(across, down);
  const pixel = (pair: Pair) => {
    const result = project(picture, globe.thing, pair, across, down);
    if (!result) throw new Error('Expected a visible place.');
    return result;
  };
  const { centre } = attentionOf(picture);
  if (!centre) throw new Error('Expected the middle of the picture to lie on the globe.');
  expect(pixel(centre).x).toBeCloseTo(across / 2, 8);
  expect(pixel(centre).y).toBeCloseTo(down / 2, 8);
  for (const pair of [
    [179.9, 25],
    [-179, -15],
    [131, 5],
    [-166, 35],
  ] as const) {
    const { x, y } = pixel(pair);
    const spot: Pair = [(x - across / 2) / short, (down / 2 - y) / short];
    const { point } = attentionOf(picture, { spot });
    expect(point?.[0]).toBeCloseTo(pair[0], 9);
    expect(point?.[1]).toBeCloseTo(pair[1], 9);
  }
});

test('a missed, hidden or invalid globe never falls back to a remembered angle', () => {
  for (const globe of [
    { ...surface, radius: 0 },
    { ...surface, at: [0.6, 0, 0] },
    { ...surface, at: [0, 0, 1], perspective: 1 },
    { ...surface, at: [0, 0, 2], perspective: 1 },
  ] as const) {
    const info = attentionOf({ ...shown, surface: globe }, { spot: [0, 0] });
    expect(info.centre).toBeUndefined();
    expect(info.point).toBeUndefined();
  }
});

test('only a reliable ground pin gives a centre on close terrain and it never locates the pointer', () => {
  const view = { ...shown.view, width: 500 };
  const info = attentionOf({ ...shown, view }, { spot: [0, 0] });
  expect(info.centre).toEqual(view.angles.ground);
  expect(info.body).toBe(world.thing);
  expect(info.point).toBeUndefined();
  for (const changed of [
    { pin: { follows: 'body' } },
    { pin: { follows: 'place', rides: 'plate' } },
    { angles: { ...view.angles, sample: [0, 0] } },
    { away: { since: 500, by: [0.1, 0, 0], turned: 0 } },
    { width: 1e11 },
  ] as const) {
    expect(attentionOf({ ...shown, view: { ...view, ...changed } }).centre).toBeUndefined();
  }
});

test('coordinates read latitude first, with the hemisphere and no signed zero', () => {
  expect(coordinates([-0.1276, 51.5072])).toBe('51.51° N, 0.13° W');
  expect(coordinates([151.2, -33.87])).toBe('33.87° S, 151.20° E');
  expect(coordinates([-0, -1e-10])).toBe('0.00° N, 0.00° E');
});
