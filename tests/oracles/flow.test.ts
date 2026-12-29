import { expect, test } from 'vitest';
import type { Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { HAND, midnight, viewOf } from './by-hand.ts';
import { flowed, flowOver } from './flow.ts';
import { instantsOf } from './moves.ts';

/* Which flow counts, in the world that can be worked out by hand. The sums of a flow are tested in the contract. */

/** The world by hand, where some things have a flow of one step: so many days of the block for a second of watching. */
function flowing(days: Readonly<Record<string, number>>): World {
  const things = HAND.things.map((thing) => {
    const pace = days[thing.id.replace('block:hand/', '')];
    if (pace === undefined) return thing;
    return { ...thing, flow: [{ date: thing.life.start.date, pace: { days: pace, nanoseconds: 0 } }] };
  });
  return { ...HAND, things };
}

/** How many days pass in a second in a view of the planet, or of something else. */
function daysIn(world: World, width: number, rest: Partial<View> = {}, name = 'planet'): number | undefined {
  return flowOver(world, viewOf(name, width, undefined, rest))[0]?.pace.days;
}

test('the flow is that of the narrowest thing that the picture goes into, from 45 of its radii on', () => {
  const world = flowing({ all: 100, star: 10, planet: 2 });
  // The planet is 0.05 m large. What lies furthest from the star is 5,000.04 m away.
  expect([2.249, 2.25, 225_001, 225_002, 1e6].map((width) => daysIn(world, width))).toEqual([
    2, 10, 10, 100, 100,
  ]);
  expect(daysIn(world, 2, {}, 'star')).toBe(10);
});

test('from close by a step has its own pace, and then half of it for each halving of the width, down to the clock', () => {
  const [pace, near] = [512, 8].map((seconds) => ({ days: 0, nanoseconds: seconds * 1e9 })) as [Pace, Pace];
  const things = HAND.things.map((thing) => {
    if (thing.id !== 'block:hand/planet') return thing;
    return { ...thing, flow: [{ date: thing.life.start.date, pace, close: { within: 1, pace: near } }] };
  });
  // On the way from 2 m to 1 m the pace falls to a 64th. So half of the way, by doublings, it is an eighth.
  const widths = [2.2, 2, Math.SQRT2, 1, 0.5, 0.25, 0.125, 0.0625, 1e-3];
  const seconds = widths.map((width) => {
    return (flowOver({ ...HAND, things }, viewOf('planet', width))[0]?.pace.nanoseconds ?? 0) / 1e9;
  });
  expect(seconds.map((second) => Math.round(second * 1e6) / 1e6)).toEqual([512, 512, 64, 8, 4, 2, 1, 1, 1]);
});

test('what has no flow leaves it to what it lies in, and the root counts at every width', () => {
  expect(daysIn(flowing({ all: 100, planet: 2 }), 2.25)).toBe(100);
  expect(daysIn(flowing({ all: 100 }), 1e-3)).toBe(100);
  // The release lasts 731 and a half days, and where nobody says anything it passes in a minute.
  expect(flowOver(HAND, viewOf('planet', 1))).toEqual([
    { date: HAND.release.start, pace: { days: 12, nanoseconds: 16_560_000_000_000 } },
  ]);
});

test('a flow counts while its thing is there, and before that the one of what lies round it does', () => {
  const world = flowing({ all: 100, planet: 2 });
  // The planet is there from midnight on the first of January. Before that a cloud stands in for it, which has no flow.
  expect([-1, 0].map((day) => daysIn(world, 2, { date: midnight(day) }))).toEqual([100, 2]);
});

test('what no recipe gives a size, the picture goes into once it is wholly in what that lies in', () => {
  const world = flowing({ all: 100, planet: 2, town: 5, young: 3, hut: 1 });
  // The way into the planet begins at 2.25 m. It is over at an eighth of that, and there the way into its town begins.
  const widths = [2.25, 2.249, 0.282, 0.281, 1e-3];
  expect(widths.map((width) => daysIn(world, width, {}, 'town'))).toEqual([100, 2, 2, 5, 5]);
  // The hut stands for one day on the ground of the young, which is there before it and after it.
  const days = [9, 14, 15, 17].map((day) => daysIn(world, 1e-3, { date: midnight(day) }, 'hut'));
  expect(days).toEqual([3, 1, 3, 3]);
  // The cloud lies in the star, and that reaches 5,000.04 m.
  const early = { date: midnight(-1) };
  const cloudy = flowing({ all: 100, star: 10, cloud: 7 });
  expect([28_126, 28_125].map((width) => daysIn(cloudy, width, early, 'cloud'))).toEqual([10, 7]);
});

test('a run goes from one flow into the next at the very instant', () => {
  const world = flowing({ all: 4, planet: 1 });
  const run = (day: number, nanoseconds: number, seconds: number) => {
    const view = viewOf('planet', 1, undefined, { date: { day, nanoseconds } });
    const date = flowed(world, view, seconds, instantsOf(world));
    return date.day + date.nanoseconds / 86_400e9;
  };
  // Of three seconds, one and a half pass until the planet is there. From then on a day goes by in each.
  expect(run(-6, 0, 3)).toBeCloseTo(1.5, 9);
  expect(run(1, 43_200e9, -3)).toBeCloseTo(-6, 9);
  expect(run(1, 43_200e9, 0)).toBe(1.5);
});
