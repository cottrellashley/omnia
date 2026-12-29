import { expect, test } from 'vitest';
import type { Claim, Process } from '../../contract/processes.ts';
import { compileParticipation, type Participation } from '../../engine/act/participation.ts';

const day = (day: number) => ({ day, nanoseconds: 0 });
const span = (days: number) => ({ days, nanoseconds: 0 });
const between = (start: number, end: number) => ({ from: day(start), to: day(end) });
const catalogue = {
  growth: { input: 'ring', model: 'stand model', bake: 'age', draw: ['area', 'stand', 'tree'] },
  state: { input: 'survey', model: 'succession', bake: 'cover', draw: ['region', 'canopy', 'crown'] },
};
const here = (at: number, width = 100) => ({ release: 'trial', date: day(at), width });
const growth: Participation = {
  release: 'trial',
  revision: 'first',
  domain: 'plot',
  field: { subject: 'wood', property: 'growth', footprint: 'slope', frame: 'plate', unit: 'cm' },
  precision: { maxSupportM: 10, maxDoubt: span(1) },
};
const state = { ...growth, essential: true, field: { ...growth.field, property: 'state', unit: 'name' } };
function claim(id: string, kind: string, value: Claim['value'], start = -10, end = 20): Claim {
  return { id, kind, value, source: 'trial', supportM: 2, doubt: span(1), ...between(start, end) };
}
function page(
  { release, revision, domain, field }: Participation,
  claims: readonly Claim[],
  start = -10,
  end = 20,
): Process {
  return { release, revision, domain, field, claims, detail: span(3), coverage: between(start, end) };
}
const first = page(growth, [claim('ring', 'ring', 0)]);
const other = page(state, [
  claim('initial', 'survey', 'open', -10, 2),
  claim('later', 'survey', 'closed', 2),
]);

test('a single instant for overlapping processes, footprints and domains, with independent precision', () => {
  const uphill = { ...growth, field: { ...growth.field, footprint: 'ridge' } };
  const basin = { ...growth, domain: 'basin', precision: { ...growth.precision, maxSupportM: 1 } };
  const declared = [growth, state, uphill, basin];
  const ridge = page(uphill, [claim('a', 'ring', 1), claim('b', 'ring', 2)]);
  const pages = [first, other, ridge, page(basin, [claim('c', 'ring', 3)])];
  const runtime = compileParticipation(catalogue, declared, pages);
  const sample = runtime.sample(here(2), 'wood', 2);
  expect(sample.map((s) => s.fact)).toMatchObject([
    { state: 'recorded', value: 0 },
    { state: 'recorded', value: 'closed' },
    { state: 'disputed' },
    { state: 'unknown', reason: 'precision' },
  ]);
  expect(runtime.sample(here(2), 'elsewhere', 2)).toEqual([]);
  expect(runtime.sample({ ...here(2), release: 'old' }, 'wood', 2)).toEqual([]);
  const reversed = compileParticipation(catalogue, declared, pages.toReversed());
  expect(reversed.sample(here(2), 'wood', 2)).toEqual(sample);
  for (const from of [day(-5), day(11)]) {
    const fast = runtime.sample(here(2), 'wood', 2, { from });
    expect(fast.map((s) => s.draw)).toEqual(['stand', 'crown', undefined, undefined]);
    const selected = runtime.sample(here(2), 'wood', 2, { from, essential: true });
    expect(selected.map((s) => s.draw)).toEqual(sample.map((s) => s.draw));
    for (const width of [0.5, 3000, 900000]) {
      const actual = runtime.sample(here(2, width), 'wood', 0, { from });
      expect(actual.map((s) => s.fact)).toEqual(sample.map((s) => s.fact));
    }
  }
});

test('a page dropped, late or withdrawn for revision cannot change another process', () => {
  const runtime = compileParticipation(catalogue, [growth, state], [first, other]);
  const sample = () => runtime.sample(here(0), 'wood', 2);
  const held = sample()[1];
  expect(runtime.drop({ ...first, coverage: between(-10, 18) })).toBe(false);
  expect(runtime.drop(first)).toBe(true);
  expect(sample()[0]).toMatchObject({ fact: { state: 'pending' }, complete: false });
  expect(runtime.put({ ...first, domain: 'other' })).toBe(false);
  expect(runtime.put(first)).toBe(true);
  const newVersion = { ...growth, revision: 'revised' };
  runtime.revise(newVersion);
  expect(runtime.put(first)).toBe(false);
  expect(sample()[0]).toMatchObject({ fact: { state: 'pending' }, draw: undefined });
  expect(runtime.put(page(newVersion, [claim('model', 'stand model', 2)]))).toBe(true);
  expect(runtime.drop(first)).toBe(false);
  expect(sample()[0]).toMatchObject({ fact: { state: 'inferred', value: 2 } });
  expect(sample()[1]).toEqual(held);
});

test('cross a short event through a late page in either direction without inventing changes at file edges', () => {
  const rows = [claim('a', 'ring', 1, -10, 1), claim('b', 'ring', 2, 1, 2), claim('c', 'ring', 1, 2)];
  const left = page(growth, rows.slice(0, 1), -10, 0),
    middle = page(growth, rows, 0, 5),
    right = page(growth, rows.slice(-1), 5);
  const runtime = compileParticipation(catalogue, [growth, state], [other, left, right]);
  const play = (start: number, end: number) => runtime.sample(here(end), 'wood', 2, { from: day(start) });
  expect(play(-1, 8).map((s) => s.complete)).toEqual([false, true]);
  expect(play(8, -1)[0]).toMatchObject({ complete: false, fact: { value: 1 } });
  expect(runtime.put(middle)).toBe(true);
  expect(play(-1, 8).map((s) => s.crossed)).toEqual([[day(1), day(2)], [day(2)]]);
  expect(play(8, -1).map((s) => s.crossed)).toEqual([[day(2), day(1)], [day(2)]]);
  expect(play(5, 0)[0]?.complete).toBe(true);
  expect(play(1, 2)[0]?.crossed).toEqual([day(2)]);
  expect(() => runtime.put(page(growth, [], 4, 6))).toThrow(/overlap/);
  expect(() => compileParticipation(catalogue, [state, state])).toThrow(/once/);
});

test('a seek touches logarithmically many delivery dates and unrelated subjects stay unopened', () => {
  let reads = 0;
  const deliveries = Array.from({ length: 1024 }, (_, i) => ({
    ...page(growth, []),
    coverage: {
      get from() {
        reads++;
        return day(i);
      },
      to: day(i + 1),
    },
  }));
  const runtime = compileParticipation(catalogue, [growth], deliveries);
  reads = 0;
  expect(runtime.sample(here(678), 'another wood', 2)).toEqual([]);
  expect(reads).toBe(0);
  expect(runtime.sample(here(678), 'wood', 2)[0]?.fact).toEqual({ state: 'unknown', reason: 'no coverage' });
  expect(reads).toBeLessThan(16);
});
