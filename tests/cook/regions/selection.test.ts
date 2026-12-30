import { expect, test } from 'vitest';
import type { Child, HeadingOutside } from '../../../contract/outside.ts';
import type { Pair } from '../../../contract/places.ts';
import { HEADING_HOLDS, HEADINGS_MEET } from '../../../contract/tilt.ts';
import { type ExactDate, rightBefore } from '../../../contract/time/dates.ts';
import { isThere } from '../../../contract/time/life.ts';
import { blockOf } from '../../../cook/block.ts';
import { outsideOf } from '../../../cook/outside/outside.ts';
import { HOME, read } from './fixtures.ts';
import { type Archive, pack, reader, zip } from './pack.ts';
import { type Area, nearby } from './selection.ts';

const original = outsideOf(blockOf(read('district', 1)), 'block:fixture-0/part/district');
const date = (day: number): ExactDate => ({ day, nanoseconds: 123 });
const area: Area = { centre: [0, 0], radius: 6_371_000, within: 0, date: date(20) };

/** Static districts. Heights with a timeline stay on the ordinary path. */
function district(index: number, at: Pair, from = 10, until?: number, reach = 200): Child {
  if (!original.ground) throw new Error('No district in the teaching world.');
  const { heights: _, ...ground } = original.ground;
  const boundary = (day: number) => ({ ...original.life.start, date: date(day) });
  return {
    outside: {
      ...original,
      id: `block:district-${index}`,
      place: { ground: at, height: -3, plate: 'none' },
      reach,
      life: { start: boundary(from), ...(until !== undefined && { end: boundary(until) }) },
      ground: { ...ground, heading: index % 360, highest: 17 },
    },
    looks: [],
  };
}

async function ready(index: Archive) {
  const { cache, load } = reader(index);
  await Promise.all([...index.files.keys()].map(load));
  return (query: Area) => nearby(index.root, cache, query);
}

const ids = (rows: readonly Child[] | undefined) => rows?.map(({ outside }) => outside.id);

test('neighbours meet across the antimeridian, both poles, a cube edge and a cube corner', async () => {
  for (const [a, b] of [
    [
      [180, 0],
      [-180, 0],
    ],
    [
      [0, 90],
      [135, 90],
    ],
    [
      [0, -90],
      [135, -90],
    ],
    [
      [179.9995, 0],
      [-179.9995, 0],
    ],
    [
      [90, 89.9995],
      [-90, 89.9995],
    ],
    [
      [90, -89.9995],
      [-90, -89.9995],
    ],
    [
      [44.9995, 0],
      [45.0005, 0],
    ],
    [
      [44.9995, 35.2644],
      [45.0005, 35.2644],
    ],
  ] as const) {
    const children = [district(1, a), district(2, b)];
    const index = await pack(HOME, children);
    if (a[0] === 44.9995) expect(index.root.groups).toHaveLength(2);
    const select = await ready(index);
    for (const centre of [a, b]) expect(ids(select({ ...area, centre }).children)).toEqual(ids(children));
  }
});

test('a protruding edge can enter before its centre, including relief and a negative base', async () => {
  // At the equator 0.01 degrees is 1,111.95 m. Its reach is 1,000 + 17 + 3 metres.
  const near = district(1, [0.01, 0], 10, undefined, 1000);
  const select = await ready(await pack(HOME, [near]));
  expect(select({ ...area, within: 91 }).children).toEqual([]);
  expect(ids(select({ ...area, within: 92 }).children)).toEqual(ids([near]));
});

