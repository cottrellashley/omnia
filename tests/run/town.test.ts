import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { levelOfStay } from '../../contract/lives.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Stands } from '../../cook/lives/standing.ts';
import { COMES_OUT } from '../../engine/brain/coming.ts';
import { isSettled, type Plan, type StaysPageSeen } from '../../engine/plan/plan.ts';
import { PLACES } from '../../engine/run/held.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { chances } from '../brain/views.ts';
import { coarser, cooked, smallWorld } from '../cook/cooked.ts';
import { toldBy } from '../cook/stays.ts';
import {
  BUSIEST,
  dateOf,
  type InTown,
  MIDDLE,
  RADIUS,
  TOWN_RELEASE,
  townCarried,
  townsfolk,
  withStandIns,
} from '../cook/town.ts';
import { Host, pagesOn } from './host.ts';
import { type Arrival, Visitor } from './visitor.ts';

/*
 * Gate 15. Somebody looks at a made-up town of 100,000 lives from above, over the imitated line, and drags the date
 * through its busiest century.
 */

afterEach(() => vi.unstubAllGlobals());

const GLOBE = 'block:small/globe';
const WORLD = coarser(
  smallWorld({
    'radius: 1e6': 'radius: 5e6',
    'life: { start: 1000 }': 'life: { start: -200000 }',
    'life: { start: 1100 }': 'life: { start: -200000 }',
  }),
  32,
);
const [NAME, SHIFT] = [WORLD.release.name, spanBetween(TOWN_RELEASE.present, WORLD.release.present)];
const DAY = 86_400;
const YEAR = 365.25 * DAY;

/** Somebody in the town. */
interface Visit {
  readonly host: Host;
  readonly visitor: Visitor;
  /** How many ms it took until the first picture was whole. */
  readonly took: number;
}

