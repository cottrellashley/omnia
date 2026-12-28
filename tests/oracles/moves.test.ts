import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import { aboutAt } from './about.ts';
import { isDuring } from './exists.ts';
import { groundUnder, placeOnGround } from './ground.ts';
import { clicked, dated, dragged, zoomed } from './moves.ts';
import { type Picture, pictureOf, seenAt } from './picture.ts';
import { frameOf, middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateIn, inOne } from './time.ts';
import { dot, subtract } from './vectors.ts';

/*
 * A world whose pictures can be worked out by hand. The star stands 1,000 m from the middle of all, and the planet
 * 100 m to the right of the star. The planet is tipped over by a quarter turn, so that its up points to the right too.
 * Its ground comes in front at a width of 4.5 m, but there is no ball before the second of January. The ground goes
 * round once in four days.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e6 }
account: made up
first view: { chosen: block:hand/star, angles: { stars: [-90, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', ''),
      thing('star', 'parent: block:hand/all\nplace: { point: [1000, 0, 0] }'),
      thing(
        'planet',
        'parent: block:hand/star\nplace: { point: [100, 0, 0] }\nframe:\n  lean: { by: 90, toward: 0 }\n  turn: { period: 4 days, zero: 2000-01-02 00:00 }',
      ),
      thing('behind', 'parent: block:hand/star\nplace: { point: [20, 5000, 0] }'),
      thing('town', 'parent: block:hand/planet\nplace: { ground: [40, 20] }', '2000-01-02'),
      `
part: body
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
phases: [{ radius: 0.1, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
]);

function thing(name: string, rest: string, start = '1999-01-01'): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { start: ${start} 00:00 }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

/** The eye looks along y, with x to the right and z at the top. The planet has the same pair, and x at the top. */
const ALONG_Y: Pair = [-90, 0];
/** Midnight on 2 January. The ground of the planet then lies along its axes. */
const DAY = { day: 1, nanoseconds: 0 };
const DEGREE = Math.PI / 180;

test('on the way in, the middle goes from what lies round a thing to the thing, and the top to its own up', () => {
  const at = (width: number) => pictureOf(HAND, viewOf('planet', width));
  expectSeen(at(400), 400, { star: [0, 0], planet: [0.25, 0] });
  // Halfway there the picture is turned by an eighth. The planet lies 50 m from the middle, halfway up to the right.
  const eighth = 0.25 * Math.SQRT1_2;
  expectSeen(at(200), 200, { star: [-eighth, -eighth], planet: [eighth, eighth] });
  expectSeen(at(100), 100, { star: [0, -1], planet: [0, 0] });
  // Far out it is the middle of all.
  expectSeen(at(4_000), 4_000, { all: [0, 0], star: [0.25, 0] });
});

test('a click moves nothing, and what it leaves over wears off on the way in and on the way out', () => {
  const view = clicked(HAND, viewOf('star', 200), 'block:hand/planet');
  expectSeen(pictureOf(HAND, view), 200, { star: [0, 0], planet: [0.5, 0] });
  // The view is on its way to a middle halfway between the two, in a picture that is turned by an eighth.
  expect(view).toEqual(
    near({ ...viewOf('planet', 200), away: { since: 200, by: [0.25, 0, 0], turned: -45 } }),
  );

  // One doubling is a quarter of the four that it takes. By then 5 parts of 32 are gone.
  const left = 27 / 32;
  const further = pictureOf(HAND, zoomed(HAND, view, 100));
  expectSeen(further, 100, { planet: [0.25 * left, 0] });
  // The top has gone from the star's up toward the planet's, which lies a quarter turn to the right of it.
  expect(further.eye[1].map(toNumber)).toEqual(
    near([Math.cos(45 * left * DEGREE), 0, Math.sin(45 * left * DEGREE)]),
  );
  // On the way out, what is left stays as long as it is, so in the picture it shrinks by half as well.
  expectSeen(pictureOf(HAND, zoomed(HAND, view, 400)), 400, { star: [0.125 * left, 0] });

  // At a 16th and at 16 times the view is what it would be if it had been opened there, and it has forgotten the click.
  for (const width of [200 / 16, 200 * 16]) {
    const { away, ...rest } = zoomed(HAND, view, width);
    expect(away).toBeUndefined();
    expect(rest).toEqual(near(viewOf('planet', width)));
    expect(zoomed(HAND, rest, 200)).toEqual(near(viewOf('planet', 200)));
  }
});