test('a shared instant belongs to the successor only, but headings ignore life and use their own range', async () => {
  const previous = district(1, [0, 0], 10, 20);
  const next = district(2, [0, 0], 20, 30);
  const neighbour = district(3, [0.01, 0], 40, 50);
  const index = await pack(HOME, [next, neighbour, previous]);
  const select = await ready(index);
  const visits = [
    [rightBefore(date(10)), []],
    [date(10), [previous]],
    [rightBefore(date(20)), [previous]],
    [date(20), [next]],
    [rightBefore(date(30)), [next]],
    [date(30), []],
    [date(50), []],
  ] as const;
  for (const [at, expected] of [...visits, ...visits.toReversed()]) {
    const view = { ...area, date: at };
    const answer = select({ ...view, headingAtWidth: 140 });
    expect(ids(answer.children)).toEqual(ids(expected));
    expect(answer.headings?.map((h) => h.heading)).toEqual([1, 2, 3]);
    expect(select({ ...view, headingAtWidth: 130 }).headings?.map((h) => h.heading)).toEqual([1, 2]);
    expect(select(view).headings).toEqual([]);
  }
  const cold = reader(index).cache;
  const before = { ...area, date: rightBefore(date(10)) };
  expect(nearby(index.root, cold, before)).toMatchObject({
    complete: true,
    held: [],
    missing: [],
    visited: 0,
  });
  expect(nearby(index.root, cold, { ...before, headingAtWidth: 140 }).complete).toBe(false);
});

function waiting(answer: ReturnType<typeof nearby>) {
  expect(answer.missing.length).toBeGreaterThan(0);
  expect(answer.complete).toBe(false);
  expect(answer.children).toBeUndefined();
  expect(answer.headings).toBeUndefined();
}

test('32 coincident records take one request round, while 33 take two without losing an identity', async () => {
  for (const count of [32, 33]) {
    const children = Array.from({ length: count }, (_, i) => district(i, [0, 0]));
    const index = await pack(HOME, children.toReversed());
    const { cache, load } = reader(index);
    const query = () => nearby(index.root, cache, area);
    const first = query();
    waiting(first);
    expect(first.missing).toHaveLength(1);
    await Promise.all(first.missing.map(load));
    if (count > 32) {
      const second = query();
      waiting(second);
      expect(second.missing).toHaveLength(2);
      await Promise.all(second.missing.map(load));
    }
    expect(query().complete).toBe(true);
    expect(ids(query().children)).toEqual(ids(children)?.sort());
    expect(query().missing).toEqual([]);
  }
});

test('a late direct page, interior page or leaf cannot publish half a selection', async () => {
  // Split one face twice while its neighbour still fits in one direct page.
  const many = Array.from({ length: 80 }, (_, i) => district(i, [44.95 + i * 0.0005, 0]));
  const all = [...many, district(80, [45.01, 0])];
  const index = await pack(HOME, all);
  const backwards = await pack(HOME, all.toReversed());
  expect(index.header).toEqual(backwards.header);
  expect(index.files).toEqual(backwards.files);
  const direct = index.root.groups.find((group) => group.direct);
  const branch = index.root.groups.find((group) => !group.direct);
  if (!direct || !branch) throw new Error('Expected two kinds of page.');
  const view: Area = { ...area, centre: [45, 0], within: 10_000, headingAtWidth: 2000 };
  const { cache, load, evict } = reader(index);
  const query = () => nearby(index.root, cache, view);
  waiting(query());
  expect(query().missing.toSorted()).toEqual([direct.page, branch.page].sort());
  await load(branch.page);
  const leaves = query().missing.filter((page) => page !== direct.page);
  expect(leaves).toHaveLength(4);
  for (const page of leaves.toReversed()) {
    await load(page);
    waiting(query());
    expect(cache.leaves(page)?.length).toBeLessThanOrEqual(32);
  }
  await load(direct.page);
  const warm = query();
  expect(warm.complete).toBe(true);
  expect(ids(warm.children)).toEqual(ids(all)?.sort());
  expect(warm.headings).toHaveLength(all.length);
  for (const page of [branch.page, ...leaves, direct.page]) {
    evict(page);
    waiting(query());
    expect(query().missing).toEqual([page]);
    await load(page);
    expect(query()).toEqual(warm);
  }
});

test('a damaged directory or leaf stays missing until a valid page replaces it', async () => {
  const index = await pack(
    HOME,
    Array.from({ length: 33 }, (_, i) => district(i, [0, 0])),
  );
  const { cache, load } = reader(index);
  const query = () => nearby(index.root, cache, area);
  for (const isBranch of [true, false]) {
    const [page] = query().missing;
    if (!page) throw new Error('Expected a missing page.');
    expect(index.branches.has(page)).toBe(isBranch);
    const file = index.files.get(page);
    if (!file) throw new Error('Missing fixture file.');
    index.files.delete(page);
    await expect(load(page)).rejects.toThrow(/Missing/);
    index.files.set(page, zip(new Uint8Array([1, 2, 3])));
    await expect(load(page)).rejects.toThrow(/Damaged/);
    waiting(query());
    expect(query().missing).toContain(page);
    index.files.set(page, file);
    await load(page);
  }
  await Promise.all(query().missing.map(load));
  expect(query().children).toHaveLength(33);
});