describe('a town of 100,000 lives', { timeout: 60_000 }, () => {
  const town = townsfolk();
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  beforeAll(async () => {
    pages = await pagesOn((await cooked(WORLD, undefined, undefined, townIn(town))).shelf);
  }, 60_000);

  /** Somebody who comes to the town from nowhere, and sees all that there is to see in one picture of it. */
  function arrive(first: View, arrival: Omit<Arrival, 'first'> = {}): Visit {
    const host = new Host(pages);
    const visitor = new Visitor(host, NAME, { ...arrival, first });
    return { host, visitor, took: visitor.untilSettled() };
  }

  /** Drags the date by hand from one year to another, and says in which share of the pictures nothing was missing. */
  function drag({ host, visitor }: Visit, from: number, to: number, seconds = 20): number {
    const begin = host.now;
    let [whole, all] = [0, 0];
    visitor.goOn(1000 * seconds, () => {
      all += 1;
      if (visitor.parts.plan?.needs.length === 0) whole += 1;
      const gone = Math.min(1, (host.now - begin) / (1000 * seconds));
      visitor.act({ date: dateIn(from + (to - from) * gone) });
    });
    return whole / all;
  }

  /** Who lies in a page of stays. Of any other page there is nobody to tell. */
  function whoIn(key: string): readonly InTown[] {
    const page = pages.get(key)?.unpacked;
    if (!page || !('stays' in page)) return [];
    return toldBy(page.header, page.stays).map(({ number }) => town[number] as InTown);
  }

  describe.each([
    ['forwards', BUSIEST.from, BUSIEST.to],
    ['backwards', BUSIEST.to, BUSIEST.from],
  ])('as the date is dragged %s through its busiest century', (_, from, to) => {
    test.each([100, 1_600])(
      'a picture of %i metres fetches only the short bands, and nothing twice',
      (width) => {
        const visit = arrive(viewIn(width, from));
        const { host, visitor } = visit;
        visitor.goOn(2_000);
        const before = host.asked.length;
        expect(drag(visit, from, to)).toBeGreaterThan(0.95);
        visitor.untilSettled();
        const came = host.asked.slice(before).flatMap(({ key }) => whoIn(key));
        expect(came.length).toBeGreaterThan(1_000);
        expect(Math.max(...came.map(lastsIn))).toBeLessThan((BUSIEST.to - BUSIEST.from) * YEAR);
        // All of it stays, so on the way back nothing is missing for a single picture.
        const all = host.asked.length;
        expect(drag(visit, to, from)).toBe(1);
        expect(host.asked.length).toBe(all);
        expect(new Set(host.asked.map(({ key }) => key)).size).toBe(all);
      },
    );
  });

  test('any date opens from a few pages, one for each band', () => {
    const lots = chances(15n);
    for (let round = 0; round < 40; round += 1) {
      const [width, year] = [10 ** lots.between(1, 4), lots.between(0, TOWN_YEARS)];
      const { host, visitor, took } = arrive(viewIn(width, year));
      const words = `${width} metres in the year ${year}`;
      expect(took, words).toBeLessThan(1_000);
      expect(host.asked.length, words).toBeLessThan(limits.line.stays.atMostPages);
      const shown = (visitor.parts.plan?.stays ?? []).flatMap(({ pages }) => pages);
      const sorts = shown.map(({ page, tile }) => {
        return {
          tile,
          sorts: new Set(whoIn(page).map((one) => `${levelOfStay(RADIUS, one.size)} ${bandOf(one)}`)),
        };
      });
      for (const [at, one] of sorts.entries()) {
        for (const other of sorts.slice(at + 1)) {
          if (areApart(one.tile, other.tile)) continue;
          expect(
            [...one.sorts].filter((sort) => other.sorts.has(sort)),
            words,
          ).toEqual([]);
        }
      }
    }
  });

  test.each([30, 3_650])('while %i days run by in a second, nothing is missing for any picture', (days) => {
    const visit = arrive(viewIn(1_600, 1_700));
    const { host, visitor } = visit;
    visitor.goOn(1_000);
    const before = host.asked.length;
    visitor.act({ pace: { days, nanoseconds: 0 } });
    visitor.goOn(8_000, () => expect(visitor.parts.plan?.needs).toEqual([]));
    // Whoever is over in less than half a second of watching is not asked for.
    for (const { key } of host.asked.slice(before)) {
      const longest = Math.max(...whoIn(key).map(lastsIn));
      if (whoIn(key).length > 0) expect(longest).toBeGreaterThan((days * DAY) / 2);
    }
  });

  test('a room that holds the largest picture and no more is enough', () => {
    const most = { ...PLACES, stays: 0 };
    const sees: Arrival['sees'] = (_, { plan }) => {
      const many = (plan?.stays ?? []).reduce((sum, { pages }) => sum + pages.length, 0);
      most.stays = Math.max(most.stays, many);
    };
    drag(arrive(viewIn(1_600, BUSIEST.from), { sees }), BUSIEST.from, BUSIEST.to);
    expect(most.stays).toBeGreaterThan(40);
    const before: string[] = [];
    const visit = arrive(viewIn(1_600, BUSIEST.from), {
      places: most,
      sees: (_, { plan, held }) => {
        // What was drawn in the picture before is still here as this one is planned.
        expect(before.filter((page) => !held.has(page))).toEqual([]);
        expect(held.count.stays).toBeLessThanOrEqual(most.stays);
        before.splice(0, before.length, ...(plan?.restsOn.pages ?? []));
      },
    });
    drag(visit, BUSIEST.from, BUSIEST.to);
    expect(visit.visitor.untilSettled()).toBeLessThan(1_000);
  });
});