test('after a drag, the place that was in the middle is still there, however far behind it the chosen thing lies', () => {
  const view = clicked(HAND, viewOf('star', 200), 'block:hand/behind');
  expect(view.away?.by).toEqual(near([0.1, 0, -25]));
  for (const side of [
    [-90, 0],
    [-60, 30],
    [100, -80],
  ] as const) {
    const after = dragged(HAND, view, side);
    expect(after.angles.stars).toEqual(near(side));
    expect(placeIn(pictureOf(HAND, after), 200, 'star')).toEqual(near([0, 0, 0]));
  }
  // With nothing left over, a drag leaves nothing over.
  expect(dragged(HAND, viewOf('star', 200), [-60, 30])).toEqual(
    near(viewOf('star', 200, { stars: [-60, 30] })),
  );
});

test('after a click on the ground, the eye goes from the place that it stands over to the thing, north at the top', () => {
  const view = clicked(HAND, viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] }), 'block:hand/town');
  expect(view.angles.ground).toEqual(near([0, 0]));
  expect(view.away).toEqual(near({ since: 1, by: [0, 0, 0], turned: 0 }));
  expectOver(view, [0, 0]);
  // On the way in, what is left shrinks with the width as well.
  const done = 1 - 27 / 64;
  expectOver(zoomed(HAND, view, 1 / 2), [40 * done, 20 * done]);
  expectOver(zoomed(HAND, view, 1 / 16), [40, 20]);
  expectOver(zoomed(HAND, view, 2), [(40 * 5) / 32, (20 * 5) / 32]);
});

test('where the ground comes in front, the eye sets off toward a chosen thing on it, and goes back on the way out', () => {
  const far = viewOf('town', 10);
  const close = zoomed(HAND, far, 2.25);
  expect(close.angles.ground).toEqual(near([-90, 0]));
  const done = 1 - 27 / 64;
  expectOver(close, [-90 + 130 * done, 20 * done]);
  expect(zoomed(HAND, close, 10).angles.stars).toEqual(near(far.angles.stars));
  // Once it stands over the town it stays there, on the way out as well.
  const there = zoomed(HAND, far, 0.1);
  expect(there.away).toBeUndefined();
  expectOver(there, [40, 20]);
  expect(zoomed(HAND, there, 10).angles.stars).toEqual(near([40, 20]));
});

test('where the date brings the ground in front, or takes it away, the picture stays as it is', () => {
  // The planet becomes a ball at midnight. By noon its ground has turned by an eighth, and the eye with it.
  const noon = (day: number) => ({ day, nanoseconds: 43_200_000_000_000 });
  const before = viewOf('planet', 2, { stars: [-90, 20] }, { date: noon(0) });
  const after = dated(HAND, before, noon(1));
  expect(after).toEqual(near({ ...before, angles: { stars: [-90, 20], ground: [-90, 20] }, date: noon(1) }));
  // Back over midnight the eye stands as it did, whatever the ground pair has become since.
  expect(dated(HAND, after, noon(0)).angles.stars).toEqual(near([-90, 20]));
  const moved = { ...after, angles: { ...after.angles, ground: [10, -30] } } as const;
  expect(dated(HAND, moved, noon(0)).angles.stars).toEqual(near([10, -30]));
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const clicks = randomClicks(world, 20);

  test('a click moves nothing, in the middle of a slide as well', () => {
    for (const { view, id } of clicks) expectSame(world, clicked(world, view, id), view);
  });

  test('what is clicked stays in the picture on the way in, and ends in the middle of it', () => {
    for (const { view, id } of clicks) {
      const after = clicked(world, view, id);
      const place = middleOf(world, id, view.date);
      const fromMiddle = (at: View) => {
        const [right, up] = seenAt(pictureOf(world, at), at.width, place);
        return Math.hypot(right, up);
      };
      const atFirst = fromMiddle(after);
      // As the middle leaves what lies round a thing, the thing is for a moment up to 0.3 widths further out.
      for (let step = 1; step <= 4; step += 1) {
        const on = zoomed(world, after, view.width * 2 ** -step);
        expect(fromMiddle(on)).toBeLessThan(atFirst + 0.3);
      }
      expect(fromMiddle(zoomed(world, after, 1))).toBeLessThan(1e-9);
    }
  });

  test('the picture is the same on both sides of the width at which the ground comes in front', () => {
    for (const { view, id } of clicks) {
      const { radius } = groundUnder(world, id, view.date) ?? {};
      if (!radius) continue;
      const outside = limits.pictures.groundJoin.atRadii * radius;
      const inside = outside * (1 - 2 ** -53);
      const after = clicked(world, view, id);
      const [out, close] = [zoomed(world, after, outside), zoomed(world, after, inside)];
      expect([frameOf(world, out), frameOf(world, close)]).toEqual(['stars', 'ground']);
      expectSame(world, zoomed(world, out, inside), out);
      expectSame(world, zoomed(world, close, outside), close);
    }
  });

  test('the eye stays as it stands over every date on which a ball comes, goes or changes, and back again', () => {
    const whole = randomWholes(5n);
    let joins = 0;
    for (const { of, life, phases } of world.parts.filter((part) => part.kind === 'body')) {
      const thing = world.things.find(({ id }) => id === of);
      const dates = [
        life?.start,
        life?.end,
        thing?.life.start,
        thing?.life.end,
        ...phases.map(({ date }) => date),
      ];
      for (const date of dates) {
        if (!date) continue;
        const [last, first] = [inOne(date.date) - 1n, inOne(date.date)].map(dateIn) as [ExactDate, ExactDate];
        for (const { radius } of phases) {
          const angles = {
            stars: [whole(-180, 180), whole(-90, 91)],
            ground: [whole(-180, 180), 0],
          } as const;
          // The width lies between the joins of a body that grows a little.
          const view = viewOf('', 44.9 * radius, angles, { chosen: of, date: last });
          const next = dated(world, view, first);
          if (frameOf(world, next) !== frameOf(world, view)) joins += 1;
          // What comes in the place of a thing may lie elsewhere and have another up. The eye stays on its side.
          const isItself = aboutAt(world, of, last).about === aboutAt(world, of, first).about;
          expectSameEye(world, next, view, isItself ? 0 : 2);
          expectSame(world, dated(world, next, last), view);
        }
      }
    }
    expect(joins).toBeGreaterThan(0);
  });
});

