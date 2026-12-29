import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { type Journey, progressAt } from '../../contract/journeys.ts';
import { compareDates } from '../../contract/time/dates.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { PLACES, type Places } from '../../engine/run/held.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

/*
 * Gate 8, in what needs no picture: the room is fixed. Somebody rides the journeys of both tiny worlds by hand, with the
 * zoom and the date alone, in the room that the engine has and in one that holds the largest picture and no more.
 */

afterEach(() => vi.unstubAllGlobals());

const ROLES = ['tiles', 'outsides', 'directory'] as const;

/** What a ride left behind: what each picture was drawn from, and what was held in the end. */
interface Ride {
  readonly plans: readonly Plan[];
  readonly asked: readonly string[];
  readonly most: Places;
}

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const [journey] = world.journeys as [Journey];
  const length = journey.stops.reduce((sum, { leg }) => sum + leg, 0);
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  beforeAll(async () => {
    pages = await pagesOn((await cooked(world)).shelf);
  }, 60_000);

  /** Rides the journey so many times as fast as it is told. */
  function ridden(places: Places, times: number): Ride {
    const [start] = journey.stops;
    if (!start) throw new Error('This journey has no stops.');
    const plans: Plan[] = [];
    const most = {
      tiles: 0,
      pictures: 0,
      outsides: 0,
      heights: 0,
      stays: 0,
      specimens: 0,
      catalogues: 1,
      directory: 0,
    };
    const host = new Host(pages);
    const visitor: Visitor = new Visitor(host, world.release.name, {
      first: start.view,
      places,
      sees(_, { plan, held }) {
        if (!plan) throw new Error('A picture was shown without a plan.');
        // The only thing that can be drawn at a place never goes out before a finer one is here.
        expect(plans.at(-1)?.restsOn.pages.filter((page) => !held.has(page)) ?? []).toEqual([]);
        for (const role of ROLES) most[role] = Math.max(most[role], held.count[role]);
        plans.push(plan);
      },
    });
    visitor.untilSettled();
    const from = host.now;
    visitor.goOn((1000 * length) / times, () => {
      const { width, date, to } = progressAt(journey, (times * (host.now - from)) / 1000);
      const { view } = visitor;
      if (view.chosen !== to.chosen) visitor.act({ choose: to.chosen });
      if (width !== view.width) visitor.act({ zoom: width / view.width });
      if (compareDates(date, view.date) !== 0) visitor.act({ date });
    });
    visitor.untilSettled();
    return { plans, asked: host.asked.map(({ key }) => key), most };
  }

  test('no more than two things are in detail, and the room is never passed', () => {
    const { plans, most } = ridden(PLACES, 4);
    expect(plans.length).toBeGreaterThan(15 * length * 0.9);
    expect(Math.max(...plans.map(({ globes }) => globes.length))).toBeLessThanOrEqual(2);
    for (const role of ROLES) expect(most[role]).toBeLessThanOrEqual(PLACES[role]);
  });

  test('a room that holds the largest picture and no more is enough, and the same ride fills it in the same way', () => {
    const { plans } = ridden(PLACES, 8);
    const isTile = (page: string) => 'grid' in (pages.get(page)?.unpacked ?? {});
    const tiles = Math.max(...plans.map(({ restsOn }) => restsOn.pages.filter(isTile).length));
    const [one, other] = [1, 2].map(() => ridden({ ...PLACES, tiles }, 8)) as [Ride, Ride];
    expect(one.most.tiles).toBe(tiles);
    expect(one.plans.at(-1)?.needs).toEqual([]);
    expect(other).toEqual(one);
  });
});
