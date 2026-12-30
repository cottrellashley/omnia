/** node tests/cook/regions/measure.ts. Read the actual district modules, then compare only discovery metadata. */
import { strict as assert } from 'node:assert';
import { directionOf } from '../../../contract/directions.ts';
import type { Child } from '../../../contract/outside.ts';
import type { Pair } from '../../../contract/places.ts';
import { isThere } from '../../../contract/time/life.ts';
import { blockOf } from '../../../cook/block.ts';
import { MOST_UNPACKED } from '../../../cook/directory/heavy.ts';
import { outsideOf } from '../../../cook/outside/outside.ts';
import { pageOfChildren } from '../../../cook/outside/page.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };
import { HOME, read } from './fixtures.ts';
import { type Archive, pack, reader } from './pack.ts';
import { type Area, nearby } from './selection.ts';

async function simulate(index: Archive, area: Area) {
  const { cache, load } = reader(index);
  let q = nearby(index.root, cache, area);
  const rounds: number[] = [];
  while (!q.complete) {
    assert.equal(q.children, undefined);
    assert(rounds.length < 2);
    rounds.push(q.missing.length);
    await Promise.all(q.missing.map(load));
    q = nearby(index.root, cache, area);
  }
  assert.deepEqual(nearby(index.root, cache, area), q);
  const bytes = index.header.length + q.held.reduce((n, k) => n + (index.files.get(k)?.length ?? 0), 0);
  return { bytes, rounds, boxes: q.boxes, examined: q.visited, ids: q.children?.map((c) => c.outside.id) };
}

async function study(count: number) {
  const world = read('district', count);
  const block = blockOf(world);
  const children: Child[] = block
    .children(HOME)
    .filter((id) => id.startsWith('block:fixture-'))
    .map((id) => ({ outside: outsideOf(block, id), looks: [] }));
  assert.equal(children.length, count);
  const index = await pack(HOME, children);
  assert.equal(index.ordinary.length, 0);
  const all = await pageOfChildren(
    HOME,
    children.map((c) => ({ ...c, looks: [], pictures: [], earlier: [] })),
  );
  const headings = children.map(({ outside: { place, ground } }) => {
    assert(place && 'ground' in place && ground);
    const { across, heading, highest } = ground;
    return { place: place.ground, plate: place.plate, across, heading, highest };
  });
  const raw = Buffer.byteLength(JSON.stringify(headings));
  const point: Pair = [-5, 24];
  const here: Area = {
    centre: point,
    within: 1000,
    radius: 6371000,
    date: world.release.firstView.date,
    headingAtWidth: 250,
  };
  const far = await simulate(index, { ...here, centre: [110, -30] });
  const near = await simulate(index, here);
  const early = await simulate(index, {
    ...here,
    headingAtWidth: 250,
    date: { day: -100000, nanoseconds: 0 },
    centre: point,
  });
  const { headingAtWidth: _, ...coverage } = here;
  const absent = await simulate(index, { ...coverage, date: { day: -100000, nanoseconds: 0 } });
  assert.deepEqual(near.ids, ['block:fixture-0/part/district']);
  assert.deepEqual(far.ids, []);
  assert.equal(far.examined, 0);
  assert.deepEqual(absent.rounds, []);
  assert.deepEqual(early.ids, []);
  assert(early.examined > 0, 'Before settlement the heading is still required for this camera.');
  assert.equal(absent.examined, 0);
  const already = reader(index);
  // Full sweep for structural proof only. Never count it as a cold view.
  await Promise.all([...index.files.keys()].map(already.load));
  const sweep = nearby(index.root, already.cache, { ...here, within: 2.1 * here.radius });
  assert.equal(sweep.children?.length, count);
  assert.equal(new Set(sweep.held).size, index.files.size);
  assert.equal(new Set(sweep.children?.map((c) => c.outside.id)).size, count);
  const checks = 100;
  for (let i = 0; i < checks; i++) {
    const a = children[Math.floor((count * i) / checks)]?.outside.place;
    assert(a && 'ground' in a);
    const centre = a.ground,
      within = i % 3 === 0 ? 125000 : 6000;
    const result = nearby(index.root, already.cache, { ...coverage, centre, within });
    const eye = directionOf(centre);
    const brute = children
      .filter(({ outside: o }) => {
        assert(o.place && 'ground' in o.place && o.ground);
        const v = directionOf(o.place.ground);
        const dist = here.radius * Math.sqrt(v.reduce((s, n, k) => s + (n - (eye[k] ?? 0)) ** 2, 0));
        const reach =
          Math.max(o.reach ?? 0, o.ground.across / 2) +
          Math.max(0, o.ground.highest) +
          Math.abs(o.place.height ?? 0);
        return isThere(here.date, o.life) && dist <= within + reach;
      })
      .map((c) => c.outside.id)
      .sort();
    assert.deepEqual(
      result.children?.map((c) => c.outside.id),
      brute,
    );
  }
  const files = [...index.files.values()];
  return {
    count,
    flat: {
      children: all.file.length,
      tooLarge: all.file.length > limits.line.firstPage.atMostKiB * 1024,
      headingJSON: raw,
      headingsAloneTooLarge: raw > MOST_UNPACKED,
    },
    regional: {
      descriptor: index.header.length,
      pages: files.length,
      branches: index.branches.size,
      packedPages: files.reduce((n, p) => n + p.length, 0),
      largest: Math.max(...files.map((p) => p.length)),
    },
    far,
    near,
    absent,
    early,
    checks,
  };
}
const reports = [];
for (const count of [1, 100, 500, 5000]) reports.push(await study(count));
console.log(
  JSON.stringify(
    {
      method:
        'Discovery only. No imagery, names directory, routes, stays or network overhead. A cold query includes the compressed root descriptor and distinct region files. The flat column measures one packed list of district children without other siblings and the uncompressed heading array separately.',
      reports,
      peakProcessKiB: process.resourceUsage().maxRSS,
    },
    null,
    2,
  ),
);
