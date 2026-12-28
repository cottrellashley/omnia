import { beforeAll, describe, expect, test } from 'vitest';
import {
  FACES_A_PAGE,
  type LivesEntry,
  levelOfStay,
  SHAPES_A_PAGE,
  STAYS_A_PAGE,
  type Stays,
  type StaysPage,
} from '../../contract/lives.ts';
import type { PageLink, StaysHeader } from '../../contract/pages.ts';
import { type Direction, FACES, pixelAt, type Tile } from '../../contract/tiles.ts';
import { addSpan, compareDates, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { notchAt } from '../../contract/time/notches.ts';
import { livesOn } from '../../cook/lives/lives.ts';
import type { Standing, Stands } from '../../cook/lives/standing.ts';
import { faultsIn } from '../../cook/prove.ts';
import { randomWholes } from '../random.ts';
import { type Cooked, cooked, copyOf, entriesAt, smallWorld } from './cooked.ts';
import { opened, staysNamed } from './loader.ts';
import { namesOn } from './names.ts';
import { type CookedLives, cookedLives, type Told, toldBy } from './stays.ts';
import { dateOf, type InTown, RADIUS, TOWN_RELEASE, townCarried, townsfolk } from './town.ts';

const whole = randomWholes(1_818n);

/** The place under a direction as shares of its face, worked out with the angles that the machine itself has. */
function shareOf(way: Direction): Pick<Told, 'face' | 'across' | 'up'> {
  const along = (side: Direction) => way[0] * side[0] + way[1] * side[1] + way[2] * side[2];
  const toward = FACES.map(({ middle }) => along(middle));
  const face = toward.indexOf(Math.max(...toward));
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const share = (side: Direction) => Math.atan2(along(side), along(middle)) / (Math.PI / 2) + 0.5;
  return { face, across: share(right), up: share(up) };
}

/** Another place on the ball, as far from the first as something of this size may lean over. */
function besides(way: Direction, size: number): Direction {
  const angle = (whole(0, 3_600) / 1_800) * Math.PI;
  const far = (whole(0, 1_000) / 1_000) * 1.99 * (size / RADIUS);
  // Any two directions at right angles to the way will do.
  const aside = withLength(crossed(way, Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const above = crossed(way, aside);
  return withLength(
    [0, 1, 2].map((axis) => {
      const [out, x, y] = [way[axis], aside[axis], above[axis]] as [number, number, number];
      return out + far * (Math.cos(angle) * x + Math.sin(angle) * y);
    }) as [number, number, number],
  );
}

function withLength([x, y, z]: Direction): Direction {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function tileAt({ face, across, up }: Pick<Told, 'face' | 'across' | 'up'>, level: number): Tile {
  // What lies on the last line of a face lies in its last tile.
  const along = (share: number) => Math.min(2 ** level - 1, Math.floor(share * 2 ** level));
  return { face, level, x: along(across), y: along(up) };
}

function isIn({ face, level, x, y }: Tile, place: Pick<Told, 'face' | 'across' | 'up'>): boolean {
  const tiles = 2 ** level;
  return place.face === face && Math.floor(place.across * tiles) === x && Math.floor(place.up * tiles) === y;
}

describe('the town', { timeout: 60_000 }, () => {
  let town: readonly InTown[];
  let onShelf: CookedLives;
  let pages: ReadonlyMap<
    string,
    { readonly header: StaysHeader; readonly stays: Stays; readonly told: readonly Told[] }
  >;

  beforeAll(async () => {
    town = townsfolk();
    onShelf = await cookedLives(town);
    const open = await Promise.all(
      onShelf.pages.map(async ({ name }) => {
        const page = await opened(onShelf.shelf, name);
        if (!('stays' in page)) throw new Error('This is no page of stays.');
        return [name, { ...page, told: toldBy(page.header, page.stays) }] as const;
      }),
    );
    pages = new Map(open);
  });

  test('is found from beside it as well, by whoever looks at the ground that it leans over', async () => {
    for (let round = 0; round < 2_000; round += 1) {
      const one = town[whole(0, town.length)] as InTown;
      const tile = tileAt(shareOf(besides(one.way, one.size)), levelOfStay(RADIUS, one.size) + whole(0, 6));
      const there = await thereIn(tile, one.life.start.date);
      expect(there.map(({ number }) => number)).toContain(one.number);
    }
  });

  /** Everybody that the pages for a tile have there on a date. */
  async function thereIn(tile: Tile, date: ExactDate): Promise<Told[]> {
    const lives = { of: 'block:town/ball', ...onShelf.outside };
    const named = await staysNamed(onShelf.read, lives, tile, date);
    return named.flatMap(({ page }) => {
      const { stays, told } = pages.get(page) as { stays: Stays; told: readonly Told[] };
      const reached = notchAt(stays.dates, date);
      return told.filter(({ start, end }) => start <= reached && reached < end);
    });
  }

  test('is found again, on any date and in any tile, by whoever reads the directory', async () => {
    const places = town.map(({ way }) => shareOf(way));
    const sizes = Float64Array.from(town, ({ size }) => size);
    const isThere = (number: number, date: ExactDate) => {
      const { start, end } = (town[number] as InTown).life;
      return compareDates(start.date, date) <= 0 && (!end || compareDates(date, end.date) < 0);
    };
    let found = 0;
    for (let round = 0; round < 300; round += 1) {
      const level = whole(onShelf.outside.coarsest - 2, onShelf.outside.finest + 3);
      const tile = tileAt(places[whole(0, town.length)] as Told, level);
      const { life } = town[whole(0, town.length)] as InTown;
      // The very instant at which something comes or goes, one nanosecond before it, and one after.
      const at = whole(0, 2) === 0 ? (life.end?.date ?? TOWN_RELEASE.present) : life.start.date;
      const near = addSpan(at, spanOf(BigInt(whole(-1, 2))));
      // No view goes beyond the present.
      const date = compareDates(near, TOWN_RELEASE.present) > 0 ? TOWN_RELEASE.present : near;
      // What is kept under tiles of this level or of a coarser one is larger than a pixel of the next finer level.
      const least = pixelAt(RADIUS, level + 1);
      const expected = [...sizes.keys()].filter((number) => {
        return (
          (sizes[number] as number) > least && isIn(tile, places[number] as Told) && isThere(number, date)
        );
      });
      const there = await thereIn(tile, date);
      const inTile = there.filter((one) => (sizes[one.number] as number) > least && isIn(tile, one));
      expect(inTile.map(({ number }) => number).sort((a, b) => a - b)).toEqual(expected);
      expect(there.every(({ number }) => isThere(number, date))).toBe(true);
      found += expected.length;
    }
    expect(found).toBeGreaterThan(10_000);
  });

  test('has no page that is too full, and nobody in more than three', () => {
    const copies = new Uint8Array(town.length);
    for (const { header, told } of pages.values()) {
      expect(header.entries).toBeLessThanOrEqual(STAYS_A_PAGE);
      // Whoever joins the shapes of the town puts a byte before each.
      expect(header.shapes).toBeLessThanOrEqual(SHAPES_A_PAGE + header.entries);
      const faces = told.reduce((sum, { number }) => sum + (town[number]?.shape?.faces ?? 0), 0);
      expect(faces).toBeLessThanOrEqual(FACES_A_PAGE);
      for (const { number } of told) copies[number] = (copies[number] as number) + 1;
    }
    expect(copies.every((many) => many >= 1 && many <= 3)).toBe(true);
    expect(copies.reduce((sum, many) => sum + many, 0) / town.length).toBeLessThan(1.5);
    for (const { entries } of onShelf.directory) {
      const [entry] = entries as readonly LivesEntry[];
      expect(entry?.pages.length).toBeLessThanOrEqual(256);
    }
  });

  test('says the same of whoever lies in two pages, in both of them', () => {
    const known = new Map<number, unknown>();
    for (const { header, told } of pages.values()) {
      // Each page counts along its own dates, and has a list of models of its own.
      for (const { start: _, end: __, began: ___, model, ...one } of told) {
        const same = { ...one, model: header.models[model] };
        if (known.has(one.number)) expect(same).toEqual(known.get(one.number));
        known.set(one.number, same);
      }
    }
    expect(known.size).toBe(town.length);
  });

  test('stands where the recipe says, turned as it says', () => {
    for (const { header, told } of pages.values()) {
      const one = told[whole(0, told.length)] as Told;
      const { way, facing, size, height } = town[one.number] as InTown;
      const { face, across, up } = one;
      expect(face).toBe(shareOf(way).face);
      const at = directionAt(face, across, up);
      const off = Math.hypot(...at.map((along, axis) => along - (way[axis] as number)));
      expect(off * RADIUS).toBeLessThan(size / 1_000);
      expect(Math.abs(one.height - height)).toBeLessThanOrEqual(1 / 1_024);
      // Upward in the tile is a little further up on the face, and to the right of that is the turn.
      const further = directionAt(face, across, up + 1e-7);
      const ahead = further.map((along, axis) => (along - (at[axis] as number)) * 1e7) as [
        number,
        number,
        number,
      ];
      const angle = (one.turn / 65_536) * 2 * Math.PI;
      const right = crossed(ahead, at);
      const faces = ahead.map(
        (along, axis) => Math.cos(angle) * along + Math.sin(angle) * (right[axis] as number),
      );
      const [toward, long] = [
        faces.reduce((sum, along, axis) => sum + along * (facing[axis] as number), 0),
        Math.hypot(...faces),
      ];
      expect(toward / long).toBeGreaterThan(1 - 1e-7);
      expect(header.plate).toBe('none');
    }
  });

  test('gets the same names on every machine', async () => {
    await expect(namesOn(onShelf.shelf)).toMatchFileSnapshot('names/town.txt');
  });
});

function directionAt(face: number, across: number, up: number): Direction {
  const { middle, right, up: top } = FACES[face] as (typeof FACES)[number];
  const [u, v] = [Math.tan((across - 0.5) * (Math.PI / 2)), Math.tan((up - 0.5) * (Math.PI / 2))];
  const [x, y, z] = [0, 1, 2].map((axis) => {
    return (middle[axis] as number) + u * (right[axis] as number) + v * (top[axis] as number);
  }) as [number, number, number];
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function crossed(a: Direction, b: Direction): Direction {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

describe('where faces of the cube meet', { timeout: 60_000 }, () => {
  test('everybody is found from the other face too', async () => {
    const corners: readonly Direction[] = [
      [1, 1, 0],
      [1, 0, -1],
      [1, 1, 1],
      [-1, 1, 1],
    ];
    const standing = townsfolk(3_000)
      .slice(0, 400)
      .map((one, at): Standing => {
        const corner = withLength(corners[at % corners.length] as Direction);
        return { ...one, size: 2 ** (whole(0, 1_200) / 100), way: besides(corner, whole(0, 2) * 4_000) };
      });
    const { outside, pages, shelf, read } = await cookedLives(standing);
    const numbers = new Map<string, readonly number[]>();
    for (const { name } of pages) {
      const page = await opened(shelf, name);
      if ('stays' in page)
        numbers.set(
          name,
          toldBy(page.header, page.stays).map((told) => told.number),
        );
    }
    const lives = { of: 'block:town/ball', ...outside };
    let across = 0;
    for (const [number, { way, size, life }] of standing.entries()) {
      for (let round = 0; round < 20; round += 1) {
        const at = shareOf(besides(way, size));
        const tile = tileAt(at, levelOfStay(RADIUS, size) + whole(0, 4));
        const named = await staysNamed(read, lives, tile, life.start.date);
        expect(named.flatMap(({ page }) => numbers.get(page))).toContain(number);
        if (at.face !== shareOf(way).face) across += 1;
      }
    }
    expect(across).toBeGreaterThan(200);
  });
});

const doubt = spanOf(0n);

/** The five bytes that tell a test the number of a stay. */
const numbered = (number: number) => Uint8Array.of(number, 0, 0, 0, 0);

/** Cooks a few that stand somewhere, and tells of them in the order of their numbers, each with its dates. */
async function toldOf(standing: readonly Standing[]) {
  const { shelf, pages, directory } = await cookedLives(standing);
  const all = await Promise.all(
    pages.map(async ({ name }) => {
      const page = await opened(shelf, name);
      if (!('stays' in page)) throw new Error('This is no page of stays.');
      const { header, stays } = page;
      return toldBy(header, stays).map((one) => {
        return { ...one, header, dates: [stays.dates[one.start], stays.dates[one.end]] };
      });
    }),
  );
  return { told: all.flat().sort((a, b) => a.number - b.number), directory };
}

/** All that a directory says of pages of stays. */
function named(directory: CookedLives['directory']): readonly StaysPage[] {
  return directory.flatMap(({ entries }) => (entries as readonly LivesEntry[]).flatMap(({ pages }) => pages));
}

describe('a smaller town', { timeout: 60_000 }, () => {
  const town = townsfolk(6_000);
  const namesOf = async (standing: readonly Standing[]) => {
    return (await livesOn(townCarried(standing), TOWN_RELEASE))?.pages.map(({ name }) => name) ?? [];
  };

  test('gets the same pages in whatever order its recipes stand', async () => {
    const shuffled = town
      .map((one) => ({ one, at: whole(0, 1_000_000) }))
      .sort((a, b) => a.at - b.at)
      .map(({ one }) => one);
    expect((await namesOf(shuffled)).sort()).toEqual((await namesOf(town)).sort());
  });

  test('keeps the names of nearly all its pages when one more comes', async () => {
    const before = await namesOf(town);
    const others = townsfolk(6_000, 7n);
    for (let round = 0; round < 20; round += 1) {
      const after = new Set(await namesOf([...town, others[whole(0, others.length)] as InTown]));
      expect(before.filter((name) => !after.has(name)).length).toBeLessThanOrEqual(3);
    }
  });

  test('keeps what a tree has by chance, and how long it lasts, while the tree is told in eight steps', async () => {
    const [{ model, ...one }] = town.filter(({ life }) => life.end) as [InTown];
    const grown = (at: number) => ({
      date: addSpan(dateOf(1_200), { days: 1_800 * at, nanoseconds: 0 }),
      doubt,
    });
    const whole = { start: grown(0), end: grown(8) };
    const steps = Array.from({ length: 8 }, (_, step): Standing => {
      const life = { start: grown(step), end: grown(step + 1) };
      return { ...one, model: model as PageLink, life, whole, size: 2 + 1.5 * step, own: numbered(step) };
    });
    const { told, directory } = await toldOf(steps);
    expect(new Set(told.map(({ chance }) => chance)).size).toBe(1);
    expect(new Set(told.map(({ lasts }) => lasts))).toEqual(new Set([Math.fround(8 * 1_800 * 86_400)]));
    // Each comes and goes at its own time.
    expect(told.map(({ dates }) => dates)).toEqual(
      steps.map(({ life }) => [life.start.date, life.end?.date]),
    );
    for (const { longest } of named(directory)) expect(longest).toEqual({ days: 8 * 1_800, nanoseconds: 0 });
    // A tree that stands still is there for good in every step that it has gone through.
    const still = await toldOf(steps.map((step) => ({ ...step, whole: { start: grown(0) } })));
    expect(still.told.every(({ lasts }) => lasts > 1e30)).toBe(true);
    for (const page of named(still.directory)) expect(page).not.toHaveProperty('longest');
  });

  test('says of whoever is a thing of the tree which one, in each page that holds it, and of nobody else', async () => {
    const things = new Map([
      [7, 'block:town/temple'],
      [640, 'block:town/well'],
      [5_999, 'block:town/oak'],
    ]);
    const withThings = town.map((one) => {
      const id = things.get(one.number);
      return id ? { ...one, id } : one;
    });
    const { shelf, pages } = await cookedLives(withThings);
    const without = new Set(await namesOf(town));
    const found = new Set<number>();
    for (const { name } of pages) {
      const page = await opened(shelf, name);
      if (!('stays' in page)) throw new Error('This is no page of stays.');
      const { header, stays } = page;
      const said = toldBy(header, stays).flatMap(({ number }, row) => {
        const id = things.get(number);
        if (id) found.add(number);
        return id ? [{ row, id }] : [];
      });
      // A page with none of them is the very page that it was.
      if (said.length === 0) expect(without).toContain(name);
      expect(header.things ?? []).toEqual(said);
    }
    expect(found.size).toBe(things.size);
  });

  test('is not cooked where a page could not hold it, and the message says why', async () => {
    const [one] = town as readonly [InTown];
    const { model: _, ...rest } = one;
    const shape = { bytes: new Uint8Array(70_000), faces: 12 };
    await expect(namesOf([{ ...rest, shape }])).rejects.toThrow(
      'Something on "block:town/ball" has a shape of 70000 bytes with 12 faces. A page holds 65536 bytes and 8192 faces. Make it simpler, or cut it in two.',
    );
    await expect(namesOf([{ ...one, height: 40_000 }, one])).rejects.toThrow(
      'The ground on "block:town/ball" rises by',
    );
    await expect(namesOf(Array.from({ length: 600 }, () => one))).rejects.toThrow(
      '600 things stand on one spot at one time, and a page holds 512. Give them places of their own.',
    );
    const early = { date: addSpan(TOWN_RELEASE.start, spanOf(-1n)), doubt: spanOf(0n) };
    await expect(namesOf([{ ...one, life: { start: early } }])).rejects.toThrow(
      'from before the release starts',
    );
  });
});

describe('a world with a town on it', { timeout: 60_000 }, () => {
  const world = smallWorld();
  const { present, start } = world.release;
  /** What came to the town in its last 700 years, with those years shifted to where this world has them. */
  const standing = townsfolk(3_000).flatMap(({ life, model: _, ...one }): Standing[] => {
    const moved = ({ date, doubt }: DateWithDoubt) => {
      return { date: addSpan(date, spanBetween(TOWN_RELEASE.present, present)), doubt };
    };
    const from = moved(life.start);
    if (compareDates(from.date, addSpan(start, { days: 110_000, nanoseconds: 0 })) < 0) return [];
    const shape = one.shape ?? { bytes: Uint8Array.of(1, 2, 3), faces: 1 };
    return [{ ...one, shape, life: { start: from, ...(life.end && { end: moved(life.end) }) } }];
  });
  const stands: Stands = (_, of) => {
    if (of !== 'block:small/globe') return [];
    return [{ value: { ...townCarried(standing), of, radius: 1e6 }, from: ['the town'] }];
  };
  let whole: Cooked;
  beforeAll(async () => {
    whole = await cooked(world, undefined, undefined, stands);
  });

  test('is proved: each page is two requests away, and none is missing or too many', async () => {
    const pages = whole.record.makings.filter(({ sort }) => sort === 'stays' || sort === 'lives');
    expect(pages.length).toBeGreaterThan(10);
    expect(await faultsIn(world, whole.shelf, stands)).toEqual(
      await faultsIn(world, (await cooked(world)).shelf),
    );
  });

  test('is not proved where the outside of its globe forgets the town', async () => {
    const { shelf } = await cooked(world);
    const said = 'The outside of "block:small/globe" does not say that anything stands on its plate "none".';
    expect(await faultsIn(world, shelf, stands)).toContain(said);
  });

  test('is not proved where a page of stays, or one of the directory for them, is gone', async () => {
    for (const sort of ['stays', 'lives']) {
      const making = whole.record.makings.find((making) => making.sort === sort);
      const [name = ''] = making?.pages ?? [];
      const shelf = copyOf(whole.shelf);
      shelf.take(name);
      const faults = await faultsIn(world, shelf, stands);
      expect(faults).toContain(`The directory leads to page ${name}, and there is none.`);
    }
  });

  test('tells in the outside of its globe between which levels something stands, and from when on', async () => {
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of: 'block:small/globe' });
    const outside = entry?.way.find(({ id }) => id === 'block:small/globe');
    expect(outside?.lives).toHaveLength(1);
    const first = standing.map(({ life }) => life.start.date).sort(compareDates)[0];
    expect(outside?.lives?.[0]?.pieces[0]).toEqual(first);
    expect(outside?.lives?.[0]?.plate).toBe('none');
  });

  test('comes out the same after an earlier cook', async () => {
    const again = await cooked(world, undefined, whole, stands);
    expect([...again.shelf.names()].sort()).toEqual([...whole.shelf.names()].sort());
    expect(again.record).toEqual(whole.record);
  });
});
