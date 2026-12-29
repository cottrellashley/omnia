import { expect, test } from 'vitest';
import { sequence, visitActions } from '../../apps/omnia/history/chronicle.ts';
import {
  articleFor,
  citations,
  keyOf,
  makeAtlas,
  pageKey,
  published,
  replacePersonal,
  revolution,
  storyPlaces,
} from '../../apps/omnia/history/collections.ts';
import { entryFor, findPages } from '../../apps/omnia/pages/library.ts';
import type { Geography } from '../../contract/geography.ts';
import { read } from '../../contract/reading.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { action } from '../../engine/act/actions.ts';
import { readGeography, sampleGeography } from '../../engine/act/dated.ts';

const calendar = calendarOf({ name: 'gregorian', dayZero: '1776-01-01' }).value as Calendar;

test('every published geography can be visited, read and restored by key', () => {
  const keys = published.map((m) => keyOf(m));
  expect(new Set(keys).size).toBe(published.length);
  expect(keys).not.toContain('local');
  for (const m of published) {
    const atlas = makeAtlas(m, calendar);
    const seen = new Set<string>();
    for (const step of atlas.stops) {
      const commands = visitActions(step);
      for (const command of commands) expect(read(action, command)).toEqual({ value: command });
      const { date } = commands[2];
      expect(sampleGeography(atlas.data, date).some((s) => s.feature === step.feature)).toBe(true);
      expect(entryFor(step.key)?.id).toBe(step.key);
      if (m !== revolution) expect(articleFor(step.key)?.module).toBe(m);
      seen.add(step.key);
    }
    expect(seen.size).toBe(m.features.length);
  }
});

test('each export keeps the independent places and sources and stays separate from the book', () => {
  expect(storyPlaces('alliances')).toBeUndefined();
  for (const id of ['benjamin-franklin', 'battles-of-saratoga']) {
    const file = JSON.parse(JSON.stringify(storyPlaces(id)));
    const data = readGeography(file, calendar).value;
    if (!data) throw new Error('An exported module could not open.');
    const expected = sequence.filter((e) => e.story === id);
    expect(data.entries.map((e) => e.feature.id)).toEqual(expected.map((e) => e.id));
    for (const [i, e] of data.entries.entries()) {
      expect(e.feature.kind).toBe('point');
      for (const [, url] of expected[i]?.sources ?? []) expect(e.feature.source).toContain(url);
      expect(pageKey(data.module, e.feature)).toBe(`local/${e.feature.id}`);
    }
  }
});

test('a local title can be found then forgotten, even if its ids match a published title', () => {
  const district = published.find((m) => m.id === 'district') as Geography;
  const input = { ...district, title: 'Quiet Example' };
  const copy = makeAtlas(input, calendar);
  const first = copy.stops[0];
  if (!first) throw new Error('No stops.');
  const key = first.key;
  expect(key).toBe('local/square');
  expect(entryFor(key)).toBeUndefined();
  try {
    replacePersonal(copy.module);
    expect(findPages('quiet example').length).toBe(district.features.length);
    expect(entryFor(key)?.id).toBe(key);
    expect(citations.has(copy.module)).toBe(false);
    expect(articleFor('district/square')?.module).toBe(district);
  } finally {
    replacePersonal();
  }
  expect(entryFor(key)).toBeUndefined();
  expect(findPages('quiet example')).toHaveLength(0);
});

test('a visit on the final day of a release never asks for a later hour', () => {
  const stop = makeAtlas(revolution, calendar).stops[0];
  if (!stop) throw new Error('No first stop.');
  const end = { day: stop.day, nanoseconds: 10 };
  expect(visitActions(stop, end)[2].date).toEqual(end);
});
