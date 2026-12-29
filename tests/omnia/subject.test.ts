import { expect, test } from 'vitest';
import { subjectOf } from '../../apps/omnia/pages/subject.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { Around, Named, Shown } from '../../engine/act/notices.ts';

const home: Around = { thing: 'block:other/home', name: 'The planet', width: 2e7 };
const town: Around = { thing: 'block:other/port', name: 'The port', width: 2e4, isOnGround: true };
const moon: Named = { thing: 'block:other/moon', name: 'A moon', at: [0, 0], radius: 0.1, strength: 1 };
const picture: Shown = {
  picture: 1,
  view: {
    release: 'other',
    chosen: home.thing,
    pin: { follows: 'body' },
    angles: { stars: [0, 0] },
    date: { day: 0, nanoseconds: 0 },
    width: home.width,
    pace: STILL,
    layers: [],
    marks: [],
  },
  quality: { across: 640, down: 400, pictures: 60 },
  chosen: { state: 'there', about: home.thing },
  pace: STILL,
  settled: 'yes',
  names: [moon],
  around: [home, town],
  done: [],
};

test('a named pick takes precedence over the step, until the pick is no longer available', () => {
  const view = { ...picture.view, picked: moon.thing };
  expect(subjectOf({ ...picture, view })).toEqual({ id: moon.thing, name: moon.name, kind: 'thing' });
  expect(subjectOf({ ...picture, view, names: [] })).toEqual({
    id: home.thing,
    name: home.name,
    kind: 'thing',
  });
});

test('a picked place can be named on the way down even when it has no label on the picture', () => {
  const view = { ...picture.view, picked: town.thing };
  expect(subjectOf({ ...picture, view })).toEqual({ id: town.thing, name: town.name, kind: 'place' });
});

test('the foot follows the nearest step in doublings and skips a place elsewhere', () => {
  const view = { ...picture.view, width: 1e5 };
  const elsewhere: Around = { ...town, thing: 'block:other/bay', width: view.width, isElsewhere: true };
  expect(subjectOf({ ...picture, view, around: [home, town, elsewhere] })).toEqual({
    id: town.thing,
    name: town.name,
    kind: 'place',
  });
});

test('a new name at another date keeps the same id, even far into a sample', () => {
  const view: Shown['view'] = {
    ...picture.view,
    width: 1e-9,
    date: { day: 30, nanoseconds: 0 },
    angles: { ...picture.view.angles, sample: [40, 10] },
  };
  const renamed = { ...town, name: 'Le port' };
  expect(subjectOf({ ...picture, view, around: [home, renamed] })).toEqual({
    id: town.thing,
    name: renamed.name,
    kind: 'place',
  });
});

test('when there is no step the current stand-in takes the place of an absent choice', () => {
  for (const state of ['not there yet', 'gone', 'became another'] as const) {
    const chosen = { state, about: moon.thing };
    const view = { ...picture.view, picked: home.thing };
    expect(subjectOf({ ...picture, view, chosen, around: [] })).toEqual({
      id: moon.thing,
      name: moon.name,
      kind: 'thing',
    });
  }
});

test('during loading an unnamed choice keeps its id, but a missing stand-in cannot revive a lost choice', () => {
  const waiting: Shown = { ...picture, names: [], around: [], settled: 'not here yet' };
  expect(subjectOf(waiting)).toEqual({ id: home.thing, name: 'This view', kind: 'thing' });
  expect(subjectOf({ ...waiting, chosen: { state: 'gone', about: home.thing } })).toEqual({
    id: 'view',
    name: 'This view',
    kind: 'place',
  });
});

test('a vanished choice cannot return through a stale pick, label or step', () => {
  const view = { ...picture.view, chosen: town.thing, picked: town.thing, width: town.width };
  const chosen = { state: 'gone', about: home.thing } as const;
  const names = [{ ...moon, thing: town.thing, name: town.name }];
  expect(subjectOf({ ...picture, view, chosen, names })).toEqual({
    id: home.thing,
    name: home.name,
    kind: 'thing',
  });
});
