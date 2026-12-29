import { beforeAll, describe, expect, test } from 'vitest';
import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import { NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { highestOver } from '../../engine/brain/season.ts';
import { wayTo } from '../../engine/brain/tree.ts';
import type { GroundAtDate, Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { cooked } from '../cook/cooked.ts';
import { drawSheets, FACES_WHOLE, type ListsByDate, ownFolder, pictureRecipe } from '../sheets.ts';
import { GLOBE, LAMP, LEAN, MOON, onDay, SOURCE, worldOfYear, YEAR, ZERO } from '../worlds/year.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * What the brain says of a ground with a picture at a date. The world is one lamp, a globe that goes round it on a circle
 * and leans, and a moon of that globe. So how high the lamp stands over the globe follows from a sine that anybody can
 * work out.
 */

const folder = ownFolder();
const SHEETS = drawSheets(
  folder,
  () => ({ colour: [90, 110, 60], shore: 1, river: 1, road: 1, lean: [0, 0], dated: [90, 200, 128, 0] }),
  FACES_WHOLE,
);

/** The world once it is cooked, in which the pictures of the globe and of the moon change in this way with the years. */
async function knownWith(byDate: ListsByDate) {
  const pictures = [GLOBE, MOON].map((of) => {
    const { text } = pictureRecipe(folder, { of, source: SOURCE, detail: 1e5 }, SHEETS, byDate);
    return { path: `${folder}/${of.slice(-5)}.json`, text };
  });
  const world = worldOfYear(pictures);
  return { known: await knownFrom(await cooked(world)), first: world.release.firstView };
}

let plain: Awaited<ReturnType<typeof knownWith>>;
beforeAll(async () => {
  plain = await knownWith({});
}, 30_000);

/** A plan of the ground of a body from straight above, so many days after the zero of its orbit. */
function planAt(of: Id, days: number, pace: Pace = STILL, { known, first } = plain): Plan {
  const day = Math.floor(days);
  const date = {
    day: ZERO + day,
    nanoseconds: Math.round((days - day) * SECONDS_A_DAY) * NANOSECONDS_A_SECOND,
  };
  const angles: View['angles'] = { stars: [20, 10], ground: [0, 0] };
  return planOf(known, { ...first, chosen: of, date, pace, angles, width: 1e7 }, WINDOW);
}

function datedIn({ globes }: Plan, of: Id = GLOBE): GroundAtDate {
  const dated = globes.find((globe) => globe.of === of)?.dated;
  if (!dated) throw new Error(`Nothing is said of the ground of ${of}.`);
  return dated;
}

/** The sine of how high the lamp stands over the equator of the globe, so many days after it stood straight over it. */
function heightOfLamp(days: number): number {
  return -Math.sin((LEAN * Math.PI) / 180) * Math.sin((2 * Math.PI * days) / YEAR);
}

describe('the season of a globe', () => {
  test('is how high its lamp stands over the equator, now and a quarter of a round before', () => {
    for (const days of [0, 17.25, 100, 163.5, 200, 261, 300, 399.75, 400 * 87 + 61, -400 * 55 - 12.5]) {
      const { season, evened, lamp } = datedIn(planAt(GLOBE, days));
      expect(season[0]).toBeCloseTo(heightOfLamp(days), 7);
      expect(season[1]).toBeCloseTo(heightOfLamp(days - YEAR / 4), 7);
      expect(evened).toBe(0);
      expect(Math.hypot(...lamp)).toBeCloseTo(1, 12);
      expect(lamp[2]).toBeCloseTo(heightOfLamp(days), 7);
    }
  });

  test('has its lamp over the meridian that stands toward it', () => {
    for (const days of [0, 0.31, 12.02, 250.77]) {
      const plan = planAt(GLOBE, days);
      const globe = plan.globes.find(({ of }) => of === GLOBE);
      const own = datedIn(plan).lamp;
      const [star, ball] = [LAMP, GLOBE].map((id) => plan.lamps.find(({ thing }) => thing === id)?.at);
      if (!globe || !star) throw new Error('The globe and its lamp are in the plan.');
      expect(ball).toBeUndefined();
      const middle = plan.things.find(({ thing }) => thing === GLOBE)?.at ?? [0, 0, 0];
      const way = star.map((along, axis) => along - (middle[axis] as number)) as [number, number, number];
      const far = Math.hypot(...way);
      // Both are the same way, told along two sets of axes.
      for (const [at, axis] of globe.axes.entries()) expect(own[at]).toBeCloseTo(dot(axis, way) / far, 6);
    }
  });

  test('is the same on its moon, which leans as it does', () => {
    for (const days of [40, 100, 311]) {
      const { season } = datedIn(planAt(MOON, days), MOON);
      // The moon stands a little beside the globe, so its lamp is not at quite the same height.
      expect(Math.abs(season[0] - heightOfLamp(days))).toBeLessThan(3e-3);
      expect(Math.abs(season[1] - heightOfLamp(days - YEAR / 4))).toBeLessThan(3e-3);
    }
  });

  test('has a highest place for its lamp, which the records of the globe tell by themselves', () => {
    const highest = (of: Id) => highestOver(wayTo(plain.known, of) ?? [], { day: ZERO, nanoseconds: 0 });
    for (const of of [GLOBE, MOON]) expect(highest(of)).toBeCloseTo(Math.sin((LEAN * Math.PI) / 180), 9);
    // A lamp goes round none, and of what nobody knows nothing is said.
    expect(highest(LAMP)).toBeUndefined();
    expect(highestOver([], { day: ZERO, nanoseconds: 0 })).toBeUndefined();
  });

  test('fades into the mean of the year where years go by too fast to be followed', () => {
    const { fromRounds, toRounds } = limits.fastTime.standsStill;
    const evenedAt = (rounds: number) => {
      return datedIn(planAt(GLOBE, 100, { days: rounds * YEAR, nanoseconds: 0 }));
    };
    expect(evenedAt(0.99 * fromRounds).evened).toBe(0);
    const between = evenedAt((fromRounds + toRounds) / 2);
    expect(between.evened).toBeGreaterThan(0.1);
    expect(between.evened).toBeLessThan(0.9);
    // None of them comes to an end of all time within the next seconds.
    for (const rounds of [1.01 * toRounds, 100, -1e5]) {
      const { evened, season } = evenedAt(rounds);
      expect(evened).toBe(1);
      // How high the lamp can stand is told all the same.
      expect(Math.hypot(...season)).toBeCloseTo(Math.sin((LEAN * Math.PI) / 180), 6);
    }
  });

  test('comes back by and by where time slows down into the present', () => {
    const { present } = plain.known.release;
    const end = present.day - ZERO + present.nanoseconds / NANOSECONDS_A_SECOND / SECONDS_A_DAY;
    const { endsInSeconds } = limits.pictures.changeOfPace;
    /** How it is so many seconds before time comes to rest there. The speed goes down evenly, from fifty years a second. */
    const before = (seconds: number) => {
      const aSecond = (50 * YEAR * seconds) / endsInSeconds;
      const days = Math.floor(aSecond);
      const nanoseconds = Math.round((aSecond - days) * SECONDS_A_DAY) * NANOSECONDS_A_SECOND;
      return datedIn(planAt(GLOBE, end - (aSecond * seconds) / 2, { days, nanoseconds }));
    };
    const pictures = 60;
    const all = Array.from({ length: pictures }, (_, at) => before(endsInSeconds * (1 - at / pictures)));
    const there = datedIn(planAt(GLOBE, end));
    expect([all[0]?.evened, there.evened]).toEqual([1, 0]);
    for (const [at, { evened, season }] of all.entries()) {
      const next = all[at + 1] ?? there;
      expect(evened - next.evened, `after ${at} pictures`).toBeGreaterThanOrEqual(0);
      expect(evened - next.evened, `after ${at} pictures`).toBeLessThan(2 / pictures);
      // By then the lamp comes to where it stands on that day.
      expect(Math.abs(season[0] - next.season[0]), `after ${at} pictures`).toBeLessThan(2 / pictures);
    }
  });
});

describe('what comes and goes over many years', () => {
  test('is there as its recipe says, and goes evenly from date to date', async () => {
    // A day that is written without a time is told as its middle.
    const keys = ([days, lit, ice, sea]: readonly [number, number, number, number]) => {
      return { date: `${onDay(days)} 00:00`, lit, ice, sea };
    };
    const told = [keys([0, 0, 1, -120]), keys([100, 0.5, 0.2, -20]), keys([200, 1, 0, 0])];
    const byDate: ListsByDate = {
      lamps: told.map(({ date, lit }) => ({ date, share: lit })),
      ice: told.map(({ date, ice }) => ({ date, share: ice })),
      sea: told.map(({ date, sea }) => ({ date, metres: sea })),
    };
    const changing = await knownWith(byDate);
    const at = (days: number) => {
      const { lit, ice, sea } = datedIn(planAt(GLOBE, days, STILL, changing));
      return [lit, ice, sea].map((number) => Math.round(number * 1e4) / 1e4);
    };
    expect(at(-50)).toEqual([0, 1, -120]);
    expect(at(0)).toEqual([0, 1, -120]);
    expect(at(25)).toEqual([0.125, 0.8, -95]);
    expect(at(100)).toEqual([0.5, 0.2, -20]);
    expect(at(150)).toEqual([0.75, 0.1, -10]);
    expect(at(1000)).toEqual([1, 0, 0]);
  });

  test('goes evenly through many numbers that a recipe gives in even steps', async () => {
    const on = (days: number) => `${onDay(days)} 00:00`;
    const changing = await knownWith({
      ice: [
        { date: on(0), share: 0.1 },
        { date: on(20), every: '10 days', shares: [0.2, 0.6, 1, 0.3] },
        { date: on(80), share: 0 },
      ],
      sea: [{ date: on(0), every: '40 days', heights: [0, -100, -20] }],
    });
    const at = (days: number) => {
      const { ice, sea } = datedIn(planAt(GLOBE, days, STILL, changing));
      return [ice, sea].map((number) => Math.round(number * 1e4) / 1e4);
    };
    expect(at(-30)).toEqual([0.1, 0]);
    // On the way to the first of the steps, on a step, between two of them, and on the way from the last to what comes next.
    expect(at(10)).toEqual([0.15, -25]);
    expect(at(30)).toEqual([0.6, -75]);
    expect(at(45)).toEqual([0.65, -90]);
    expect(at(65)).toEqual([0.15, -50]);
    expect(at(900)).toEqual([0, -20]);
  });

  test('is all there without a list, but for old ice, of which there is none', () => {
    const { lit, ice, sea } = datedIn(planAt(GLOBE, 12));
    expect([lit, ice, sea]).toEqual([1, 0, 0]);
  });
});
