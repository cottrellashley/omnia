import { expect } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
import { aboutAt } from './about.ts';
import { viewOf } from './by-hand.ts';
import { isDuring } from './exists.ts';
import { groundUnder, placeOnGround } from './ground.ts';
import { clicked, zoomed } from './moves.ts';
import { pictureOf, seenAt } from './picture.ts';
import { frameOf, middleOf } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateIn, inOne } from './time.ts';
import { dot, subtract } from './vectors.ts';

/* Views of a world in which a person might stand, and what makes two of them the same. */

export interface Click {
  readonly view: View;
  /** What is clicked. It can be seen in the picture of the view. */
  readonly id: string;
}

/** Walks through a world, by clicks on what is seen and zooms of up to four doublings. They are the same on every run. */
export function randomClicks(world: World, count: number): Click[] {
  const whole = randomWholes(12n);
  const share = () => whole(0, 2 ** 53) / 2 ** 53;
  const pair = (): Pair => [share() * 360 - 180, share() * 180 - 90];
  const clicks: Click[] = [];
  while (clicks.length < count) {
    const date = {
      day: whole(-300_000, world.release.present.day),
      nanoseconds: whole(0, 86_400_000_000_000),
    };
    const there = world.things.filter(({ life }) => isDuring(life, date)).map(({ id }) => id);
    const chosen = there[whole(0, there.length)] ?? '';
    let view = viewOf('', 10 ** (3 + 12 * share()), { stars: pair(), ground: pair() }, { chosen, date });
    for (let step = 0; step < 3; step += 1) {
      const seen = there.filter((id) => id !== view.chosen && isSeen(world, view, id));
      const id = seen[whole(0, Math.max(seen.length, 1))];
      if (id === undefined) break;
      clicks.push({ view, id });
      view = zoomed(world, clicked(world, view, id), view.width * 2 ** (8 * share() - 4));
    }
  }
  return clicks.slice(0, count);
}

/**
 * Views of every thing, one with each sort of pin, between any two instants of the world. Many of the things are not there,
 * and something else stands in. A pin on a place rides a plate where there is one. Half of the views have something left
 * over.
 */
export function randomViews(world: World): View[] {
  const whole = randomWholes(31n);
  const share = () => whole(0, 2 ** 53) / 2 ** 53;
  const pair = (): Pair => [share() * 360 - 180, share() * 180 - 90];
  const { things, parts, release } = world;
  const instants = [
    ...[...things, ...parts].flatMap(({ life }) => [life?.start.date, life?.end?.date]),
    ...parts.flatMap((part) => (part.kind === 'body' ? part.phases.map(({ date }) => date?.date) : [])),
    release.present,
  ]
    .flatMap((date) => (date ? [inOne(date)] : []))
    .sort((a, b) => (a < b ? -1 : 1));
  const moment = () => {
    const at = whole(1, instants.length);
    const [from = 0n, to = 0n] = instants.slice(at - 1, at + 1);
    return dateIn(from + ((to - from) * BigInt(whole(0, 1_000))) / 1_000n);
  };
  return things.flatMap(({ id: chosen }) => {
    const { body } = groundUnder(world, chosen, release.present) ?? {};
    const [plate] = parts.flatMap((part) => {
      return part.kind === 'map on a globe' && part.of === body ? part.plates.map(({ name }) => name) : [];
    });
    const place: View['pin'] = { follows: 'place', ...(plate && { rides: plate }) };
    return [{ follows: 'body' } as const, place].map((pin) => {
      const date = moment();
      const { radius } = groundUnder(world, aboutAt(world, chosen, date).about, date) ?? {};
      const width = radius ? radius * 2 ** (10 * share() - 2) : 10 ** (3 + 14 * share());
      const view = viewOf('', width, { stars: pair(), ground: pair() }, { chosen, pin, date });
      const by = [share(), share(), frameOf(world, view) === 'stars' ? share() : 0] as const;
      const away = { since: width * 2 ** (6 * share() - 3), by, turned: 360 * share() - 180 };
      return share() < 0.5 ? view : { ...view, away };
    });
  });
}

/** Whether the middle of a thing lies in the picture, and not on the far side of the globe that it lies on. */
export function isSeen(world: World, view: View, id: string): boolean {
  const picture = pictureOf(world, view);
  const place = middleOf(world, id, view.date);
  const [right, up] = seenAt(picture, view.width, place);
  const { body } = (placeOnGround(world, id) && groundUnder(world, id, view.date)) || {};
  const isBehind =
    body !== undefined && dot(subtract(place, middleOf(world, body, view.date)), picture.eye[2]) < 0n;
  return !isBehind && Math.max(Math.abs(right), Math.abs(up)) < 0.5;
}

/** Two views that show the same picture, to a billionth of its width. */
export function expectSame(world: World, view: View, other: View): void {
  const { middle } = pictureOf(world, view);
  const [right, up] = seenAt(pictureOf(world, other), other.width, middle);
  expect([right, up]).toEqual([expect.closeTo(0, 9), expect.closeTo(0, 9)]);
  expectSameEye(world, view, other);
}

/** The same right, up and way to the eye. From 2 on, it is the way to the eye alone. */
export function expectSameEye(world: World, view: View, other: View, from = 0): void {
  const [one, two] = [view, other].map((either) =>
    pictureOf(world, either).eye.slice(from).flat().map(toNumber),
  );
  expect(one).toEqual(two?.map((length) => expect.closeTo(length, 9)));
}
