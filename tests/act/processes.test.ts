import { expect, test } from 'vitest';
import { changeFor, earthProcesses } from '../../apps/omnia/change.ts';
import type { Claim, Process } from '../../contract/processes.ts';
import { rightBefore } from '../../contract/time/dates.ts';
import { boundaries, compileProcess, factAt } from '../../engine/act/processes.ts';
import { tinyWorld } from '../worlds/worlds.ts';

const view = tinyWorld('one').release.firstView;
const day = (day: number) => ({ day, nanoseconds: 0 });
const days = (days: number) => ({ days, nanoseconds: 0 });
const precision = { maxDoubt: days(2), maxSupportM: 100 };
const coverage = { from: day(-100), to: day(100) };
const direct = 'bank survey';
function row(id: string, value: Claim['value'], kind = direct): Claim {
  return { ...coverage, id, value, source: 'fixture', kind, supportM: 10, doubt: days(1) };
}
function process(claims: readonly Claim[], property = 'river.bend'): Process {
  return {
    release: view.release,
    revision: 'first',
    domain: 'basin',
    coverage,
    detail: days(10),
    field: { subject: 'reach', frame: 'plate', footprint: 'left', unit: 'reference', property },
    claims,
  };
}
const compile = (input: Process) => compileProcess(earthProcesses, input);
const at = (width: number) => ({ ...view, width, date: day(0) });

test('twenty-eight properties, two evidence kinds, five spans and four routes keep one answer', () => {
  let comparisons = 0;
  for (const [property, rule] of Object.entries(earthProcesses)) {
    for (const kind of [rule.input, rule.model]) {
      const input = process([row('a', 'sample', kind)], property);
      const page = compile(input);
      const expected = factAt(input, page, day(0), precision);
      expect(expected.state).toBe(kind === rule.input ? 'recorded' : 'inferred');
      for (const width of [900_000, 12_000, 3500, 80, 0.5]) {
        for (const start of [undefined, -20, -1, 20]) {
          const frame = changeFor(
            at(width),
            input,
            page,
            precision,
            start === undefined ? {} : { from: day(start) },
          );
          expect(frame.fact).toEqual(expected);
          const tier = width >= 40_000 ? 0 : width >= 5000 ? 1 : 2;
          const fast = start !== undefined && Math.abs(start) >= 10;
          const rank = fast ? Math.max(0, tier - 1) : tier;
          expect(frame.draw).toBe(width < 10 ? 'regional context only' : rule.draw[rank]);
          comparisons++;
        }
      }
    }
  }
  expect(comparisons).toBe(1120);
});

test('each revision applies to its field only. Participation on the same reach does not transfer evidence', () => {
  const a = row('a', false);
  const b = row('b', true);
  const assumption = row('z', true, 'channel migration reconstruction');
  const first = process([assumption, a]);
  const page = compile(first);
  const query = (input: Process) => factAt(input, compile(input), day(0), precision);
  expect(query(first)).toEqual({ state: 'recorded', value: false, claims: [a] });
  expect(query(process([a, b, assumption]))).toEqual({ state: 'disputed', claims: [a, b] });
  expect(query(process([assumption, b, a]))).toEqual(query(process([a, b, assumption])));
  expect(query(process([row('a', 0)]))).toMatchObject({ state: 'recorded', value: 0 });
  expect(query(process([{ ...a, doubt: days(3) }, assumption]))).toMatchObject({ state: 'inferred' });
  expect(query(process([{ ...a, supportM: 101 }]))).toEqual({ state: 'unknown', reason: 'precision' });
  expect(factAt(first, page, day(0), { ...precision, maxErrorM: 5 }).state).toBe('unknown');
  expect(query(process([]))).toEqual({ state: 'unknown', reason: 'no coverage' });
  const other = process([row('b', 'cutoff', 'channel connection record')], 'river.connection');
  for (const mismatch of [other, { ...first, revision: 'second' }]) {
    expect(factAt(mismatch, page, day(0), precision)).toEqual({ state: 'pending' });
  }
  expect(
    changeFor({ ...at(70), release: 'different' }, first, page, precision, { from: day(-120) }),
  ).toMatchObject({ fact: { state: 'pending' }, crossed: [], draw: undefined });
  for (const [kind, property] of [
    ['dated claim polygon', 'territory.control'],
    ['battle point', 'territory.control'],
    ['street graph survey', 'building.existence'],
  ] as const)
    expect(() => compile(process([row('other', true, kind)], property))).toThrow(/different process/);
  for (const invalid of [
    { source: ' ' },
    { errorM: -1 },
    { supportM: Infinity },
    { value: NaN },
    { doubt: days(-1) },
    { from: day(101), to: day(102) },
    { to: { ...day(50), finer: '10' } },
    { to: day(-100) },
  ])
    expect(() => compile(process([{ ...a, ...invalid }]))).toThrow();
  expect(() => compile(process([a, a]))).toThrow();
  expect(() => compile(process([], 'constructor'))).toThrow();
});

test('playback retains a brief episode, a selected detail and an edge outside the error budget', () => {
  const a = day(1),
    b = day(3);
  const input = process([
    { ...row('one', 'A'), to: a },
    { ...row('two', 'B'), from: a, to: b },
    { ...row('three', 'A'), from: b },
  ]);
  const page = compile(input);
  const here = at(80);
  expect(boundaries(page, rightBefore(a), a)).toEqual([a]);
  expect(boundaries(page, b, a)).toEqual([b]);
  const direct = changeFor(here, input, page, precision);
  expect(direct.crossed).toEqual([]);
  const from = day(10);
  const rewind = changeFor(here, input, page, precision, { from });
  expect(rewind.crossed).toEqual([b, a]);
  expect(rewind.fact).toEqual(direct.fact);
  expect(rewind.draw).not.toEqual(direct.draw);
  for (const options of [{ essential: true }, { simplification: { errorPx: 0.251, limitPx: 0.25 } }])
    expect(changeFor(here, input, page, precision, { from, ...options }).draw).toEqual(direct.draw);
  expect(changeFor(at(5000), input, page, precision, { band: 'Bird' }).band).toBe('Bird');
  expect(changeFor(at(40_000), input, page, precision).band).toBe('Satellite');
});

test('a brief episode on another page survives a rewind. Delivery edges stay invisible', () => {
  const episode = { ...row('b', 'B'), from: day(1), to: day(2) };
  const persistent = { ...row('a', 'A'), from: day(2) };
  const whole = process([episode, persistent]);
  const left = compile({ ...whole, coverage: { ...coverage, to: day(5) } });
  const right = compile({ ...whole, claims: [persistent], coverage: { ...coverage, from: day(5) } });
  const target = { ...at(70), date: day(8) };
  const from = day(0);
  const late = changeFor(target, whole, right, precision, { from });
  expect(late).toMatchObject({ fact: { value: 'A' }, complete: false, crossed: [] });
  const stale = compile({ ...whole, revision: 'old' });
  expect(changeFor(target, whole, right, precision, { from, through: [stale] })).toEqual(late);
  const current = changeFor(target, whole, right, precision, { from, through: [left] });
  expect(current).toEqual(changeFor(target, whole, compile(whole), precision, { from }));
  expect(current).toMatchObject({ complete: true, crossed: [day(1), day(2)] });
  expect(changeFor(at(70), whole, left, precision, { from: day(8), through: [right] })).toMatchObject({
    complete: true,
    crossed: [day(2), day(1)],
  });
});
