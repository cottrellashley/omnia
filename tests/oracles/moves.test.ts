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
import { frameOf, groundOf, middleOf, onGround } from './pin.ts';
import { toNumber } from './precise.ts';
import { dateIn, inOne } from './time.ts';
import { dot, subtract } from './vectors.ts';

/*
 * A world whose pictures can be worked out by hand. The star stands 1,000 m from the middle of all, and the planet
 * 100 m to the right of the star. The planet is tipped over by a quarter turn, so that its up points to the right too.
 * Its ground comes in front at a width of 4.5 m, but there is no ball before the second of January. The ground goes
 * round once in four days, and a plate goes 10 degrees further round on it each day.
 *
 * The others show ways in that begin at different widths. The core lies in the very middle of all and leans, with a
 * globe in it. The outer lies further from the near than the near from the middle of all. The rolled lies in the
 * tilted, and the ups of those two and of all point all round the picture. The meteor comes down on the planet at six in
 * the morning of the second of January, and is a stone from then on.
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
      thing('town', 'parent: block:hand/planet\nplace: { ground: [40, 20] }', 'start: 2000-01-02 00:00'),
      thing('core', 'parent: block:hand/all\nframe: { lean: { by: 60, toward: 0 } }'),
      thing('globe', 'parent: block:hand/core\nplace: { point: [0, 0, 100] }'),
      thing('near', 'parent: block:hand/all\nplace: { point: [300, 0, 0] }'),
      thing('outer', 'parent: block:hand/near\nplace: { point: [0, 0, 1000] }'),
      thing(
        'tilted',
        'parent: block:hand/all\nplace: { point: [300, 0, 0] }\nframe: { lean: { by: 20, toward: 0 } }',
      ),
      thing(
        'rolled',
        'parent: block:hand/tilted\nplace: { point: [200, 0, 0] }\nframe: { lean: { by: 170, toward: 0 } }',
      ),
      thing(
        'meteor',
        'parent: block:hand/planet\nplace: { point: [0, 0, 50] }\nbecomes: block:hand/stone',
        'start: 1999-01-01 00:00, end: 2000-01-02 06:00',
      ),
      thing('stone', 'parent: block:hand/planet\nplace: { ground: [10, 50] }', 'start: 2000-01-02 06:00'),
      `
descent: block:hand/stone
from: [{ thing: block:hand/meteor }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
phases: [{ radius: 0.1, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: map on a globe
of: block:hand/planet
life: { start: 2000-01-02 00:00 }
detail: 0.01
plates:
  - name: lid
    pole: [0, 90]
    turns: [{ date: 2000-01-02 00:00, by: 0 }, { date: 2000-01-12 00:00, by: 100 }]
layers: [{ name: land, look: plain, change: jumps, keys: [{ shapes: [] }] }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
      `
part: body
of: block:hand/globe
phases: [{ radius: 0.1, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
]);

function thing(name: string, rest: string, life = 'start: 1999-01-01 00:00'): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { ${life} }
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
const noon = (day: number) => ({ day, nanoseconds: 43_200_000_000_000 });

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

test('what lies round a thing is never behind it on the way in', () => {
  const at = (name: string, width: number) => pictureOf(HAND, viewOf(name, width));
  expectSeen(at('outer', 4_000), 4_000, { all: [0, 0] });
  // Halfway in to the outer, the near is halfway in as well, though its own way begins at 1,200 m.
  expectSeen(at('outer', 2_000), 2_000, { outer: [0.075, 0.25], near: [0.075, -0.25] });
  expectSeen(at('outer', 1_000), 1_000, { outer: [0, 0] });
  // The core has no way in of its own, and its up is there once the globe is in the middle.
  const top = (width: number) => at('globe', width).eye[1].map(toNumber);
  const toTheRight = (degrees: number) => near([Math.sin(degrees * DEGREE), 0, Math.cos(degrees * DEGREE)]);
  expect(top(400)).toEqual(toTheRight(0));
  expect(top(200)).toEqual(toTheRight(30));
  for (const width of [100, 10, 4.5, 4.4]) expect(top(width)).toEqual(toTheRight(60));
});

test('the top turns without a jump where two ways in overlap', () => {
  // Seen from the up of the rolled, that of the tilted lies 190 degrees to the right, and that of all 170.
  const tops = Array.from({ length: 193 }, (_, step) => {
    return pictureOf(HAND, viewOf('rolled', 1_600 * 2 ** (-step / 64)));
  });
  const turns = tops.slice(1).map((picture, at) => turnBetween(tops[at] ?? picture, picture));
  expect(turns.reduce((sum, turn) => sum + turn)).toBeCloseTo(190, 9);
  expect(Math.max(...turns.map(Math.abs))).toBeLessThan(2.5);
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
  // With nothing left over, a drag leaves nothing over. The other pairs wait for the way back.
  const waiting = { stars: ALONG_Y, ground: [10, 20] } as const;
  expect(dragged(HAND, viewOf('star', 200, waiting), [-60, 30])).toEqual(
    near(viewOf('star', 200, { ...waiting, stars: [-60, 30] })),
  );
});

test('a drag never changes over which way round the top still has to turn', () => {
  // The eye crosses the plane of the two ups, between the star's and the planet's, where the one is seen opposite the
  // other. Three quarters of the way in by doublings, 5 parts of 32 of that turn are still to go.
  const width = 400 * 2 ** -1.5;
  const before = viewOf('planet', width, { stars: [179, 45] });
  const after = dragged(HAND, before, [-179, 45]);
  expect(Math.abs(turnBetween(pictureOf(HAND, before), pictureOf(HAND, after)))).toBeLessThan(3);
  expect(after.away).toEqual(near({ since: width, by: [0, 0, 0], turned: (360 * 5) / 32 }));
  // The way back undoes it, and the way in lets go of it.
  expect(dragged(HAND, after, [179, 45])).toEqual(near(before));
  expect(zoomed(HAND, after, width / 16).away).toBeUndefined();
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
  const before = viewOf('planet', 2, { stars: [-90, 20] }, { date: noon(0) });
  const after = dated(HAND, before, noon(1));
  expect(after).toEqual(near({ ...before, angles: { stars: [-90, 20], ground: [-90, 20] }, date: noon(1) }));
  // Back over midnight the eye stands as it did, whatever the ground pair has become since.
  expect(dated(HAND, after, noon(0)).angles.stars).toEqual(near([-90, 20]));
  const moved = { ...after, angles: { ...after.angles, ground: [10, -30] } } as const;
  expect(dated(HAND, moved, noon(0)).angles.stars).toEqual(near([10, -30]));
});

test('a view with no pair for the ground stays over the same place as the date moves', () => {
  const later = dated(HAND, viewOf('planet', 1), { day: 2, nanoseconds: 0 });
  expect(later.angles).toEqual(near({ stars: ALONG_Y, ground: [-90, 0] }));
  expectOver(later, [-90, 0]);
  expectOver(dated(HAND, later, { day: 9, nanoseconds: 1 }), [-90, 0]);
});

test('something on the ground comes to the middle at once when its ground comes, and goes at once when that goes', () => {
  // On the first of January there is no ground yet, and the planet stands in for the town.
  const before = viewOf('town', 1, { stars: ALONG_Y }, { date: noon(0) });
  expectSeen(pictureOf(HAND, before), 1, { planet: [0, 0] });
  const after = dated(HAND, before, noon(1));
  expectOver(after, [40, 20]);
  // The pair for the ground is written down as it comes, and the pair of the stars waits.
  const waiting = { ...before, angles: { stars: ALONG_Y, ground: ALONG_Y } };
  expect(after).toEqual(near({ ...waiting, date: noon(1) }));
  expect(dated(HAND, after, noon(0))).toEqual(near(waiting));
});

test('where something on the ground stands in for a thing in space, the date converts nothing', () => {
  const early = { day: 1, nanoseconds: 1 };
  const view = viewOf('meteor', 1, { stars: [-60, 10] }, { date: early });
  const after = dated(HAND, view, noon(1));
  expectOver(after, [10, 50]);
  expect(after.angles.stars).toEqual([-60, 10]);
  // The way back leads to the same picture, with something left over as well.
  const away = { since: 1, by: [0.1, 0.2, 0.3], turned: 25 } as const;
  for (const before of [view, { ...view, away }]) {
    const back = dated(HAND, dated(HAND, before, noon(1)), early);
    expectSame(HAND, back, before);
    expect(back.away).toEqual(before.away);
  }
});

test('a pin that rides a plate keeps its place over the join, by the width and by the date', () => {
  const rides = (day: number) => ({ rides: { plate: 'lid', on: { day, nanoseconds: 0 } } });
  // Two days after the place lay at longitude 0, the plate has carried it 20 degrees on.
  const view = viewOf(
    'planet',
    1,
    { stars: ALONG_Y, ground: [0, 0] },
    { pin: { follows: 'place', ...rides(1) }, date: { day: 3, nanoseconds: 0 } },
  );
  expectOver(view, [20, 0]);
  const again = zoomed(HAND, zoomed(HAND, view, 10), 1);
  expectOver(again, [20, 0]);
  expect(again.pin).toEqual({ follows: 'place', ...rides(3) });
  expectOver(dated(HAND, again, { day: 5, nanoseconds: 0 }), [40, 0]);
  // It is the same once the ground has gone and come back.
  const back = dated(HAND, dated(HAND, again, noon(0)), view.date);
  expectOver(back, [20, 0]);
  expect(back.pin).toEqual({ follows: 'place', ...rides(1) });
});

test('straight above a pole, the pair at the join comes from the picture that the view is on its way to', () => {
  const turned = { since: 10, by: [0.1, 0, 0], turned: 40 } as const;
  const view = { ...viewOf('planet', 10, { stars: [30, 90] }), away: turned };
  const [out, close] = [zoomed(HAND, view, 4.5), zoomed(HAND, view, 4.5 * (1 - 2 ** -53))];
  expect(close.angles.ground).toEqual(near([30, 90]));
  expect(close.away).toEqual(turned);
  expectSame(HAND, close, out);
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const clicks = randomClicks(world, 20);
  const views = randomViews(world);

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
    for (const view of [...clicks.map(({ view, id }) => clicked(world, view, id)), ...views]) {
      const { radius } = groundOf(world, view) ?? {};
      if (!radius) continue;
      const outside = limits.pictures.groundJoin.atRadii * radius;
      const inside = outside * (1 - 2 ** -53);
      const [out, close] = [zoomed(world, view, outside), zoomed(world, view, inside)];
      expect([frameOf(world, out), frameOf(world, close)]).toEqual(['stars', 'ground']);
      expectSame(world, zoomed(world, out, inside), out);
      expectSame(world, zoomed(world, close, outside), close);
    }
  });

  test('another date and back gives the same picture, whatever starts, ends or changes in between', () => {
    const [first, last] = [
      world.things.find(({ parent }) => !parent)?.life.start.date,
      world.release.present,
    ];
    for (const [at, view] of views.entries()) {
      for (const date of [first, last, views[at - 1]?.date]) {
        if (!date) continue;
        const back = dated(world, dated(world, view, date), view.date);
        expectSame(world, back, view);
        expect(back.away).toEqual(view.away);
      }
    }
  });

  test('a body that is chosen is seen from the same side over every date on which a ball comes, goes or changes', () => {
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

/**
 * Views of every thing, one with each sort of pin, between any two instants of the world. Many of the things are not there,
 * and something else stands in. A pin on a place rides a plate where there is one. Half of the views have something left
 * over.
 */
function randomViews(world: World): View[] {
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
    const place: View['pin'] = { follows: 'place', ...(plate && { rides: { plate, on: moment() } }) };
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

/** How far the top has turned from one picture to another, in degrees to the right. */
function turnBetween({ eye: [right, up] }: Picture, { eye: [, top] }: Picture): number {
  return Math.atan2(toNumber(dot(top, right)), toNumber(dot(top, up))) / DEGREE;
}

/** The eye of a view stands straight over a place on the ground of the planet. */
function expectOver(view: View, ground: Pair): void {
  const picture = pictureOf(HAND, view);
  const above = subtract(
    onGround(HAND, 'block:hand/planet', { ground }, view.date),
    middleOf(HAND, 'block:hand/planet', view.date),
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
