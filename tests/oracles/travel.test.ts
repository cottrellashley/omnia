import { describe, expect, test } from 'vitest';
import type { Journey } from '../../contract/journeys.ts';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Id } from '../../contract/names.ts';
import { openedIn } from '../../contract/opened.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { aboutAt } from './about.ts';
import { ALONG_Y, expectOver, HAND, midnight, near, noon, viewOf } from './by-hand.ts';
import { bodyUnder } from './ground.ts';
import { dated, instantsOf } from './moves.ts';
import { pictureOf, seenAt, widthBeside } from './picture.ts';
import { frameOf, joinOf, middleOf } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateInFinest, FINEST, inFinest } from './time.ts';
import { viewAfter, wayBetween } from './travel.ts';
import { expectSame, randomViews } from './walks.ts';

const DEGREE = Math.PI / 180;

test('on the way in, the middle and the top go evenly from the first stop to the second', () => {
  const [star, planet] = [viewOf('star', 200), viewOf('planet', 50)];
  const way = wayBetween(HAND, star, planet);
  // Someone who zooms out from the planet to 200 m has it 19 parts in 343 of 100 m from the middle. The top has then gone
  // two of its eight doublings, which is 40 parts in 256 of a quarter turn. In the picture of the star the planet lies
  // half the picture from the middle, and nothing has turned. So the rest of that half and those 40 parts are to go.
  const [across, part] = [(1 - 19 / 343) / 2, 90 / 256];
  const half = way(1 / 2);
  const away = { since: 100, by: [across / 2, 0, 0], turned: (-40 / 2) * part } as const;
  expect(half).toEqual(near({ ...viewOf('planet', 100), away }));
  const picture = pictureOf(HAND, half);
  expect(seenAt(picture, middleOf(HAND, 'block:hand/planet', half.date))).toEqual(near([across / 2, 0, 0]));
  // At 100 m the top has gone three of the eight doublings, which is 81 parts.
  const turned = (81 - 40 / 2) * part * DEGREE;
  expect(picture.eye[1].map(toNumber)).toEqual(near([Math.sin(turned), 0, Math.cos(turned)]));
  // Each stop is seen as it is, and the way back is the same way.
  expect([way(0), way(1)]).toEqual([star, planet]);
  const back = wayBetween(HAND, planet, star);
  for (const done of [1 / 8, 1 / 2, 3 / 4]) expect(back(1 - done)).toEqual(near(way(done)));
});

test('over the ground, what is still to go shrinks with the width as well', () => {
  const planet = viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] });
  const way = wayBetween(HAND, planet, viewOf('town', 1 / 16));
  // Halfway the picture is a quarter as wide, so an eighth of the way over the ground is left.
  expectOver(way(1 / 2), [40 * (7 / 8), 20 * (7 / 8)]);
});

test('where the ground comes in front, the picture stays as it is', () => {
  // The two frames of the planet lie on each other at this date, so the way from the one side to the other goes on.
  const way = wayBetween(HAND, viewOf('planet', 10), viewOf('town', 1 / 16, { stars: [40, 20] }));
  const outAt = (width: number) => Math.log(width * 16) / Math.log(160);
  const far = way(1 - outAt(8));
  expect(frameOf(HAND, far)).toBe('stars');
  expect(far.angles.stars).toEqual(near([40 - 130 * outAt(8), 20 - 20 * outAt(8)]));
  const close = way(1 - outAt(1));
  expect(frameOf(HAND, close)).toBe('ground');
  expectOver(close, [40 - (130 * outAt(1)) / 2.25, 20 - (20 * outAt(1)) / 2.25]);
});

test('where a thing begins on the way, the picture stays as it is and then goes to the thing', () => {
  // The village begins with the ground under it, a quarter of the way in. Its plate then takes it east.
  const planet = viewOf('planet', 1, { stars: ALONG_Y }, { date: noon(0) });
  const village = viewOf('village', 1 / 16, { stars: [0, 0] }, { date: noon(2) });
  const way = wayBetween(HAND, planet, village);
  // Before, the planet stands in for it. It is seen from the side of the planet's stop, on the way to the village's own.
  expect(way(1 / 8).angles.stars).toEqual(near([(-90 * 7) / 8, 0]));
  // So the ground comes in front with the eye at 67.5 degrees west of the zero line, and the village at 10 east, 15 north.
  // Halfway in, two thirds of the rest of the way are left and the picture is half as wide.
  expectOver(way(1 / 2), [15 - (10 + 67.5) / 3, 15 - 15 / 3]);
});

