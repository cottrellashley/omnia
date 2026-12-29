import { expect } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { Away, View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
import { aboutAt } from './about.ts';
import { viewOf } from './by-hand.ts';
import { isDuring } from './exists.ts';
import { groundUnder, placeOnGround } from './ground.ts';
import { clicked, instantsOf, zoomed } from './moves.ts';
import { drawnAt, facesEye, type Picture, pictureOf, placeAt } from './picture.ts';
import { frameOf, middleOf } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateInFinest, inFinest, toldIn } from './time.ts';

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
  const instants = [...instantsOf(world), inFinest(release.present)].sort((a, b) => (a < b ? -1 : 1));
  const moment = () => {
    const at = whole(1, instants.length);
    const [from = 0n, to = 0n] = instants.slice(at - 1, at + 1);
    return dateInFinest(from + toldIn((to - from) * BigInt(whole(0, 1_000)), 1_000n));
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
  const [right, up] = drawnAt(picture, place) ?? [Number.POSITIVE_INFINITY, 0];
  const { body } = (placeOnGround(world, id) && groundUnder(world, id, view.date)) || {};
  const isBehind = body !== undefined && !facesEye(picture, place, middleOf(world, body, view.date));
  return !isBehind && Math.max(Math.abs(right), Math.abs(up)) < 0.5;
}

/** Places in a picture: its middle, one before that and to the left of it, and one far behind it and to the right. */
const SEEN: readonly Away['by'][] = [
  [0, 0, 0],
  [-0.2, 0.15, 0.6],
  [1.5, -1, -3],
];

/** Two views that show the same picture, to a billionth of its width. What is drawn where in the one is there in the other. */
export function expectSame(world: World, view: View, other: View): void {
  const [one, two] = [view, other].map((either) => pictureOf(world, either)) as [Picture, Picture];
  const digits = Math.min(digitsOf(view, one), digitsOf(other, two));
  for (const at of SEEN) {
    const place = placeAt(one, at);
    const [here, there] = [one, two].map((picture) => drawnAt(picture, place) ?? []);
    expect(there).toEqual(here?.map((widths) => expect.closeTo(widths, digits)));
  }
  expectSameEye(world, view, other);
}

/**
 * To how many digits a view says where in its picture something is drawn, in widths. There are nine, unless the way to what
 * a click has chosen is more than half a million widths long. A view holds that way to some 15 digits and to no more.
 */
export function digitsOf({ away, width: wide }: View, { width, perspective }: Picture): number {
  if (!away) return 9;
  const deeper = perspective > 0 ? Math.abs(wide - width) / perspective : 0;
  const far = (Math.hypot(...away.by) * away.since + deeper) / width;
  return Math.min(9, 15 - Math.log10(Math.max(1, 2 * far)));
}

/** The same right, up and way to the eye. From 2 on, it is the way to the eye alone. */
export function expectSameEye(world: World, view: View, other: View, from = 0): void {
  const [one, two] = [view, other].map((either) =>
    pictureOf(world, either).eye.slice(from).flat().map(toNumber),
  );
  expect(one).toEqual(two?.map((length) => expect.closeTo(length, 9)));
}
