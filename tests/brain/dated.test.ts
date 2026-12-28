import { describe, expect, test } from 'vitest';
import { dot } from '../../contract/directions.ts';
import type { GroundByDate } from '../../contract/ground-by-date.ts';
import type { Id } from '../../contract/names.ts';
import { NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { GroundAtDate, Plan } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type OnSheet, pictureRecipe } from '../sheets.ts';
import { materialsOf, worldIn } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { WINDOW } from './views.ts';

/*
 * What the brain says of a ground with a picture at a date. The world is one lamp, a globe that goes round it on a circle
 * and leans, and a moon of that globe. So how high the lamp stands over the globe follows from a sine that anybody can
 * work out.
 */

const [YEAR, LEAN, HOURS, ZERO] = [400, 30, 20, 100] as const;
const [GLOBE, MOON, LAMP] = ['block:year/globe', 'block:year/moon', 'block:year/lamp'] as const;

const thing = (name: string, rest: string) => `
thing: block:year/${name}
names: [{ name: ${name}, language: en }]
life: { start: -1000000 }
${rest}
rank: 1
evidence: [{ source: block:year/source, sure: made up }]
`;
const body = (name: string, phase: string) => `
part: body
of: block:year/${name}
phases: [{ ${phase} }]
evidence: [{ source: block:year/source, sure: made up }]
`;
const zero = new Date(Date.UTC(2000, 0, 1 + ZERO)).toISOString().slice(0, 10);

/** The world, in which the pictures of the globe and of the moon change in this way with the years. */
function worldWith(byDate: GroundByDate) {
  const text = [
    `
release: year
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e13 }
account: made up
first view: { chosen: ${GLOBE}, angles: { stars: [0, 0], ground: [0, 0] }, width: 1e7 }
`,
    `
source: block:year/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
    thing('all', ''),
    thing('lamp', 'parent: block:year/all'),
    body('lamp', 'radius: 7e8, look: star, material: plasma, light: { watts: 4e26, kelvin: 5800 }'),
    thing(
      'globe',
      `parent: block:year/all
place: { orbit: { radius: 1.5e11, period: ${YEAR} days, zero: ${zero} 00:00 } }
frame: { lean: { by: ${LEAN}, toward: 90 }, turn: { period: ${HOURS} hours, zero: ${zero} 00:00 } }`,
    ),
    body('globe', 'radius: 6e6, look: sea, material: water'),
    thing(
      'moon',
      `parent: ${GLOBE}\nplace: { orbit: { radius: 4e8, period: 30 days, zero: ${zero} 00:00 } }`,
    ),
    body('moon', 'radius: 2e6, look: bare rock, material: rock'),
  ].join('---');
  const whole: OnSheet = { face: 0, level: 0, x: 0, y: 0, across: 1, up: 1 };
  const files = {
    folded: 'none.folded',
    foldedHash: '0'.repeat(32),
    times: 'none.png',
    timesHash: '1'.repeat(32),
  };
  const pictures = [GLOBE, MOON].map((of, at) => {
    const { text, path } = pictureRecipe(
      `${at}`,
      { of, source: 'block:year/source', detail: 1e5 },
      [{ ...whole, ...files }],
      byDate,
    );
    return { text, path };
  });
  const materials = materialsOf('block:year/source', 'plasma', 'water', 'rock');
  return worldIn([{ path: 'year.yaml', text }, materials, ...pictures]);
}

/** A plan of the ground of a body from straight above, so many days after the zero of its orbit. */
function planAt(byDate: GroundByDate, of: Id, days: number, pace: Pace = STILL): Plan {
  const world = worldWith(byDate);
  const day = Math.floor(days);
  const date = {
    day: ZERO + day,
    nanoseconds: Math.round((days - day) * SECONDS_A_DAY) * NANOSECONDS_A_SECOND,
  };
  const angles: View['angles'] = { stars: [20, 10], ground: [0, 0] };
  const view = { ...world.release.firstView, chosen: of, date, pace, angles, width: 1e7 };
  return planOf(knownIn(blockOf(world)), view, WINDOW);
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
      const { season, evened, lamp } = datedIn(planAt({}, GLOBE, days));
      expect(season[0]).toBeCloseTo(heightOfLamp(days), 7);
      expect(season[1]).toBeCloseTo(heightOfLamp(days - YEAR / 4), 7);
      expect(evened).toBe(0);
      expect(Math.hypot(...lamp)).toBeCloseTo(1, 12);
      expect(lamp[2]).toBeCloseTo(heightOfLamp(days), 7);
    }
  });

  test('has its lamp over the meridian that stands toward it', () => {
    for (const days of [0, 0.31, 12.02, 250.77]) {
      const plan = planAt({}, GLOBE, days);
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

  test('is that of its planet on a moon that stands upright', () => {
    for (const days of [40, 100, 311]) {
      const { season } = datedIn(planAt({}, MOON, days), MOON);
      expect(Math.abs(season[0])).toBeLessThan(1e-2);
      expect(Math.abs(season[1])).toBeLessThan(1e-2);
    }
  });

  test('fades into the mean of the year where years go by too fast to be followed', () => {
    const { fromRounds, toRounds } = limits.fastTime.standsStill;
    const evenedAt = (rounds: number) => {
      return datedIn(planAt({}, GLOBE, 100, { days: rounds * YEAR, nanoseconds: 0 }));
    };
    const slow = evenedAt(0.99 * fromRounds);
    expect(slow.evened).toBe(0);
    expect(slow.season[0]).toBeCloseTo(heightOfLamp(100), 7);
    const between = evenedAt((fromRounds + toRounds) / 2);
    expect(between.evened).toBeGreaterThan(0.1);
    expect(between.evened).toBeLessThan(0.9);
    for (const rounds of [1.01 * toRounds, 1e3, -1e6]) {
      const fast = evenedAt(rounds);
      expect(fast.evened).toBe(1);
      expect(fast.season.map(Math.abs)).toEqual([0, 0]);
    }
  });
});

describe('what comes and goes over many years', () => {
  test('is there as its recipe says, and goes evenly from date to date', () => {
    const day = (days: number) => ({ day: ZERO + days, nanoseconds: 0 });
    const dates = [0, 100, 300].map((days) =>
      new Date(Date.UTC(2000, 0, 1 + ZERO + days)).toISOString().slice(0, 10),
    );
    expect(day(0).day).toBe(ZERO);
    const byDate = {
      lamps: [0, 0.5, 1].map((share, at) => ({ date: dates[at], share })),
      ice: [1, 0.2, 0].map((share, at) => ({ date: dates[at], share })),
      sea: [-120, -20, 0].map((metres, at) => ({ date: dates[at], metres })),
    } as unknown as GroundByDate;
    const at = (days: number) => {
      const { lit, ice, sea } = datedIn(planAt(byDate, GLOBE, days));
      return [lit, ice, sea].map((number) => Math.round(number * 1e9) / 1e9);
    };
    expect(at(-50)).toEqual([0, 1, -120]);
    expect(at(0)).toEqual([0, 1, -120]);
    expect(at(25)).toEqual([0.125, 0.8, -95]);
    expect(at(100)).toEqual([0.5, 0.2, -20]);
    expect(at(200)).toEqual([0.75, 0.1, -10]);
    expect(at(1000)).toEqual([1, 0, 0]);
  });

  test('is all there without a list, but for old ice, of which there is none', () => {
    const { lit, ice, sea } = datedIn(planAt({}, GLOBE, 12));
    expect([lit, ice, sea]).toEqual([1, 0, 0]);
  });
});