test('while the ground still comes, a view on the way can hold any picture', () => {
  // On 10 January the ground of the young has half come, and lies along its axes. So the eye is halfway from the side of
  // the stars to the place of the pin. The young itself is seen among the stars until its ground is there.
  const date = midnight(9);
  const angles = { stars: [0, 0], ground: [60, 0] } as const;
  const place = viewOf('hut', 1, angles, { pin: { follows: 'place' }, date });
  const way = wayBetween(HAND, viewOf('young', 2, { stars: ALONG_Y }, { date }), place);
  expect(way(1)).toEqual(place);
  const half = way(1 / 2);
  expect(half.pin).toEqual({ follows: 'body' });
  // Half of the 120 degrees are left, in a picture that is narrower by the root of 2.
  expectOver(half, [30 - 60 * Math.SQRT1_2, 0], 'young');
});

test('at a stop that is given twice nothing moves, and with a later date time runs there', () => {
  const planet = viewOf('planet', 1, { stars: ALONG_Y, ground: [30, 10] });
  const still = wayBetween(HAND, planet, planet);
  expect(still(1 / 3)).toEqual(near(planet));
  // The village rides its plate, and stays in the middle.
  const [before, after] = [noon(1), noon(3)].map((date) => viewOf('village', 1, undefined, { date }));
  if (!before || !after) throw new Error('Two dates give two views.');
  const run = wayBetween(HAND, before, after);
  expectSame(HAND, run(1 / 4), dated(HAND, before, midnight(2)));
  expectOver(run(1 / 4), [20, 15]);
});

test('what the closer stop shows is shown all the way', () => {
  const far = viewOf('planet', 10, undefined, { layers: ['clouds'] });
  const close = viewOf('town', 1, undefined, {
    layers: ['borders'],
    marks: [{ thing: 'block:hand/town', style: 'ring' }],
  });
  const shown = ({ chosen, layers, marks }: View) => ({ chosen, layers, marks });
  expect(shown(wayBetween(HAND, far, close)(0.01))).toEqual(shown(close));
  expect(shown(wayBetween(HAND, close, far)(0.99))).toEqual(shown(close));
  // Of two that are as wide as each other, the later one counts.
  const beside = { ...far, width: 1 };
  expect(shown(wayBetween(HAND, close, beside)(0.01))).toEqual(shown(beside));
});

test('a journey shows its first stop until it sets off, and goes on in time from its last', () => {
  const day = { days: 1, nanoseconds: 0 };
  const [star, planet] = [viewOf('star', 200), viewOf('planet', 50, undefined, { pace: day })];
  const journey: Journey = {
    name: 'in',
    stops: [
      { view: star, leg: 0, ease: 'gentle' },
      { view: planet, leg: 4, ease: 'steady' },
    ],
  };
  expect([-1, 0].map((seconds) => viewAfter(HAND, journey, seconds))).toEqual([star, star]);
  expect(viewAfter(HAND, journey, 2)).toEqual({ ...wayBetween(HAND, star, planet)(1 / 2), pace: STILL });
  expect([4, 9].map((seconds) => viewAfter(HAND, journey, seconds))).toEqual([planet, planet]);
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);

  test('a leg begins and ends with its stops, and nothing jumps where the ground comes or goes, or something changes', () => {
    const passed = { joins: 0, changes: 0 };
    for (const [from, to] of [...legsOf(world), ...randomLegs(world, 5)]) {
      const way = wayBetween(world, from, to);
      const instants = instantsOn(world, from, to);
      const joins = joinsOn(world, way, from, to, instants);
      const body = bodyUnder(world, to.chosen) ?? to.chosen;
      for (const share of [0, ...instants, ...joins, 1]) expectNoJump(world, way, share, body);
      passed.joins += joins.length;
      passed.changes += instants.filter((share) => {
        return standsIn(world, way(share - STEP)) !== standsIn(world, way(share + STEP));
      }).length;
    }
    // Otherwise the legs above would say nothing about these places.
    expect(Math.min(passed.joins, passed.changes)).toBeGreaterThan(0);
  });

  test('every view on a leg can be opened, and goes to a link and back unchanged', () => {
    for (const [from, to] of [...legsOf(world), ...randomLegs(world, 5)]) {
      const view = { ...wayBetween(world, from, to)(0.4), release: name, pace: STILL };
      expect(openedIn(view, world.release)).toEqual({ value: view });
      expect(readLink(linkOf(view))).toEqual({ value: view });
    }
  });
});

