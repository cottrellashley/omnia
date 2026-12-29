import { expect, test } from 'vitest';
import type { Observation, Survey } from '../../contract/surveys.ts';
import { rightBefore } from '../../contract/time/dates.ts';
import { quarters, siteIn, wholePlot } from '../../engine/act/sites.ts';
import { compileSurvey, surveyAt } from '../../engine/act/surveys.ts';

const day = (day: number) => ({ day, nanoseconds: 0 });
function report(id: string, at: number, value: number): Observation {
  return {
    id,
    when: { date: day(at), doubt: { days: 2, nanoseconds: 0 } },
    value,
    error: 0.5,
    evidence: { source: 'block:test/count', sure: 'made up' },
  };
}
const field = {
  frame: 'block:test/plate',
  subject: 'block:test/trees',
  footprint: 'block:test/bank',
  unit: 'trees',
  property: 'standing count',
};
const source: Survey = {
  release: 'trial',
  field,
  revision: 'one',
  observations: [report('b', 20, 10), report('a', 10, 0)],
  coverage: { from: day(0), to: day(30) },
};

test('no page, no observation, an explicit zero, and an estimate are different answers', () => {
  const page = compileSurvey(source);
  expect(surveyAt(source, undefined, day(10))).toEqual({ state: 'pending' });
  for (const wanted of [
    { ...source, release: 'old' },
    { ...source, revision: 'other' },
    ...Object.keys(field).map((k) => ({ ...source, field: { ...field, [k]: 'other' } })),
  ]) {
    expect(surveyAt(wanted, page, day(10))).toEqual({ state: 'pending' });
  }
  expect(surveyAt(source, page, day(30))).toEqual({ state: 'pending' });
  expect(surveyAt(source, page, day(10))).toMatchObject({
    state: 'recorded',
    value: 0,
    claims: [source.observations[1]],
  });
  for (const at of [rightBefore(day(10)), day(15), day(21)])
    expect(surveyAt(source, page, at)).toEqual({ state: 'unknown' });
  const linear = { name: 'even change', version: 1, from: ['block:test/count'] };
  const recipe = { ...source, revision: 'two', linear };
  const compiled = compileSurvey(recipe);
  expect(surveyAt(recipe, compiled, day(15))).toEqual({
    state: 'inferred',
    value: 5,
    rule: linear,
    before: [source.observations[1]],
    after: [source.observations[0]],
  });
  const conflict = {
    ...recipe,
    revision: 'three',
    observations: [...source.observations, report('d', 15, 249), report('c', 15, 4)],
  };
  const disputed = compileSurvey(conflict);
  expect(surveyAt(conflict, disputed, day(15))).toMatchObject({
    state: 'disputed',
    claims: [{ id: 'c' }, { id: 'd' }],
  });
  for (const t of [11, 16, 21]) expect(surveyAt(conflict, disputed, day(t))).toEqual({ state: 'unknown' });
  expect(compileSurvey({ ...conflict, observations: conflict.observations.toReversed() })).toEqual(disputed);
  expect(() => compileSurvey({ ...source, observations: [report('a', 1, 1), report('a', 2, 3)] })).toThrow();
  expect(() => compileSurvey({ ...source, observations: [report('a', 2, NaN)] })).toThrow();
});

test('a site has the same address and location from every containing patch', () => {
  const plot = { frame: field.frame, plot: field.footprint, family: 'tree sites', seed: 8835 };
  const all = wholePlot(plot, 336);
  const expected = Array.from({ length: all.count }, (_, i) => siteIn(all, i));
  expect(new Set(expected.map((s) => [s?.x, s?.y].join(','))).size).toBe(336);
  for (const count of [0, 1, 2, 7, 16, 17, 78, 108, 160, 336]) {
    const total = wholePlot(plot, count);
    const patches = quarters(total).flatMap(quarters);
    expect(patches.reduce((n, p) => n + p.count, 0)).toBe(count);
    const sites = patches.flatMap((p) => Array.from({ length: p.count }, (_, i) => siteIn(p, i)));
    expect(sites.sort((a, b) => (a?.rank ?? 0) - (b?.rank ?? 0))).toEqual(expected.slice(0, count));
  }
  expect(siteIn(all, all.count)).toBeUndefined();
  expect(() => wholePlot(plot, -1)).toThrow();
  const huge = wholePlot(plot, 2 ** 32);
  const index = 2 ** 32 - 1;
  let cell = huge;
  for (let depth = 0; depth < 16; depth++) cell = quarters(cell)[3] ?? cell;
  expect(cell.count).toBe(1);
  expect(siteIn(cell, 0)).toEqual(siteIn(huge, index));
});

test('a survey needs canonical dates, direct evidence and a sourced interpolation', () => {
  const reading = report('a', 10, 1);
  for (const observation of [
    { ...reading, when: { ...reading.when, date: { ...day(10), finer: '10' } } },
    { ...reading, evidence: { source: 'inferred', sure: 'worked out' as const } },
    { ...reading, when: { ...reading.when, doubt: { days: 0, nanoseconds: 0, finer: '0' } } },
  ])
    expect(() => compileSurvey({ ...source, observations: [observation] })).toThrow();
  for (const from of [[], [' '], ['a', 'a']])
    expect(() => compileSurvey({ ...source, linear: { name: 'linear', version: 1, from } })).toThrow();
});