test('duplicate identities are rejected even across the ordinary and indexed paths', async () => {
  const child = district(1, [0, 0]);
  const moving = { ...child, outside: { ...child.outside, place: { ground: area.centre, plate: 'mobile' } } };
  await expect(pack(HOME, [child, district(1, [179, 0])])).rejects.toThrow(/Duplicate/);
  await expect(pack(HOME, [moving, child])).rejects.toThrow(/Duplicate/);
  const nested = district(2, [0, 0]);
  const finite = district(3, [0, 0], 10, 20);
  if (!finite.outside.ground) throw new Error('Expected a district.');
  const heights = { coarsest: 0, finest: 1, lowest: 0, highest: 5 };
  const ordinary = [
    moving,
    { ...nested, outside: { ...nested.outside, inside: 'inside' } },
    { ...finite, outside: { ...finite.outside, ground: { ...finite.outside.ground, heights } } },
  ];
  const index = await pack(HOME, ordinary);
  expect(index.ordinary).toEqual(ordinary);
  expect(index.root.groups).toEqual([]);
});

/** Independent brute-force chord distances from the haversine, without cube faces or bounding boxes. */
function sweep(children: readonly Child[], query: Area) {
  const visible: string[] = [];
  const headings: HeadingOutside[] = [];
  const radians = Math.PI / 180;
  const [x, y] = query.centre;
  for (const { outside } of children.toSorted((a, b) =>
    a.outside.id < b.outside.id ? -1 : a.outside.id === b.outside.id ? 0 : 1,
  )) {
    const { place, ground, reach, life, id } = outside;
    if (!place || !('ground' in place) || !ground) throw new Error('Expected a static district.');
    const [lon, lat] = place.ground;
    const h =
      Math.sin(((lat - y) * radians) / 2) ** 2 +
      Math.cos(y * radians) * Math.cos(lat * radians) * Math.sin(((lon - x) * radians) / 2) ** 2;
    const { across, highest, heading } = ground;
    const gap =
      2 * query.radius * Math.sqrt(h) -
      Math.max(across / 2, reach ?? 0) -
      Math.abs(place.height ?? 0) -
      Math.max(0, highest);
    if (gap <= query.within && isThere(query.date, life)) visible.push(id);
    if (
      query.headingAtWidth !== undefined &&
      gap <= (HEADING_HOLDS.goneAt + HEADINGS_MEET) * query.headingAtWidth
    )
      headings.push({ place: place.ground, plate: 'none', across, highest, heading });
  }
  return { visible, headings };
}

test('a full sweep agrees on all six faces with overlapping, open and disjoint lifetimes', async () => {
  const centres: Pair[] = [
    [-180, 0],
    [-90, 0],
    [0, 0],
    [90, 0],
    [0, 89.9],
    [0, -89.9],
  ];
  const children = centres.flatMap(([x, y], face) =>
    Array.from({ length: 45 }, (_, i) =>
      district(
        45 * face + i,
        [x + i * 0.007, y + (i % 7) * 0.001],
        i % 15,
        i % 3 === 0 ? undefined : (i % 15) + 5,
        i % 2 ? 100 : 800,
      ),
    ),
  );
  const index = await pack(HOME, children.toReversed());
  expect(index.branches.size).toBe(6);
  const select = await ready(index);
  for (const centre of centres) {
    for (const day of [0, 1, 5, 9, 14, 19, 25]) {
      for (const within of [0, 1200, 13_000, 22_000_000]) {
        const view = { ...area, centre, date: date(day), within, headingAtWidth: 320 };
        const answer = select(view);
        const expected = sweep(children, view);
        expect(answer.complete).toBe(true);
        expect(ids(answer.children)).toEqual(expected.visible);
        expect(answer.headings).toEqual(expected.headings);
      }
    }
  }
});