type Way = (done: number) => View;

/** So small a share of a leg that hardly anything moves in it. */
const STEP = 2 ** -40;
const CENTURY = 36_525n * 86_400_000_000_000n * FINEST;

/** The legs of the journeys that a world holds. */
function legsOf({ journeys }: World): [View, View][] {
  return journeys.flatMap(({ stops }) => {
    return stops.slice(1).map((stop, at): [View, View] => [stops[at]?.view ?? stop.view, stop.view]);
  });
}

/** Legs between any two views of a world, as far apart as they come. Each goes over an instant at which something changes. */
function randomLegs(world: World, count: number): [View, View][] {
  const whole = randomWholes(104n);
  const pick = <T>(list: readonly T[]) => list[whole(0, list.length)] as T;
  const views = randomViews(world);
  const [start, present] = [inFinest(world.release.start), inFinest(world.release.present)];
  const instants = instantsOf(world).filter((instant) => {
    return start + CENTURY < instant && instant < present - CENTURY;
  });
  const years = () => (CENTURY * BigInt(whole(1, 1_000))) / 1_000n;
  return Array.from({ length: count }, () => {
    const instant = pick(instants);
    const [before, after] = [
      { ...pick(views), date: dateInFinest(instant - years()) },
      { ...pick(views), date: dateInFinest(instant + years()) },
    ];
    return whole(0, 2) === 0 ? [before, after] : [after, before];
  });
}

/** The shares of a leg at which something in the world begins, ends or changes. */
function instantsOn(world: World, from: View, to: View): number[] {
  const [first, last] = [inFinest(from.date), inFinest(to.date)];
  return instantsOf(world)
    .map((instant) => Number(instant - first) / Number(last - first))
    .filter((share) => 0 < share && share < 1)
    .toSorted((a, b) => a - b);
}

/** The shares of a leg at which the ground comes or goes by the width. */
function joinsOn(world: World, way: Way, from: View, to: View, instants: readonly number[]): number[] {
  const places = [0, ...instants, 1];
  return places.slice(1).flatMap((end, at) => {
    const start = places[at] ?? 0;
    const join = joinOf(world, way((start + end) / 2));
    const share = Math.log(join / from.width) / Math.log(to.width / from.width);
    return start < share && share < end ? [share] : [];
  });
}

/** What stands in for the chosen thing. */
function standsIn(world: World, { chosen, date }: View): string {
  return aboutAt(world, chosen, date).about;
}

/**
 * Over a very small step across a place, the picture changes no more than in the steps on either side. How far away its
 * middle lies cannot be seen, so one and the same body is watched instead.
 */
function expectNoJump(world: World, way: Way, share: number, body: Id): void {
  const seen = [-3, -1, 1, 3].map((steps) => {
    const view = way(Math.min(1, Math.max(0, share + steps * STEP)));
    const picture = pictureOf(world, view);
    const place = middleOf(world, body, view.date);
    const [right, up] = seenAt(picture, place);
    // How near to the eye it lies can be seen in perspective, and so can from where that is told.
    const told = [widthBeside(picture, place), picture.width].map((width) =>
      Math.log2(Math.abs(width) / view.width),
    );
    return [right, up, ...told, picture.perspective, ...picture.eye.flat().map(toNumber)];
  });
  const [before = 0, across = 0, after = 0] = seen.slice(1).map((next, at) => {
    return Math.hypot(...next.map((number, axis) => number - (seen[at]?.[axis] ?? 0)));
  });
  expect(across).toBeLessThan(2 * Math.max(before, after) + 1e-6);
}
