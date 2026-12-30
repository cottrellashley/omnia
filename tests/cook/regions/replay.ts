/** Compare the current plans to a projected neighbourhood from the experiment. No change to production Known. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import type { Child, Outside } from '../../../contract/outside.ts';
import type { Pair } from '../../../contract/places.ts';
import { calendarOf } from '../../../contract/time/calendar.ts';
import { readGivenDate } from '../../../contract/time/given.ts';
import { filesIn } from '../../../cook/command/recipes.ts';
import { expandedRecipes } from '../../../cook/modules/expand.ts';
import { faultsIn } from '../../../cook/prove.ts';
import { ballAt } from '../../../engine/brain/balls.ts';
import { planOf } from '../../../engine/brain/plan.ts';
import type { Known } from '../../../engine/plan/known.ts';
import { knownFrom } from '../../brain/cooked.ts';
import { WINDOW } from '../../brain/views.ts';
import { filesOf, materialsOf, worldIn } from '../../worlds/worlds.ts';
import { cooked } from '../cooked.ts';
import { HOME } from './fixtures.ts';
import { pack, reader } from './pack.ts';
import { nearby } from './selection.ts';

const files = ['cities', 'fourth'].flatMap((folder) =>
  filesIn(join(import.meta.dirname, '..', folder), /\.json$/),
);
const extra = materialsOf(
  'block:one/made-up',
  ...'glass cloth skin hair leather rubber stone wood leaf gravel asphalt'.split(' '),
);
const world = worldIn([...filesOf('one'), extra, ...expandedRecipes(files)]);
const full = await cooked(world);
assert.deepEqual(await faultsIn(world, full.shelf), []);
const known = await knownFrom(full);
const first = world.release.firstView;
const calendar = calendarOf(world.release.calendar).value;
assert(calendar);
const body = known.outside(HOME);
assert(body?.inside);
const all = known.children(body.inside);
assert(all);
const isDistrict = (child: Child) => child.outside.id.endsWith('/centre/district');
const districts = all.filter(isDistrict);
const ordinary = all.filter((c) => !isDistrict(c));
assert.equal(districts.length, 4);
const regions = await pack(HOME, districts);
assert.deepEqual(regions.ordinary, []);
const pairs = new Set(
  districts.map(({ outside: { place } }) => (place && 'ground' in place ? place.ground.join() : undefined)),
);
const headings = body.headings?.filter((h) => !pairs.has(h.place.join())) ?? [];
assert.equal(headings.length + 4, body.headings?.length);
const stops: readonly [string, Pair, number[]][] = [
  ['nyc', [-74, 40], [1799, 1800, 1820, 1949, 1950, 2026]],
  ['london', [0, 51], [1699, 1700, 1939, 1940, 1945, 1960, 2000, 2026]],
  ['rome', [12, 42], [-201, -200, -101, -100, 2026]],
  ['harbour', [-10, 29], [1799, 1800, 1830, 1925, 1949, 1950, 1955, 1960, 1995, 2026]],
  ['control', [110, -30], [2026]],
];
const shots = stops.flatMap(([place, centre, years]) =>
  years.flatMap((year) => [250, 50000, 22000000].map((width) => ({ place, centre, year, width }))),
);
const samples = [];
const loaded = reader(regions);
// The camera remains centred on the parent. This experiment is deliberately restricted to the teaching globe.
for (const { place, centre, year, width } of [...shots, ...shots.toReversed()]) {
  const date = readGivenDate(year, calendar).value?.date;
  assert(date);
  const radius = ballAt(body, date)?.radius;
  assert(radius);
  const view = { ...first, date, width, angles: { ...first.angles, ground: centre } };
  const area = { centre, date, radius, within: width * 3, headingAtWidth: width };
  const current = samples.length < shots.length ? reader(regions) : loaded;
  let result = nearby(regions.root, current.cache, area);
  for (let step = 0; !result.complete; step++) {
    assert(step < 2);
    await Promise.all(result.missing.map(current.load));
    result = nearby(regions.root, current.cache, area);
  }
  assert(result.children && result.headings);
  const scoped: Outside = { ...body, headings: [...headings, ...result.headings] };
  const forBody = (o: Outside) => (o.id === HOME ? scoped : o);
  const children = [...ordinary, ...result.children].sort((a, b) => (a.outside.id < b.outside.id ? -1 : 1));
  const filter = (c: Child) => (c.outside.id === HOME ? { ...c, outside: scoped } : c);
  const narrow: Known = {
    ...known,
    outside: (id) => (id === HOME ? scoped : known.outside(id)),
    children: (page) => (page === body.inside ? children : known.children(page)?.map(filter)),
    thing: (id) => {
      const entry = known.thing(id);
      return !entry || entry === 'none'
        ? entry
        : { ...entry, way: entry.way.map(forBody), standIns: entry.standIns.map(forBody) };
    },
  };
  const expected = planOf(known, view, WINDOW);
  const actual = planOf(narrow, view, WINDOW);
  assert.deepEqual(expected.needs, []);
  assert.deepEqual(Object.keys(expected).sort(), Object.keys(actual).sort());
  const mismatches = Object.keys(expected).filter((k) => {
    const field = k as keyof typeof expected;
    try {
      assert.deepEqual(actual[field], expected[field]);
      return false;
    } catch {
      return true;
    }
  });
  if (mismatches.length) console.error(place, year, width, mismatches.join(' '));
  samples.push({ place, year, width, read: result.visited, kept: result.children.length, mismatches });
}
const wrong = samples.filter((s) => s.mismatches.length);
console.log(JSON.stringify({ total: samples.length, wrong: wrong.length, samples }, null, 2));
assert.equal(wrong.length, 0);