describe('the way into a town over a slow line', { timeout: 60_000 }, () => {
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  beforeAll(async () => {
    const town = townIn(withStandIns(townsfolk(40_000)));
    pages = await pagesOn((await cooked(WORLD, undefined, undefined, town)).shelf);
  }, 60_000);

  test('no house stands there all at once, neither while the view goes in nor once it stands', () => {
    const lots = chances(16n);
    const count = { late: 0, 'taken over': 0, rises: 0 };
    // Neighbours with no surviving stays or a possible duplicate no longer take over. Keep the original visits and
    // continue the same seeded sequence so that enough handovers still exercise the test.
    for (let round = 0; round < 48; round += 1) {
      const host = new Host(pages);
      // The houses are asked for a second ahead, so only an answer that takes longer than that comes late.
      host.lateOf = () => lots.whole(0, 2_000);
      let last: { readonly plan: Plan; readonly now: number } | undefined;
      const visitor: Visitor = new Visitor(host, NAME, {
        first: viewIn(20_000, lots.whole(BUSIEST.from, BUSIEST.to)),
        sees(_, { plan }) {
          if (!plan) throw new Error('A picture was shown without a plan.');
          if (last) expectNoLeap(last.plan, plan, (host.now - last.now) / 1000);
          last = { plan, now: host.now };
        },
      });
      visitor.untilSettled();
      const zoom = 2 ** (-limits.content.growing.doublingsPerSecond / 60);
      visitor.goOn(1_800, () => visitor.act({ zoom }));
      expect(visitor.untilSettled()).toBeLessThan(5_000);
      expect(last && isSettled(last.plan)).toBe(true);
    }
    expect(count.late).toBeGreaterThan(50);
    expect(count['taken over']).toBeGreaterThan(5);
    expect(count.rises).toBeGreaterThan(1_000);

    function expectNoLeap(before: Plan, after: Plan, seconds: number): void {
      const old = pagesOf(before);
      const missed = new Set(before.needs.flatMap((need) => ('stays' in need ? [need.stays] : [])));
      for (const { page, sunk, gone } of pagesOf(after)) {
        const was = old.find((one) => one.page === page);
        // One that came in time stands there by its size alone, as soon as it comes into the picture.
        if (!was && !missed.has(page)) continue;
        // Until a late one was here, the page of other dates right beside its own may have stood in its place.
        const others = old.filter(({ instead }) => instead?.includes(page)).map(({ sunk }) => sunk);
        const from = was?.sunk ?? (others.length > 0 ? Math.max(...others) : 1);
        // What stands in for others goes by the width as well, as `sunkAt` says.
        const goes = gone === undefined ? 0 : 0.12;
        const step = Math.abs(sunk - from);
        expect(step, page).toBeLessThan((1.5 * seconds) / COMES_OUT + goes + 1e-6);
        if (!was) count['taken over'] += others.length > 0 ? 1 : 0;
        if (!was) count.late += 1;
        if (step > 0) count.rises += 1;
      }
    }
  });
});

function pagesOf({ stays }: Plan): readonly StaysPageSeen[] {
  return stays.flatMap(({ pages }) => pages);
}

const TOWN_YEARS = 2_000;

/** Whether two tiles have no ground in common. */
function areApart(one: Tile, other: Tile): boolean {
  const [over, under] = one.level < other.level ? [one, other] : [other, one];
  const wider = 2 ** (under.level - over.level);
  return (
    over.face !== under.face ||
    over.x !== Math.floor(under.x / wider) ||
    over.y !== Math.floor(under.y / wider)
  );
}

/** How long somebody is there, in nanoseconds. Whoever is there still has been there until the present. */
function lengthOf({ life: { start, end } }: InTown): bigint {
  return toNanoseconds(spanBetween(start.date, end?.date ?? TOWN_RELEASE.present));
}

function lastsIn(one: InTown): number {
  return Number(lengthOf(one)) / 1e9;
}

/** The band of a life. Each band is eight times as long as the one before. */
function bandOf(one: InTown): number {
  return Math.floor((lengthOf(one).toString(2).length - 1) / 3);
}

/** The town stands on the globe of the world, with its years counted back from the present there. */
function townIn(town: readonly InTown[]): Stands {
  const moved = ({ date, doubt }: DateWithDoubt) => ({ date: addSpan(date, SHIFT), doubt });
  const standing = town.map((one) => {
    const { start, end } = one.life;
    return { ...one, life: { start: moved(start), ...(end && { end: moved(end) }) } };
  });
  return (_, of) => (of === GLOBE ? [{ value: { ...townCarried(standing), of }, from: ['the town'] }] : []);
}

/** A year of the town, in the calendar of the world. */
function dateIn(year: number) {
  return addSpan(dateOf(year), SHIFT);
}

/** The view of the middle of the town, in one of its years. */
function viewIn(width: number, year: number): View {
  return {
    release: NAME,
    chosen: GLOBE,
    pin: { follows: 'body' },
    angles: { stars: [0, 0], ground: MIDDLE },
    width,
    date: dateIn(year),
    pace: STILL,
    layers: [],
    marks: [],
  };
}
