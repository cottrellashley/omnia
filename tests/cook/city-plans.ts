/** Run from the repository root with node tests/cook/city-plans.ts. These places and dates are made up. */
import { strict as assert } from 'node:assert';
import { nameAt } from '../../contract/pages.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { recipesIn } from '../../cook/command/recipes.ts';
import { faultsIn } from '../../cook/prove.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { filesOf, materialsOf, worldIn } from '../worlds/worlds.ts';
import { cooked } from './cooked.ts';
import { opened } from './loader.ts';

const cities = [
  { place: 'nyc', ground: [-74, 40], start: 1800, years: [1820, 1949, 1950] },
  { place: 'london', ground: [0, 51], start: 1700, years: [1939, 1940, 1945, 1960, 2000] },
  { place: 'rome', ground: [12, 42], start: -200, years: [-101, -100] },
] as const;

const views = [
  { place: 'control', ground: [110, -30] as const, scale: 'street', width: 250, year: 2026 },
  ...cities.flatMap(({ place, ground, start, years }) => [
    { place, ground, scale: 'globe', width: 22000000, year: 2026 },
    { place, ground, scale: 'region', width: 50000, year: 2026 },
    ...[start - 1, start, ...years, 2026].map((year) => ({
      place,
      ground,
      scale: 'street',
      width: 250,
      year,
    })),
  ]),
];

const modules = recipesIn('tests/cook/cities');
const extra = materialsOf(
  'block:one/made-up',
  ...'glass cloth skin hair leather rubber stone wood leaf gravel asphalt'.split(' '),
);

async function measure(included: string[]) {
  const files = modules.filter(({ path }) => included.some((place) => path.includes(`/${place}/`)));
  const world = worldIn([...filesOf('one'), extra, ...files]);
  const whole = await cooked(world);
  const { shelf, block } = whole;
  assert.deepEqual(await faultsIn(world, shelf), []);
  for (const { place } of cities) {
    assert.equal(!!block.ground(`block:test-${place}/centre/district`), included.includes(place));
  }
  const total = (names: readonly string[]) => ({
    pages: names.length,
    bytes: names.reduce((sum, name) => sum + shelf.bytes(name), 0),
  });

  const first = world.release.firstView;
  const calendar = calendarOf(world.release.calendar).value;
  assert.ok(calendar);
  const withheld = new Set<string>();
  const known = await knownFrom(whole, (page) => withheld.has(page));
  const detail = shelf.names().filter((page) => known.stays(page));
  const plans = views.map(({ ground, width, year }) => {
    const date = readGivenDate(year, calendar).value?.date;
    assert.ok(date);
    const view = { ...first, angles: { ...first.angles, ground }, width, date };
    return { view, plan: planOf(known, view, WINDOW) };
  });

  // Keep the directories and all other data. Omit every page of stays, even those of distant cities.
  for (const page of detail) withheld.add(page);
  const rows = await Promise.all(
    plans.map(async ({ view, plan }, i) => {
      const sample = views[i];
      assert.ok(sample);
      assert.deepEqual(plan.needs, []);
      const { directory, pages } = plan.restsOn;
      const addresses = new Map(await Promise.all(directory.map(async (a) => [await nameAt(a), a] as const)));
      const names = [...new Set([...addresses.keys(), ...pages])].filter((name) => shelf.has(name));
      const breakdown = await Promise.all(
        names.map(async (name) => {
          const address = addresses.get(name);
          const bytes = shelf.bytes(name);
          if (address) return { bytes, directory: address.holds };
          const { header } = await opened(shelf, name);
          const { holds } = header;
          if (header.holds === 'outsides') return { bytes, holds, of: header.of, entries: header.entries };
          return { bytes, holds };
        }),
      );
      const stays = plan.stays.flatMap((group) => group.pages);
      const local = stays.map(({ page }) => page).sort();
      const city = cities.find(({ place }) => place === sample.place);
      const expected =
        city && included.includes(city.place) && sample.year >= city.start && sample.scale === 'street';
      assert.equal(local.length > 0, !!expected, JSON.stringify(sample));
      const cold = planOf(known, view, WINDOW);
      const asked = cold.needs
        .map((need) => {
          assert.ok('stays' in need);
          return need.stays;
        })
        .sort();
      assert.deepEqual(asked, local);
      return {
        ...sample,
        dependencies: total(names),
        breakdown,
        missingStays: total(asked),
        reached: stays.map(({ reached }) => reached),
        local,
      };
    }),
  );
  withheld.clear();
  for (const { view, plan } of plans.reverse()) assert.deepEqual(planOf(known, view, WINDOW), plan);
  const owner = new Map<string, string>();
  for (const { place, local } of rows) {
    for (const page of local) {
      assert.equal(owner.get(page) ?? place, place, 'Two cities asked for the same page of stays');
      owner.set(page, place);
    }
  }
  return { included, shelf: total(shelf.names()), rows };
}

const none = await measure([]);
const one = await measure(['nyc']);
const all = await measure(cities.map(({ place }) => place));
const nyc = ({ rows }: typeof all) => rows.filter(({ place }) => place === 'nyc').map(({ local }) => local);
assert.deepEqual(nyc(one), nyc(all));
const reached = (city: string, at: number) =>
  all.rows.find(({ place, year }) => place === city && year === at)?.reached;
assert.notDeepEqual(reached('nyc', 1949), reached('nyc', 1950));
assert.notDeepEqual(reached('london', 1939), reached('london', 1945));
assert.notDeepEqual(reached('london', 1945), reached('london', 1960));
assert.notDeepEqual(reached('rome', -101), reached('rome', -100));

console.log(
  JSON.stringify(
    {
      window: WINDOW,
      method:
        'Synthetic districts, widths in metres, years at their recipe midpoint. Dependencies count distinct packed pages on the shelf for a complete plan. Missing stays count requests with only object pages withheld. No network, rendering or timing.',
      checks:
        'No faults or warm misses. Local stays only at street scale during district life. NYC stays unchanged by other cities. Restoring pages and reversing view order reproduced each plan.',
      cases: [none, one, all],
    },
    null,
    2,
  ),
);
