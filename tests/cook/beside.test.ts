import { expect, test } from 'vitest';
import type { CoverEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Part } from '../../contract/parts.ts';
import type { Thing } from '../../contract/things.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { topOf } from '../../cook/cover/areas.ts';
import { claimsFor } from '../../cook/cover/claims.ts';
import { wholeOf } from '../../cook/cover/promises.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { besidePicture, coversPicture } from '../oracles/balls.ts';
import { isDuring } from '../oracles/exists.ts';
import { ballAt, thingIn } from '../oracles/ground.ts';
import { drawnAt, pictureOf, seenAt, widthAt } from '../oracles/picture.ts';
import { lengthOf, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { subtract } from '../oracles/vectors.ts';
import { randomWholes } from '../random.ts';
import { smallWorld } from './cooked.ts';
import type { Random } from './shapes.ts';

/*
 * What the index of cover says of things in space, held against the picture of a view, as the oracle has it. The worlds
 * are made up at random: things in things, at a point or on an orbit, with a ball or without one, each with a life.
 */

const { groundJoin } = limits.pictures;

/** How far a picture of 16 to 9 goes from its middle to each side, and up and down. */
const REACH = [8 / 9, 1 / 2] as const;

test('where the index says "picture", something is in it from every side, and where it says "nothing" all is far off', () => {
  const random = randomWholes(152n);
  const counts = { picture: 0, diagram: 0, nothing: 0, 'not made yet': 0 };
  for (let round = 0; round < 400; round += 1) {
    const world = randomSpace(random);
    const block = blockOf(world);
    const claims = new Map(block.things.map((id) => [id, claimsFor(block, id)]));
    for (let look = 0; look < 12; look += 1) {
      const chosen = pick(random, block.things);
      const { dates, widths } = wholeOf(block, chosen);
      const [from, to] = [inOne(dates.from), inOne(dates.to)];
      const date = dateIn(from + ((to - from) * BigInt(random(0, 1000))) / 1000n);
      const least = Math.max(widths.from, 1e3);
      const most = Math.min(topOf(widths), 1e13);
      const width = least * (most / least) ** (random(0, 1000) / 1000);
      const shows = saidAt(claims.get(chosen) ?? [], date, width);
      counts[shows] += 1;
      const seen = seenIn(world, viewFrom(random, world, chosen, date, width));
      const where = JSON.stringify({ round, look, chosen, date, width, shows, seen });
      if (shows === 'picture')
        expect(
          seen.some(({ isIn }) => isIn),
          where,
        ).toBe(true);
      const near = seen.filter(({ isEmpty, gap }) => !isEmpty && gap < Math.hypot(...REACH));
      if (shows === 'nothing') expect(near, where).toEqual([]);
    }
  }
  // Each answer was heard often enough to be tried.
  expect(Math.min(counts.picture, counts.nothing, counts['not made yet'])).toBeGreaterThan(200);
});

/** What the index says at a date and a width. */
function saidAt(claims: readonly CoverEntry[], date: ExactDate, width: number): CoverEntry['shows'] {
  const claim = claims.find(({ dates, widths }) => {
    const isThen = compareDates(dates.from, date) <= 0 && compareDates(date, dates.to) < 0;
    return isThen && widths.from <= width && width < topOf(widths);
  });
  if (claim) return claim.shows;
  throw new Error('The index says nothing at all of this date and this width.');
}

interface Seen {
  readonly id: Id;
  /** Whether a recipe says that nothing is there. The name of the thing shows all the same. */
  readonly isEmpty: boolean;
  /** Whether it is in the picture: the edge of a ball, or the middle of a mark. What goes clear counts as well. */
  readonly isIn: boolean;
  /** How far it is from what the eye looks at, in widths of the picture. */
  readonly gap: number;
}

/**
 * What is there at the date of a view, and where the oracle has it. The chosen thing and those round it have no mark in
 * the picture of what lies in them. Only their balls show.
 */
function seenIn(world: World, view: View): Seen[] {
  const picture = pictureOf(world, view);
  const round = [...withThoseRound(world, view.chosen)];
  return world.things.flatMap(({ id, life, material }) => {
    if (!isDuring(life, view.date)) return [];
    const place = middleOf(world, id, view.date);
    const [at, { perspective }] = [seenAt(picture, place), picture];
    const radius = (ballAt(world, id, view.date)?.radius ?? 0) / view.width;
    const gap = toNumber(lengthOf(subtract(place, picture.middle))) / view.width - radius;
    const isEmpty = radius === 0 && material === 'nothing';
    // A ball is only a mark where the view is wide enough there.
    if (radius === 0 || widthAt(world, picture, id, view.date) >= groundJoin.atRadii * radius * view.width) {
      const drawn = drawnAt(picture, place)?.map(Math.abs);
      const isIn = drawn?.every((far, on) => far <= (REACH[on] ?? 0)) ?? false;
      return round.includes(id) ? [] : [{ id, isEmpty, isIn, gap }];
    }
    const isFull = coversPicture(at, radius * 0.999, perspective, REACH);
    return [{ id, isEmpty, isIn: !isFull && besidePicture(at, perspective, REACH) <= radius, gap }];
  });
}

function* withThoseRound(world: World, id: Id): Generator<Id> {
  yield id;
  const { parent } = thingIn(world, id);
  if (parent !== undefined) yield* withThoseRound(world, parent);
}

function viewFrom(random: Random, world: World, chosen: Id, date: ExactDate, width: number): View {
  return {
    release: world.release.name,
    chosen,
    pin: { follows: 'body' },
    angles: { stars: [random(-180, 180), random(-90, 91)] },
    width,
    date,
    pace: { days: 0, nanoseconds: 0 },
    layers: [],
    marks: [],
  };
}

const [SPACE, GLOBE] = smallWorld().things;
const [BALL] = smallWorld().parts;

/** A world of things in things. What lies deeper is smaller, and lies closer to the middle of what it lies in. */
function randomSpace(random: Random): World {
  if (!SPACE || !GLOBE || BALL?.kind !== 'body') throw new Error('The small world has all of these.');
  const { place: _, ...thing } = GLOBE;
  const things: Thing[] = [];
  const parts: Part[] = [];
  const add = (deep: number, parent?: Thing, radiusOfParent = 0) => {
    const id = `block:small/${things.length}`;
    // About as far from a parent that is a ball as a craft goes that flies low round it, or much further off.
    const reach = 10 ** (11 - 2 * deep);
    const isLow = radiusOfParent > 0 && random(0, 2) === 0;
    const distance = isLow ? (radiusOfParent * random(101, 160)) / 100 : (reach * random(1, 100)) / 100;
    const life = parent && random(0, 3) === 0 ? within(random, parent.life) : (parent ?? SPACE).life;
    const made: Thing = {
      ...(parent ? { ...thing, parent: parent.id } : SPACE),
      id,
      life,
      ...(random(0, 2) === 0 && { material: 'nothing' }),
      ...(parent && random(0, 4) > 0 && { place: randomPlaceAt(random, distance) }),
    };
    things.push(made);
    const isBall = random(0, 2) === 0 && parent !== undefined;
    const radius = isLow ? (distance - radiusOfParent) / 2 : (reach * random(1, 30)) / 1000;
    if (isBall) {
      parts.push({ ...BALL, of: id, phases: [{ ...BALL.phases[0], radius, surface: 'not stable' }] } as Part);
    }
    const count = deep === 0 ? random(1, 4) : random(0, 4 - deep);
    for (let child = 0; child < count; child += 1) add(deep + 1, made, isBall ? radius : 0);
  };
  add(0);
  return { ...smallWorld(), things, parts, happenings: [], descents: [], journeys: [] };
}

function randomPlaceAt(random: Random, distance: number): NonNullable<Thing['place']> {
  const [turn, rise] = [random(0, 6283) / 1000, random(-1570, 1571) / 1000];
  if (random(0, 2) === 0) {
    const flat = distance * Math.cos(rise);
    return { point: [flat * Math.cos(turn), flat * Math.sin(turn), distance * Math.sin(rise)] };
  }
  const period = { days: random(1, 10_000), nanoseconds: 0 };
  const zero = { day: random(-10_000, 0), nanoseconds: 0 };
  return {
    orbit: { radius: distance, period, zero, lean: { by: random(0, 180), toward: random(-180, 180) } },
  };
}

/** Some years within a life, up to its end. */
function within(random: Random, life: Thing['life']): Thing['life'] {
  const from = life.start.date.day;
  const to = life.end?.date.day ?? 0;
  const [start, end] = [random(from, to), random(from, to)].sort((a, b) => a - b) as [number, number];
  const on = (day: number) => ({ date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } });
  return { start: on(start), end: on(end + 1) };
}

function pick<Any>(random: Random, all: readonly Any[]): Any {
  return all[random(0, all.length)] as Any;
}
