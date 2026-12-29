import { expect, test } from 'vitest';
import { buildLife, editableLife } from '../../apps/omnia/history/life.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { readGeography } from '../../engine/act/dated.ts';

const calendar = calendarOf({ name: 'gregorian', dayZero: '2000-01-01' }).value as Calendar;
const school = { title: 'First day at school', date: '2014-09-01', at: [-3, 55], note: '' } as const;
const home = { title: '  Home ', date: '2012-02-29', at: [0, -12], note: ' Rock & roll <3 ' } as const;

test('memories become plain dated points, even when two fall on the same day', () => {
  const memories = [home, { ...school, date: home.date }];
  const { value } = buildLife(calendar, ' Early years ', memories, false);
  expect(value?.title).toBe('Early years');
  expect(value?.features).toEqual([
    { kind: 'point', id: 'memory-1', title: 'Home', text: 'Rock & roll <3', from: home.date, at: home.at },
    {
      kind: 'point',
      id: 'memory-2',
      title: school.title,
      text: 'Personal memory.',
      from: home.date,
      at: school.at,
    },
  ]);
  expect(memories[0]?.title).toBe('  Home ');
});

test('choosing a path retains the memories and connects them in date order in the downloadable data', () => {
  const { value } = buildLife(calendar, 'Early years', [school, home], true);
  expect(value?.features.map(({ kind }) => kind)).toEqual(['point', 'point', 'track']);
  expect(value?.features.at(-1)).toMatchObject({
    title: 'Approximate path',
    stops: [
      { date: home.date, at: home.at },
      { date: school.date, at: school.at },
    ],
  });
  expect(readGeography(value, calendar).value?.module).toEqual(value);
  expect(readGeography(JSON.parse(JSON.stringify(value)), calendar).value?.module).toEqual(value);
});

test('a path needs distinct dates and every memory must pass the geography checks', () => {
  expect(buildLife(calendar, 'My life', [home, home], true).fault).toMatch(/different date/);
  expect(buildLife(calendar, 'My life', [home], true).fault).toMatch(/two memories/);
  for (const invalid of [
    { date: '2011-02-29' },
    { at: [NaN, 0] as const },
    { at: [181, 0] as const },
    { at: [0, -91] as const },
  ]) {
    expect(buildLife(calendar, 'My life', [{ ...home, ...invalid }], false).fault).toBeTruthy();
  }
  expect(buildLife(calendar, 'My life', [home, { ...school, title: '  ' }], false).fault).toContain(
    'memory 2',
  );
  expect(buildLife(calendar, '   ', [home], false).fault).toContain('title');
});

test('exported lives reopen with or without an estimated path, even when JSON keys move', () => {
  for (const connect of [false, true]) {
    const { value } = buildLife(calendar, 'My life', [school, home], connect);
    if (!value) throw new Error('Missing life');
    const reopened = readGeography(JSON.parse(JSON.stringify(value)), calendar).value;
    if (!reopened) throw new Error('Cannot read the life again');
    expect(editableLife(reopened.module)).toBe(true);
    const { features, ...metadata } = value;
    expect(editableLife({ features, ...metadata })).toBe(true);
  }
});

test('the form declines files when it would lose details or rewrite the sequence', () => {
  const { value } = buildLife(calendar, 'My life', [school, home], true);
  if (!value) throw new Error('Missing life');
  const [first, second, path] = value.features;
  if (!first || !second || path?.kind !== 'track') throw new Error('Missing stops');
  const early = buildLife(calendar, 'Early', [{ ...home, date: '0000-01-01' }], false);
  if (!early.value) throw new Error('The geography calendar has a year zero');
  expect(editableLife(early.value)).toBe(false);
  expect(editableLife({ ...value, id: 'someone-else' })).toBe(false);
  expect(editableLife({ ...value, description: 'A different account.' })).toBe(false);
  expect(editableLife({ ...value, title: 'Life\nstories' })).toBe(false);
  for (const edit of [
    { id: 'place' },
    { source: 'A diary' },
    { group: 'Family' },
    { text: 'Two\nlines' },
    { title: ' School ' },
    { until: '2017-01-02' },
  ]) {
    expect(editableLife({ ...value, features: [{ ...first, ...edit }, second, path] })).toBe(false);
  }
  for (const features of [
    [second, first, path],
    [path, first, second],
    [first, second, { ...path, stops: path.stops.toReversed() }],
    [first, second, { ...path, text: 'My route.' }],
    [first, second, { ...path, stops: path.stops.map((s) => ({ ...s, at: [3, 4] as const })) }],
  ])
    expect(editableLife({ ...value, features })).toBe(false);
});
