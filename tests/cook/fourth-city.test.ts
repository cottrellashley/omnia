import { join } from 'node:path';
import { beforeAll, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { filesIn } from '../../cook/command/recipes.ts';
import { expandedRecipes } from '../../cook/modules/expand.ts';
import { faultsIn } from '../../cook/prove.ts';
import { findByName } from '../../engine/brain/find.ts';
import { madeOfAt } from '../../engine/brain/made-of.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known, StaysHeld } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { sortOfCrowd } from '../../kit/looks/crowds.ts';
import { heldStays, knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { filesOf, materialsOf, worldIn } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, fileOf } from './cooked.ts';
import { opened } from './loader.ts';
import { type Told, toldBy } from './stays.ts';

const harbour = 'block:test-harbour/centre/district';
const fair = 'block:test-harbour/history/fair';
const quay: Pair = [-10, 29];
const extra = materialsOf(
  'block:one/made-up',
  ...'glass cloth skin hair leather rubber stone wood leaf gravel asphalt'.split(' '),
);

/** Expand one set of files so the new district must reuse the existing palette. */
async function release(withHarbour: boolean, previous?: Cooked) {
  const folders = withHarbour ? ['cities', 'fourth'] : ['cities'];
  const files = folders.flatMap((folder) => filesIn(join(import.meta.dirname, folder), /\.json$/));
  const world = coarser(worldIn([...filesOf('one'), extra, ...expandedRecipes(files)]), 16);
  const whole = await cooked(world, undefined, previous);
  expect(await faultsIn(world, whole.shelf)).toEqual([]);
  const known = await knownFrom(whole);
  const calendar = calendarOf(world.release.calendar).value;
  if (!calendar) throw new Error('Missing teaching calendar.');
  const date = (year: number) => {
    const value = readGivenDate(year, calendar).value;
    if (!value) throw new Error('Missing test date.');
    return value.date;
  };
  const first = world.release.firstView;
  const plan = (ground: Pair, date: ExactDate, width = 250, from = known) =>
    planOf(from, { ...first, angles: { ...first.angles, ground }, width, date }, WINDOW);
  return { whole, known, date, plan };
}

type Release = Awaited<ReturnType<typeof release>>;
let before: Release;
let added: Release;
let removed: Release;
beforeAll(async () => {
  before = await release(false);
  added = await release(true, before.whole);
  removed = await release(false, added.whole);
});

test('the quay is over land on the teaching globe, including when the lot is vacant', () => {
  const body = before.known.outside('block:one/home');
  if (!body) throw new Error('No globe under the survey.');
  for (const year of [1800, 1949, 1955, 1965, 2000, 2026]) {
    const ground = madeOfAt(before.known, body, quay, before.date(year));
    expect(ground.missing).toEqual([]);
    expect(ground.of?.material).toBe('rock');
  }
});

test('the fourth folder adds a searchable moment in a vacant plot and leaves no district or event after removal', async () => {
  for (const { whole, known, date, plan } of [before, added, removed]) {
    const installed = whole === added.whole;
    const found = findByName(known, 'quay fair').found;
    const [times] = await entriesAt(whole.directory, { holds: 'times', piece: 0 });
    expect(times?.entries.some(({ id }) => id === fair)).toBe(installed);
    expect(!!whole.block.ground(harbour)).toBe(installed);
    if (installed) {
      expect(found).toMatchObject([
        {
          name: 'Test Harbour quay fair (made up)',
          of: { happening: fair, from: date(1955), place: { on: 'block:one/home', at: quay, width: 250 } },
        },
      ]);
    } else {
      expect(found).toEqual([]);
      expect(known.thing(harbour)).toBe('none');
      expect(plan(quay, date(1970)).stays).toEqual([]);
    }
  }
  const original = before.whole.shelf;
  const restored = removed.whole.shelf;
  expect(restored.names().toSorted()).toEqual(original.names().toSorted());
  for (const key of original.names()) {
    expect(Buffer.from(fileOf(restored, key)).equals(fileOf(original, key)), key).toBe(true);
  }
});

test('all three original districts keep their records, camera, geometry and local page keys', () => {
  for (const [city, ground, years] of [
    ['nyc', [-74, 40], [1949, 1950, 2026]],
    ['london', [0, 51], [1939, 1945, 1960, 2000]],
    ['rome', [12, 42], [-101, -100, 2026]],
  ] as const) {
    const id = `block:test-${city}/centre/district`;
    const records = ({ whole: { block, world } }: Release) => [
      block.thing(id),
      block.ground(id),
      world.happenings.find((e) => e.id === `block:test-${city}/history/visit`),
    ];
    expect(records(before)).not.toContain(undefined);
    for (const current of [added, removed]) expect(records(current)).toEqual(records(before));
    for (const year of years) {
      // The shared parent pages are repacked. Compare all the drawing inputs, including local stays.
      const scene = ({ plan, date }: Release) => {
        const { restsOn, ...drawn } = plan(ground, date(year));
        expect(drawn.needs).toEqual([]);
        expect(drawn.stays.length).toBeGreaterThan(0);
        return { drawn, directory: restsOn.directory };
      };
      expect(scene(added)).toEqual(scene(before));
      expect(scene(removed)).toEqual(scene(before));
    }
  }
});

type Loaded = StaysHeld & { readonly rows: readonly Told[] };

/** Read active rows in the same packed pages the renderer sees, before projection and occlusion. */
function activity(plan: Plan, loaded: ReadonlyMap<PageName, Loaded>) {
  const heights: number[] = [];
  const traffic: string[] = [];
  for (const { pages, shortest } of plan.stays) {
    for (const { page, reached, least, sunk } of pages) {
      if (sunk >= 1) continue;
      const held = loaded.get(page);
      if (!held) throw new Error('Missing a requested detail page.');
      for (const [i, { start, end, size, lasts, number }] of held.rows.entries()) {
        if (reached < start || reached >= end || size < least || lasts < shortest) continue;
        const shape = held.shapeOf(i);
        if (shape && 'crowd' in shape) traffic.push(sortOfCrowd(number & 255)?.name ?? 'unknown');
        if (shape && 'building' in shape) {
          // Measure the walls from the ground. Rooftop machinery can be higher.
          const walls = shape.building.faces.filter(({ corners }) => corners.some(([, , up]) => up <= 0));
          heights.push(Math.max(...walls.flatMap(({ corners }) => corners.map(([, , up]) => up))));
        }
      }
    }
  }
  return { heights, traffic };
}

test('direct arrivals and a rewind agree through demolition, a vacant decade and the last traffic', async () => {
  const { known, date, plan, whole } = added;
  // Leave the directory and map in memory. Only stays explicitly requested by a plan can come in.
  const loaded = new Map<PageName, Loaded>();
  const cold: Known = {
    ...known,
    stays: (key) => loaded.get(key),
    isHeld: (key) => (known.stays(key) ? loaded.has(key) : known.isHeld(key)),
  };
  for (const [place, width] of [
    [quay, 50_000],
    [quay, 22_000_000],
    [[110, -30], 250],
  ] as const) {
    const far = plan(place, date(1970), width, cold);
    expect(far.needs).toEqual([]);
    expect(far.stays).toEqual([]);
  }
  const old = [9.75];
  const loft = [26.25];
  const cars = ['car or cab', 'car or cab'];
  const visits = [
    [rightBefore(date(1925)), old, []],
    [date(1925), old, cars],
    [rightBefore(date(1950)), old, cars],
    [date(1950), [], cars],
    [date(1955), [], cars],
    [rightBefore(date(1960)), [], cars],
    [date(1960), loft, cars],
    [rightBefore(date(1995)), loft, cars],
    [date(1995), loft, []],
  ] as const;
  const arrive = async (when: ExactDate, direct: boolean) => {
    if (direct) loaded.clear();
    const expected = plan(quay, when);
    expect(expected.needs).toEqual([]);
    const first = plan(quay, when, 250, cold);
    if (direct) {
      expect(first.stays).toEqual([]);
      expect(first.needs.length).toBeGreaterThan(0);
    }
    for (const need of first.needs) {
      if (!('stays' in need)) throw new Error('Only stays should be missing.');
      const page = await opened(whole.shelf, need.stays);
      if (!('stays' in page)) throw new Error('Expected a page of stays.');
      loaded.set(need.stays, { ...heldStays(page), rows: toldBy(page.header, page.stays) });
    }
    if (direct)
      expect([...loaded.keys()].sort()).toEqual(
        expected.stays.flatMap((s) => s.pages.map((p) => p.page)).sort(),
      );
    const arrived = plan(quay, when, 250, cold);
    expect(arrived).toEqual(expected);
    return activity(arrived, loaded);
  };
  for (const [when, heights, traffic] of visits) {
    expect(await arrive(when, true)).toEqual({ heights, traffic });
  }
  for (const [when, heights, traffic] of visits.toReversed()) {
    expect(await arrive(when, false)).toEqual({ heights, traffic });
  }
});