interface Click {
  readonly view: View;
  /** What is clicked. It can be seen in the picture of the view. */
  readonly id: string;
}

/** Walks through a world, by clicks on what is seen and zooms of up to four doublings. They are the same on every run. */
function randomClicks(world: World, count: number): Click[] {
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

/** Whether the middle of a thing lies in the picture, and not on the far side of the globe that it lies on. */
function isSeen(world: World, view: View, id: string): boolean {
  const picture = pictureOf(world, view);
  const place = middleOf(world, id, view.date);
  const [right, up] = seenAt(picture, view.width, place);
  const { body } = (placeOnGround(world, id) && groundUnder(world, id, view.date)) || {};
  const isBehind =
    body !== undefined && dot(subtract(place, middleOf(world, body, view.date)), picture.eye[2]) < 0n;
  return !isBehind && Math.max(Math.abs(right), Math.abs(up)) < 0.5;
}

/** Two views that show the same picture, to a billionth of its width. */
function expectSame(world: World, view: View, other: View): void {
  const { middle } = pictureOf(world, view);
  const [right, up] = seenAt(pictureOf(world, other), other.width, middle);
  expect([right, up]).toEqual([expect.closeTo(0, 9), expect.closeTo(0, 9)]);
  expectSameEye(world, view, other);
}

/** The same right, up and way to the eye. From 2 on, it is the way to the eye alone. */
function expectSameEye(world: World, view: View, other: View, from = 0): void {
  const [one, two] = [view, other].map((either) =>
    pictureOf(world, either).eye.slice(from).flat().map(toNumber),
  );
  expect(one).toEqual(two?.map((length) => expect.closeTo(length, 9)));
}

function placeIn(picture: Picture, width: number, name: string) {
  return seenAt(picture, width, middleOf(HAND, `block:hand/${name}`, DAY));
}

function expectSeen(
  picture: Picture,
  width: number,
  places: Readonly<Record<string, readonly number[]>>,
): void {
  for (const [name, place] of Object.entries(places)) {
    expect(placeIn(picture, width, name).slice(0, 2)).toEqual(near(place));
  }
}

/** The eye of a view stands straight over a place on the ground of the planet. */
function expectOver(view: View, ground: Pair): void {
  const picture = pictureOf(HAND, view);
  const above = subtract(
    onGround(HAND, 'block:hand/planet', { ground }, DAY),
    middleOf(HAND, 'block:hand/planet', DAY),
  );
  // The planet has a radius of 0.1 m.
  expect(picture.eye.map((axis) => toNumber(dot(above, axis)))).toEqual(near([0, 0, 0.1]));
}

/** The same thing, with every number in it only as near as ordinary numbers come. */
function near(thing: unknown): unknown {
  if (typeof thing === 'number') return expect.closeTo(thing, 10);
  if (Array.isArray(thing)) return thing.map(near);
  if (typeof thing !== 'object' || thing === null) return thing;
  return Object.fromEntries(Object.entries(thing).map(([field, held]) => [field, near(held)]));
}

function viewOf(
  name: string,
  width: number,
  angles: View['angles'] = { stars: ALONG_Y },
  rest: Partial<View> = {},
): View {
  return {
    release: 'made up',
    chosen: `block:hand/${name}`,
    pin: { follows: 'body' },
    angles,
    width,
    date: DAY,
    pace: STILL,
    layers: [],
    marks: [],
    ...rest,
  };
}
