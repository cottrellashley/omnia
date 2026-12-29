import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { aboutAt } from './about.ts';
import { ALONG_Y, DAY, expectOver, HAND, inFlat, midnight, near, noon, viewOf } from './by-hand.ts';
import { bodyUnder, comeTo, isStable, widthsOfLean } from './ground.ts';
import { tiltOf } from './lean.ts';
import { clicked, dated, dragged, ran, slid, zoomed } from './moves.ts';
import { drawnAt, fromAbove, type Picture, pictureOf, seenAt } from './picture.ts';
import { frameOf, groundAxes, groundOf, joinOf, lookingFrom, middleOf, sideFrom, turnedLeft } from './pin.ts';
import { toNumber } from './precise.ts';
import { inDegrees, side } from './sides.ts';
import { dateIn, inOne } from './time.ts';
import { dot } from './vectors.ts';
import { expectSame, expectSameEye, randomClicks, randomViews } from './walks.ts';

const DEGREE = Math.PI / 180;

/**
 * How much of its turn the top has done at a width, on its way from 800 m to 3.125 m. That takes eight doublings. After
 * one of them 3/64 - 2/512 of the turn is done, after two 12/64 - 16/512, and so on.
 */
const TURNED = { 400: 11 / 256, 200: 5 / 32, 100: 81 / 256, 50: 1 / 2, 25: 175 / 256 } as const;

/**
 * How far the middle has come at a width, on its way from 800 m to 100 m. That goes by the width itself, so four of its
 * seven parts are over at 400 m, and six at 200 m. After four of them 48/49 - 128/343 of the way are done.
 */
const SLID = { 400: 208 / 343, 200: 324 / 343 } as const;

/** Where a place lies in a picture that is turned to the left. */
function leftBy(degrees: number, across: number): Pair {
  return [across * Math.cos(degrees * DEGREE), across * Math.sin(degrees * DEGREE)];
}

test('on the way in, the middle goes from what lies round a thing to the thing, and the top to its own up', () => {
  const at = (width: number) => pictureOf(HAND, viewOf('planet', width));
  expectSeen(at(800), { star: [0, 0], planet: [0.125, 0] });
  // The middle is on its way, 100 m from the one to the other. The picture has begun to turn, by a quarter turn in all.
  const [far, close] = [90 * TURNED[400], 90 * TURNED[100]];
  const [gone, toGo] = [SLID[400] / 4, (1 - SLID[400]) / 4];
  expectSeen(at(400), { star: leftBy(far, -gone), planet: leftBy(far, toGo) });
  expectSeen(at(100), { star: leftBy(close, -1), planet: [0, 0] });
  // At a 32nd of the distance the planet's up is at the top. It points away from the star.
  expectSeen(at(3.125), { star: [0, -32], planet: [0, 0] });
  // Far out it is the middle of all.
  expectSeen(at(8_000), { all: [0, 0], star: [0.125, 0] });
});

test('the top comes to the up of a thing before its ground comes in front, however large its ball is', () => {
  // The young grows to 0.4 m, so its ground can come in front at 18 m. That is more than a 32nd of the 100 m to its star.
  const frame = { lean: { by: 90, toward: 0 } };
  const things = HAND.things.map((thing) => (thing.id === 'block:hand/young' ? { ...thing, frame } : thing));
  // It takes eight doublings as well, from 256 times that width on.
  for (const [doublings, turned] of [
    [0, 0],
    [1, TURNED[400]],
    [2, TURNED[200]],
    [8, 1],
  ] as const) {
    const { eye } = pictureOf({ ...HAND, things }, viewOf('young', 18 * 2 ** (8 - doublings)));
    const top = 90 * turned * DEGREE;
    expect(eye[1].map(toNumber)).toEqual(near([Math.sin(top), 0, Math.cos(top)]));
  }
});

test('the picture of a thing that became another comes to that one, with its up at the top', () => {
  // The pair is counted along the axes of the cloud. From there the planet is seen from the side that it is seen from.
  for (const width of [4_000, 400, 200, 100, 3.125]) {
    const [cloud, planet] = ['cloud', 'planet'].map((name) => pictureOf(HAND, viewOf(name, width)));
    expect(cloud?.middle).toEqual(planet?.middle);
    expect(cloud?.eye.flat().map(toNumber)).toEqual(near(planet?.eye.flat().map(toNumber)));
  }
});

test('an up that points right at the eye turns nothing, however the last digits of the angles fall', () => {
  // The eye looks down on the star from above. The up of the planet points to the right on the page of the star.
  for (const rounded of [0, 1e-15, -1e-15]) {
    for (const width of [400, 200, 100, 3.125]) {
      const { eye } = pictureOf(HAND, viewOf('planet', width, { stars: [-180, rounded] }));
      expect(eye.map((axis) => axis.map(toNumber))).toEqual(
        near([
          [0, -1, 0],
          [1, 0, 0],
          [0, 0, 1],
        ]),
      );
    }
  }
});

test('what lies round a thing is never behind it on the way in', () => {
  const at = (name: string, width: number) => pictureOf(HAND, viewOf(name, width));
  expectSeen(at('outer', 8_000), { all: [0, 0] });
  // Halfway in to the outer, the near is halfway in as well, though its own way begins at 2,400 m.
  expectSeen(at('outer', 4_500), { outer: [1 / 30, 1 / 9], near: [1 / 30, -1 / 9] });
  expectSeen(at('outer', 1_000), { outer: [0, 0] });
  // The core has no way in of its own, and its up comes to the top together with that of the globe.
  const top = (width: number) => at('globe', width).eye[1].map(toNumber);
  const toTheRight = (degrees: number) => near([Math.sin(degrees * DEGREE), 0, Math.cos(degrees * DEGREE)]);
  expect(top(800)).toEqual(toTheRight(0));
  expect(top(400)).toEqual(toTheRight(60 * TURNED[400]));
  expect(top(100)).toEqual(toTheRight(60 * TURNED[100]));
  for (const width of [3.125, 2.25, 2.2, 1]) expect(top(width)).toEqual(toTheRight(60));
});

test('the top turns without a jump where two ways in overlap', () => {
  // Seen from the up of the rolled, that of the tilted lies 190 degrees to the right, and that of all 170.
  const tops = Array.from({ length: 577 }, (_, step) => {
    return pictureOf(HAND, viewOf('rolled', 3_200 * 2 ** (-step / 64)));
  });
  const turns = tops.slice(1).map((picture, at) => turnBetween(tops[at] ?? picture, picture));
  expect(turns.reduce((sum, turn) => sum + turn)).toBeCloseTo(190, 9);
  // In the middle of a way it goes one and a half times as fast as it would without a gentle start and stop.
  expect(Math.max(...turns.map(Math.abs))).toBeLessThan((1.51 * 190) / 8 / 64);
});

test(
  'a click moves nothing, and what it leaves over wears off on the way in and on the way out',
  inFlat(() => {
    const view = clicked(HAND, viewOf('star', 200), 'block:hand/planet');
    expectSeen(pictureOf(HAND, view), { star: [0, 0], planet: [0.5, 0] });
    // The view is on its way to a middle between the two, in a picture that has begun to turn.
    const [across, turned] = [SLID[200] / 2, -90 * TURNED[200]];
    expect(view).toEqual(
      near({ ...viewOf('planet', 200), away: { since: 200, by: [across, 0, 0], turned } }),
    );

    // One doubling is a quarter of the four that it takes. By then 5 parts of 32 are gone.
    const left = 27 / 32;
    const further = pictureOf(HAND, zoomed(HAND, view, 100));
    expectSeen(further, { planet: [across * left, 0] });
    // The top has gone from the star's up toward the planet's, which lies a quarter turn to the right of it.
    const top = (90 * TURNED[100] + left * turned) * DEGREE;
    expect(further.eye[1].map(toNumber)).toEqual(near([Math.sin(top), 0, Math.cos(top)]));
    // After two doublings half of it is gone. On the way out, what is left stays as long as it is, so in the picture it
    // shrinks to a quarter as well. The star is in the middle there.
    expectSeen(pictureOf(HAND, zoomed(HAND, view, 800)), { star: [across / 2 / 4, 0] });

    // At a 16th and at 16 times the view is what it would be if it had been opened there, and it has forgotten the click.
    for (const width of [200 / 16, 200 * 16]) {
      const { away, ...rest } = zoomed(HAND, view, width);
      expect(away).toBeUndefined();
      expect(rest).toEqual(near(viewOf('planet', width)));
      expect(zoomed(HAND, rest, 200)).toEqual(near(viewOf('planet', 200)));
    }
  }),
);

test(
  'after a drag, the place that was in the middle is still there, however far behind it the chosen thing lies',
  inFlat(() => {
    const view = clicked(HAND, viewOf('star', 200), 'block:hand/behind');
    expect(view.away?.by).toEqual(near([0.1, 0, -25]));
    for (const side of [
      [-90, 0],
      [-60, 30],
      [100, -80],
    ] as const) {
      const after = dragged(HAND, view, 'block:hand/star', side);
      expect(after.angles.stars).toEqual(near(side));
      expect(placeIn(pictureOf(HAND, after), 'star')).toEqual(near([0, 0, 0]));
    }
    // With nothing left over, a drag leaves nothing over. The other pairs wait for the way back.
    const waiting = { stars: ALONG_Y, ground: [10, 20] } as const;
    expect(dragged(HAND, viewOf('star', 200, waiting), 'block:hand/star', [-60, 30])).toEqual(
      near(viewOf('star', 200, { ...waiting, stars: [-60, 30] })),
    );
  }),
);

test('in a drag all that is seen turns as one, and where the widths would turn the top otherwise is left over', () => {
  // The eye stands on the level of the star. From there the planet's up is seen a quarter turn to the right of the
  // star's. From 30 degrees higher up, it is seen by the angle further to the right whose tangent is a half.
  const before = viewOf('planet', 50, { stars: [-90, 45] });
  const after = dragged(HAND, before, 'block:hand/star', [-45, 30]);
  const further = Math.atan(1 / 2) / DEGREE;
  expect(after.away).toEqual(near({ since: 50, by: [0, 0, 0], turned: -further * TURNED[50] }));
  // The star's up stays as far to the left of the top as it was.
  for (const view of [before, after]) {
    const { eye } = pictureOf(HAND, view);
    const [across = 0, high = 0] = eye.map((axis) => toNumber(axis[2]));
    expect(Math.atan2(across, high) / DEGREE).toBeCloseTo(-90 * TURNED[50], 9);
  }
  // The way back undoes it, and the way in lets go of it.
  expect(dragged(HAND, after, 'block:hand/star', [-45, 0])).toEqual(near(before));
  expect(zoomed(HAND, after, 50 / 16).away).toBeUndefined();
});

test('a drag turns the top with all the rest, where the shorter way round becomes the other one as well', () => {
  // The eye crosses the plane of the two ups, where the star's is seen nearly opposite the planet's.
  const before = viewOf('planet', 25, { stars: [179, 45] });
  const after = dragged(HAND, before, 'block:hand/planet', [-179, 45]);
  expect(Math.abs(turnBetween(pictureOf(HAND, before), pictureOf(HAND, after)))).toBeLessThan(3);
  const apart = Math.atan2(Math.sin(DEGREE), -Math.SQRT1_2 * Math.cos(DEGREE)) / DEGREE;
  const turned = 2 * apart * (1 - TURNED[25]);
  expect(after.away).toEqual(near({ since: 25, by: [0, 0, 0], turned }));
  expect(dragged(HAND, after, 'block:hand/planet', [179, 45])).toEqual(near(before));
});

test(
  'a click on something nearer to the eye says how much nearer, whichever frame comes in front',
  inFlat(() => {
    // The eye stands on the far side of the planet, on the line from the star through it. At the last width the ground of
    // the planet is in front, and the place on it under the eye is what comes to the middle.
    for (const [width, nearer] of [
      [800, 0],
      [100, 1],
      [1, 100.05],
    ] as const) {
      const { away } = clicked(HAND, viewOf('star', width, { stars: [0, 0] }), 'block:hand/planet');
      expect(away?.by ?? [0, 0, 0]).toEqual(near([0, 0, nearer]));
    }
  }),
);

test('the middle of the picture rises to the surface of a ball, whichever frame is in front', () => {
  // The ball of the young is 0.1 m on the first days, with no ground. On day 9 it is 0.15 m, and halfway to one.
  for (const [day, radius] of [
    [3, 0.1],
    [9, 0.15],
    [14, 0.2],
  ] as const) {
    const high = (width: number) => {
      const view = viewOf('young', width, { stars: ALONG_Y }, { date: midnight(day) });
      const [, , nearer] = seenAt(pictureOf(HAND, view), middleOf(HAND, view.chosen, view.date));
      return -nearer * width;
    };
    // Half a doubling is half of the way.
    const widths = [90, 45, 45 * Math.SQRT1_2, 45 / 2, 1].map((radii) => radii * radius);
    expect(widths.map(high)).toEqual(near([0, 0, radius / 2, radius, radius]));
  }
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
  const close = zoomed(HAND, far, 1.125);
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
  // No plate lies there, so the pin holds the place by its longitude and latitude.
  const angles = { stars: [-90, 20], ground: [-90, 20] };
  expect(after).toEqual(near({ ...before, pin: { follows: 'place' }, angles, date: noon(1) }));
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
  expectSeen(pictureOf(HAND, before), { planet: [0, 0] });
  const after = dated(HAND, before, noon(1));
  expectOver(after, [40, 20]);
  // The pair for the ground is written down as it comes, and the pair of the stars waits.
  const waiting = { ...before, angles: { stars: ALONG_Y, ground: ALONG_Y } };
  expect(after).toEqual(near({ ...waiting, date: noon(1) }));
  expect(dated(HAND, after, noon(0))).toEqual(near(waiting));
});

test('while a ball changes, its ground is in front for itself only where that is so before and after', () => {
  // The ground of the young comes from day 5 to 13. The ball grows from day 15 to 17, and the ground goes from 19 to 23.
  const joinsOf = (name: string) => {
    const dates = [4, 9, 14, 16, 18, 21, 24].map(midnight);
    return dates.map((date) => joinOf(HAND, viewOf(name, 1, { stars: ALONG_Y }, { date })));
  };
  // Where its ground comes or goes, an eye that is close enough to lean has it in front all the while: at a tenth of the
  // 0.2 m that the smallest one has as its radius.
  expect(joinsOf('young')).toEqual([0, 0.1 * 0.2, 9, 9, 18, 0.1 * 0.2, 0]);
  // For something that lies on it, it is so where that holds before or after.
  expect(joinsOf('hut')).toEqual([0, 9, 9, 18, 18, 18, 0]);
});

describe('while its ground comes in front over some days, the eye goes to something on it, and it comes back as that goes', () => {
  // Among the stars the eye looks along y. The young has turned by whole turns on day 5, and by half a turn more on 15
  // and 23.
  const AT_FIRST: Pair = [-90, 0];
  const LATER: Pair = [90, 0];
  const HUT: Pair = [40, 20];
  test.for<[why: string, width: number, days: [day: number, place: Pair | 'stars'][]]>([
    [
      'the surface becomes stable, and stops being so',
      1,
      [
        [3, 'stars'],
        [5, AT_FIRST],
        [9, [-25, 10]],
        [13, HUT],
        [14, HUT],
        [16, HUT],
        [19, HUT],
        [21, [65, 10]],
        [23, 'stars'],
      ],
    ],
    [
      'the ball grows, and from this far out its ground comes in front by that',
      12,
      [
        [9, 'stars'],
        [14, 'stars'],
        [15, LATER],
        [16, [65, 10]],
        [17, HUT],
        [19, HUT],
        [21, [65, 10]],
        [23, 'stars'],
      ],
    ],
  ])('%s', ([, width, days]) => {
    const hut = viewOf('hut', width, { stars: ALONG_Y }, { date: midnight(3) });
    const on = (day: number) => dated(HAND, hut, midnight(day));
    for (const [day, place] of days) {
      if (place === 'stars') expect(pictureOf(HAND, on(day)).eye).toEqual(pictureOf(HAND, hut).eye);
      else expectOver(on(day), place, 'young');
    }
    for (const day of [5, 13, 15, 17, 19, 23]) {
      expectSameEye(HAND, dated(HAND, hut, dateIn(inOne(midnight(day)) - 1n)), on(day));
    }
  });
});

test('while the ground still comes, a click on something on it moves nothing, and a drag brings its place under the eye', () => {
  const from = viewOf('young', 1, { stars: [100, 0] }, { date: midnight(9) });
  const view = clicked(HAND, from, 'block:hand/hut');
  expectSame(HAND, view, from);
  expectOver(view, [100, 0], 'young');
  // The way to the hut begins at the place that the pair of the stars had under the eye on day 5.
  expectOver(zoomed(HAND, view, 1 / 16), [70, 10], 'young');
  const after = slid(HAND, view, [30, 5]);
  expectOver(after, [30, 5], 'young');
  expectOver(zoomed(HAND, after, 1 / 16), [70, 10], 'young');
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

test('as the date starts to move, the pin takes up the place under the eye, and the plate that carries it', () => {
  // On the fourth of January the plate has gone 20 degrees round. Over its land the eye goes with it.
  const over = (ground: Pair, rest: Partial<View> = {}) => {
    return viewOf('planet', 1, { stars: ALONG_Y, ground }, { date: midnight(3), ...rest });
  };
  const land = dated(HAND, over([70, 10]), midnight(6));
  expect(land.pin).toEqual({ follows: 'place', rides: 'lid' });
  expect(land.angles.ground).toEqual(near([50, 10]));
  expectOver(land, [100, 10]);
  // It has taken the place up for good. In steps, and there and back, it comes to the same.
  const inSteps = [4, 5, 6].map(midnight).reduce((view, date) => dated(HAND, view, date), over([70, 10]));
  expect(inSteps).toEqual(near(land));
  expectOver(dated(HAND, land, midnight(3)), [70, 10]);
  // The land has left longitude -20 by then. Nothing carries the sea, or a place that was fixed by the view itself.
  for (const view of [over([-20, 10]), over([70, 10], { pin: { follows: 'place' } })]) {
    const later = dated(HAND, view, midnight(6));
    expect(later.pin).toEqual({ follows: 'place' });
    expectOver(later, view.angles.ground ?? [0, 0]);
  }
  // Where the date does not move, nothing is taken up.
  expect(dated(HAND, over([70, 10]), midnight(3))).toEqual(over([70, 10]));
});

test('a pin lets go of its place at a drag, at a click and at the join, and takes up the next', () => {
  const riding = dated(
    HAND,
    viewOf('planet', 1, { stars: ALONG_Y, ground: [50, 0] }, { date: midnight(1) }),
    midnight(3),
  );
  expectOver(riding, [70, 0]);
  // Over the join it stays over the same place, on the way out and in again.
  const again = zoomed(HAND, zoomed(HAND, riding, 10), 1);
  expect(again.pin).toEqual({ follows: 'body' });
  expect(again.angles.ground).toEqual(near([70, 0]));
  expectOver(dated(HAND, again, midnight(5)), [90, 0]);
  expect(clicked(HAND, riding, 'block:hand/planet').pin).toEqual({ follows: 'body' });
  // It drags the eye off the land, and rides no plate from then on.
  const away = slid(HAND, riding, [-100, 0]);
  expect(away.pin).toEqual({ follows: 'body' });
  expect(dated(HAND, away, midnight(5)).pin).toEqual({ follows: 'place' });
  // Among the stars the planet turns under the eye while the date runs. So another place may lie under it at the join.
  const outside = dated(HAND, zoomed(HAND, riding, 10), midnight(4));
  expectOver(zoomed(HAND, outside, 1), [-20, 0]);
  // It is the same once the ground has gone and come back.
  const back = dated(HAND, dated(HAND, riding, noon(0)), midnight(5));
  expectOver(back, [90, 0]);
  expect(back.pin).toEqual({ follows: 'place', rides: 'lid' });
  const other = dragged(HAND, dated(HAND, riding, noon(0)), 'block:hand/planet', [170, 0]);
  expect(dated(HAND, other, midnight(5)).pin).toEqual({ follows: 'place' });
});

test('something that a plate carries keeps its place in the picture after a click, while time runs', () => {
  const view = clicked(HAND, viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] }), 'block:hand/village');
  // The pole of the plate is the north pole, so nothing turns in the picture either.
  const seen = (at: View) => seenAt(pictureOf(HAND, at), middleOf(HAND, 'block:hand/village', at.date));
  for (const date of [noon(1), midnight(3), midnight(9), midnight(200)]) {
    expect(seen(dated(HAND, view, date))).toEqual(near(seen(view)));
  }
  // It does so halfway there as well.
  const halfway = zoomed(HAND, view, 1 / 2);
  const later = dated(HAND, halfway, midnight(4));
  const done = 1 - 27 / 64;
  expectOver(later, [30 + 10 * done, 15 * done]);
});

test('a drag on the ground brings another place under the eye, and with nothing chosen on it leaves nothing over', () => {
  const view = viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] });
  expect(slid(HAND, view, [30, 10])).toEqual(near(viewOf('planet', 1, { stars: ALONG_Y, ground: [30, 10] })));
  // What was left over by a click stays: the globe keeps its place in the picture, and the top its turn.
  const away = { since: 2, by: [0.1, -0.2, 0], turned: 40 } as const;
  const before = pictureOf(HAND, { ...view, away });
  const after = pictureOf(HAND, slid(HAND, { ...view, away }, [30, 10]));
  const globe = middleOf(HAND, 'block:hand/planet', DAY);
  expect(seenAt(after, globe)).toEqual(near(seenAt(before, globe)));
  const north = turnedLeft(
    lookingFrom(groundAxes(HAND, 'block:hand/planet', DAY), side([30, 10])),
    (40 * 27) / 32,
  );
  expect(after.eye.flat().map(toNumber)).toEqual(near(north.flat().map(toNumber)));
});

test('with a thing on the ground chosen, the view is on its way back to it after a drag', () => {
  const view = viewOf('town', 1, { stars: ALONG_Y });
  expectOver(view, [40, 20]);
  const after = slid(HAND, view, [10, 0]);
  expectOver(after, [10, 0]);
  expect(after.away).toEqual(near({ since: 1, by: [0, 0, 0], turned: 0 }));
  expectOver(zoomed(HAND, after, 1 / 16), [40, 20]);
  // The pair is counted on the plate that the thing lies on, which has turned by 20 degrees here.
  const village = slid(HAND, viewOf('village', 1, undefined, { date: midnight(3) }), [70, 0]);
  expect(village.angles.ground).toEqual(near([50, 0]));
  expectOver(village, [70, 0]);
  expectOver(dated(HAND, village, midnight(5)), [90, 0]);
});

test('a zoom stops at the ends of the ruler, and the date at those of the release', () => {
  const view = viewOf('planet', 1);
  expect([zoomed(HAND, view, 1e-9).width, zoomed(HAND, view, 1e9).width]).toEqual([1e-3, 1e6]);
  const { start, present } = HAND.release;
  expect(dated(HAND, view, { day: -400_000, nanoseconds: 7 }).date).toEqual(start);
  expect(dated(HAND, view, { day: 400_000, nanoseconds: 7 }).date).toEqual(present);
});

test('a run of the date goes by the pace, and is over at either end of the release', () => {
  // Two days go by in a second, forward or back. A picture is a 60th of that.
  const running = (days: number, date: ExactDate) => {
    return viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] }, { date, pace: { days, nanoseconds: 0 } });
  };
  const on = ran(HAND, running(2, midnight(1)), 60, 90);
  expect([on.date, on.pace]).toEqual([midnight(4), { days: 2, nanoseconds: 0 }]);
  expectOver(on, [30, 0]);
  const { start, present } = HAND.release;
  for (const [days, near, end] of [
    [2, midnight(present.day - 1), present],
    [-2, midnight(start.day + 1), start],
  ] as const) {
    const view = running(days, near);
    const over = ran(HAND, view, 60, 60);
    expect([over.date, over.pace]).toEqual([end, STILL]);
    // Another run can start there, and one that goes no further is over at once.
    const back = { ...over, pace: { days: -days, nanoseconds: 0 } };
    expect(ran(HAND, back, 60, 60).pace).toEqual(back.pace);
    expect(ran(HAND, { ...over, pace: view.pace }, 60, 1)).toEqual(over);
  }
});

test('while nobody has set a pace, a run goes by the flow, on or back, and is over at the same two ends', () => {
  // No recipe here has a flow. So the release passes in a minute, from midnight on its first day to noon 731 days later.
  const running = (date: ExactDate, pace: View['pace']) => viewOf('planet', 1, undefined, { date, pace });
  const { start, present } = HAND.release;
  for (const [from, pace, way] of [
    [midnight(1), 'flow', 1],
    [midnight(200), 'flow back', -1],
  ] as const) {
    const now = ran(HAND, running(from, pace), 60, 90);
    const days = now.date.day - from.day + now.date.nanoseconds / 86_400e9;
    expect(days).toBeCloseTo((way * 1.5 * 731.5) / 60, 6);
    expect(now).toEqual({ ...dated(HAND, running(from, STILL), now.date), pace });
  }
  const ends = [ran(HAND, running(DAY, 'flow'), 60, 3601), ran(HAND, running(DAY, 'flow back'), 60, 3601)];
  expect(ends.map(({ date, pace }) => [date, pace])).toEqual([
    [present, STILL],
    [start, STILL],
  ]);
});

test('straight above a pole, the pair at the join comes from the picture that the view is on its way to', () => {
  const turned = { since: 10, by: [0.1, 0, 0], turned: 40 } as const;
  const view = { ...viewOf('planet', 10, { stars: [30, 90] }), away: turned };
  const [out, close] = [zoomed(HAND, view, 2.25), zoomed(HAND, view, 2.25 * (1 - 2 ** -53))];
  expect(close.angles.ground).toEqual(near([30, 90]));
  expect(close.away).toEqual(turned);
  expectSame(HAND, close, out);
});

test('straight above a pole of what stands in for a thing, the picture stays as it is where the stars come in front', () => {
  const close = viewOf('cloud', 2, { stars: ALONG_Y, ground: [30, 90] });
  const out = zoomed(HAND, close, 2.25);
  const eyes = [close, out].map((view) => pictureOf(HAND, view).eye.flat().map(toNumber));
  expect(eyes[1]).toEqual(near(eyes[0]));
  // The planet's up points at the eye. The cloud's is a twelfth of a turn away from the top, and comes to it on the way out.
  expect(out.angles.stars).toEqual(near([0, 0]));
  expect(out.away).toEqual(near({ since: 2.25, by: [0, 0, 0], turned: -30 }));
  const { eye } = pictureOf(HAND, zoomed(HAND, out, 36));
  expect(eye[1].map(toNumber)).toEqual(near([0, 0, 1]));
});

describe('on a plate that turns about a pole on the equator, so that north turns with it', () => {
  /** The world by hand, whose plate has carried what lay at one place to another by midnight on the eleventh of January. */
  function turnedBy(degrees: number, village: Pair): World {
    const parts = HAND.parts.map((part) => {
      if (part.kind !== 'map on a globe') return part;
      const plates = part.plates.map((plate) => ({
        ...plate,
        turns: plate.turns.map((turn, at) => {
          return { ...turn, pole: [90, 0] as const, by: (at * degrees * 10) / 9 };
        }),
      }));
      return { ...part, plates };
    });
    const things = HAND.things.map((thing) => {
      return thing.id === 'block:hand/village'
        ? { ...thing, place: { ground: village, plate: 'lid' } }
        : thing;
    });
    return { ...HAND, parts, things };
  }

  /** The eye of a view, by which way right, up and the eye itself lie on the ground of the planet. */
  function eyeOnGround(world: World, view: View): number[][] {
    const axes = groundAxes(world, 'block:hand/planet', view.date);
    return pictureOf(world, view).eye.map((way) => axes.map((axis) => toNumber(dot(axis, way))));
  }

  const [sin, cos] = [Math.sin, Math.cos].map((of) => (degrees: number) => of(degrees * DEGREE)) as [
    (degrees: number) => number,
    (degrees: number) => number,
  ];

  test('a way over the pole of the ground has north at the top at both ends, and turns evenly in between', () => {
    // The plate has gone a quarter round. What lay at latitude 30 lies at -60 now, and what lay at -30 has gone over the
    // south pole and lies at -60 on the other side.
    const world = turnedBy(90, [0, -30]);
    const start = viewOf('planet', 1, { stars: ALONG_Y, ground: [0, -60] }, { date: midnight(10) });
    const view = clicked(world, start, 'block:hand/village');
    expect(view.angles.ground).toEqual(near([0, 30]));
    expectSame(world, view, start);
    for (const [width, gone] of [
      [1, 0],
      [1 / 2, 37 / 64],
      [1 / 16, 1],
    ] as const) {
      const [, up = [], toEye] = eyeOnGround(world, zoomed(world, view, width));
      const lay = 30 - 60 * gone;
      expect(toEye).toEqual(near([sin(lay), 0, -cos(lay)]));
      // What was north on the plate before it turned is south at the end of the way. By then the top has gone half round.
      const [x = 0, , z = 0] = up;
      expect(x * cos(lay) + z * sin(lay)).toBeCloseTo(cos(180 * gone), 9);
    }
  });

  test('from right over the pole of the ground, a way over it begins without a jump', () => {
    const world = turnedBy(90, [0, -30]);
    const start = viewOf('planet', 1, { stars: ALONG_Y, ground: [30, 90] }, { date: midnight(10) });
    const view = clicked(world, start, 'block:hand/village');
    expectSame(world, view, start);
    const [first, next] = [view, zoomed(world, view, 1 - 1e-7)].map((view) =>
      eyeOnGround(world, view).flat(),
    );
    const off = (first ?? []).map((share, at) => Math.abs(share - (next?.[at] ?? 9)));
    expect(Math.max(...off)).toBeLessThan(1e-6);
  });

  test('right over a pole the pin takes up the pole, whatever plate lies there', () => {
    // What lay on the equator at longitude 0 lies at the north pole now, and it is land.
    const world = turnedBy(-90, [10, 15]);
    const over = (ground: Pair) => viewOf('planet', 1, { stars: ALONG_Y, ground }, { date: midnight(10) });
    const beside = dated(world, over([30, 89]), midnight(11));
    expect(beside.pin).toEqual({ follows: 'place', rides: 'lid' });
    const pole = dated(world, over([30, 90]), midnight(11));
    expect(pole).toEqual(near({ ...over([30, 90]), pin: { follows: 'place' }, date: midnight(11) }));
    expect(eyeOnGround(world, pole)).toEqual(near(eyeOnGround(world, over([30, 90]))));
  });
});

test('in the first tiny world, a town on a plate keeps its distance from the middle through 300 million years', () => {
  const world = tinyWorld('one');
  const [home, town] = ['block:one/home', 'block:one/town'];
  const distance = (view: View) => {
    const [right, up] = seenAt(pictureOf(world, view), middleOf(world, town, view.date));
    return Math.hypot(right, up);
  };
  const date = midnight(world.release.present.day - 1);
  // The eye stands over the land, some 1,300 km from the town, which is clicked in the second view.
  const beside = viewOf('', 4e6, { stars: ALONG_Y, ground: [0, 34] }, { chosen: home, date });
  const onTheWay = zoomed(world, clicked(world, beside, town), 2e6);
  for (const view of [beside, onTheWay]) {
    expect(distance(view)).toBeGreaterThan(0.2);
    for (const millions of [1, 10, 100, 300]) {
      const then = dated(world, view, midnight(date.day - millions * 365_242_500));
      expect(distance(then)).toBeCloseTo(distance(view), 9);
    }
  }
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
      // Close to a globe the eye leans back, and what stays in the middle is the place under it.
      const fromMiddle = (at: View) => {
        return Math.hypot(...(drawnAt(fromAbove(world, at, pictureOf(world, at)), place) ?? [9]));
      };
      const atFirst = fromMiddle(after);
      // As the middle leaves what lies round a thing, the thing is for a moment up to 0.3 widths further out.
      for (let step = 1; step <= 4; step += 1) {
        const on = zoomed(world, after, after.width * 2 ** -step);
        expect(fromMiddle(on)).toBeLessThan(atFirst + 0.3);
      }
      expect(fromMiddle(zoomed(world, after, 1))).toBeLessThan(1e-9);
    }
  });

  test('the picture is the same on both sides of the width at which the ground comes in front', () => {
    for (const view of [...clicks.map(({ view, id }) => clicked(world, view, id)), ...views]) {
      const outside = joinOf(world, view);
      if (outside === 0) continue;
      const inside = outside * (1 - 2 ** -53);
      const [out, close] = [zoomed(world, view, outside), zoomed(world, view, inside)];
      expect([frameOf(world, out), frameOf(world, close)]).toEqual(['stars', 'ground']);
      expectSame(world, zoomed(world, out, inside), out);
      expectSame(world, zoomed(world, close, outside), close);
    }
  });

  test('a drag on the ground brings its place under the eye, and the way back gives the same picture', () => {
    const random = randomWholes(47n);
    const pair = (): Pair => [random(-180_000, 180_000) / 1000, random(-90_000, 90_001) / 1000];
    const eyeOver = (view: View, body: string) => {
      return inDegrees(sideFrom(groundAxes(world, body, view.date), pictureOf(world, view).above));
    };
    for (const view of [...clicks.map(({ view, id }) => clicked(world, view, id)), ...views]) {
      const { body } = groundOf(world, view) ?? {};
      if (body === undefined || frameOf(world, view) === 'stars') continue;
      const [from, to] = [eyeOver(view, body), pair()];
      const after = slid(world, view, to);
      expect(eyeOver(after, body)).toEqual(to.map((degrees) => expect.closeTo(degrees, 9)));
      expectSame(world, slid(world, after, from), view);
    }
  });

  test('a view that gives no pair for the ground shows the same once the date has written it down', () => {
    let count = 0;
    for (const { angles, ...rest } of randomViews(world)) {
      const view: View = { ...rest, angles: { stars: angles.stars } };
      const next = dated(world, view, { ...view.date, nanoseconds: view.date.nanoseconds + 1 });
      if (frameOf(world, view) !== 'ground' || frameOf(world, next) !== 'ground') continue;
      count += 1;
      expect(next.angles.ground).toBeDefined();
      expectSameEye(world, view, next);
    }
    expect(count).toBeGreaterThan(5);
  });

  test('the date in steps comes to the same as at once', () => {
    for (const [at, view] of views.entries()) {
      const [last, ...between] = [1, 2, 3].map((on) => views[(at + on) % views.length]?.date ?? view.date);
      const dates = [...between, last ?? view.date].toSorted((a, b) => (inOne(a) < inOne(b) ? -1 : 1));
      const inSteps = dates.reduce((view, date) => dated(world, view, date), {
        ...view,
        date: world.release.start,
      });
      const atOnce = dated(world, { ...view, date: world.release.start }, dates.at(-1) ?? view.date);
      expect(inSteps).toEqual(near(atOnce));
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
    let [joins, poles] = [0, 0];
    for (const { of, life, phases } of world.parts.filter((part) => part.kind === 'body')) {
      const thing = world.things.find(({ id }) => id === of);
      const dates = [
        life?.start,
        life?.end,
        thing?.life.start,
        thing?.life.end,
        ...phases.map(({ date }) => date),
      ].map((date) => date?.date);
      for (const date of [...dates, ...phases.map(comeTo)]) {
        if (!date) continue;
        const [last, first] = [inOne(date) - 1n, inOne(date)].map(dateIn) as [ExactDate, ExactDate];
        const isItself = aboutAt(world, of, last).about === aboutAt(world, of, first).about;
        for (const [from, to] of [
          [last, first],
          [first, last],
        ] as const) {
          // What stands in for the thing may have another up, so there the eye does not stand over a pole.
          const latitudes = aboutAt(world, of, from).about === of ? [undefined, 90, -90] : [undefined];
          for (const { radius } of phases) {
            for (const pole of latitudes) {
              const angles = {
                stars: [whole(-180, 180), pole ?? whole(-90, 91)],
                ground: [whole(-180, 180), pole ?? 0],
              } as const;
              // The width lies between the joins of a body that grows a little.
              const view = viewOf('', 44.9 * radius, angles, { chosen: of, date: from });
              const next = dated(world, view, to);
              if (frameOf(world, next) !== frameOf(world, view)) joins += 1;
              if (pole !== undefined && !isItself) poles += 1;
              // What comes in the place of a thing may lie elsewhere and have another up. The eye stays on its side.
              expectSameEye(world, next, view, isItself ? 0 : 2);
              // Back again the chosen thing is seen as it was, with the same way up over a pole of it as well.
              expectSame(world, dated(world, next, from), view);
            }
          }
        }
      }
    }
    expect(joins).toBeGreaterThan(0);
    expect(poles).toBeGreaterThan(0);
  });

  test('something on the ground is seen without a jump where the ball under it changes over some time', () => {
    const whole = randomWholes(48n);
    let slides = 0;
    for (const { of, phases } of world.parts.filter((part) => part.kind === 'body')) {
      for (const { id: chosen } of world.things) {
        if (chosen === of || bodyUnder(world, chosen) !== of) continue;
        for (const [at, phase] of phases.entries()) {
          const [from, end] = [phases[at - 1], comeTo(phase)];
          if (!from || !phase.date || !phase.takes || !end) continue;
          // From close by, and from between the two widths at which the ground comes in front.
          for (const width of [3 * phase.radius, 45 * Math.sqrt(from.radius * phase.radius)]) {
            const angles = { stars: [whole(-180, 180), whole(-90, 91)] } as const;
            const frames = [phase.date.date, end].map((edge) => {
              const [last, first] = [inOne(edge) - 1n, inOne(edge)].map(dateIn) as [ExactDate, ExactDate];
              const view = viewOf('', width, angles, { chosen, date: last });
              expectSame(world, dated(world, view, first), view);
              return frameOf(world, view);
            });
            if (frames[0] !== frames[1]) slides += 1;
          }
        }
      }
    }
    expect(slides).toBeGreaterThan(0);
  });

  test('so is the body itself, from so close by that the eye leans back over its ground', () => {
    const whole = randomWholes(49n);
    const side = (): Pair => [whole(-180, 180), whole(-90, 91)];
    let leaned = 0;
    for (const { of: chosen, phases } of world.parts.filter((part) => part.kind === 'body')) {
      if (!phases.some(isStable)) continue;
      // In a nanosecond the body goes on by a little, and all that is seen of it goes with it.
      const seen = (view: View) => seenAt(pictureOf(world, view), middleOf(world, chosen, view.date));
      const { from, to } = widthsOfLean(world, chosen);
      for (const [at, phase] of phases.entries()) {
        const end = comeTo(phase);
        if (!phases[at - 1] || !phase.date || !phase.takes || !end) continue;
        for (const width of [0.9 * from, Math.sqrt(from * to), to / 2]) {
          const angles = { stars: side(), ground: side() };
          const tilts = [phase.date.date, end].map((edge) => {
            const [last, first] = [inOne(edge) - 1n, inOne(edge)].map(dateIn) as [ExactDate, ExactDate];
            const view = viewOf('', width, angles, { chosen, date: last });
            const next = dated(world, view, first);
            expectSameEye(world, next, view);
            expect(seen(next)).toEqual(near(seen(view)));
            expectSame(world, dated(world, next, last), view);
            return tiltOf(world, next, 1);
          });
          if (Math.abs((tilts[1] ?? 0) - (tilts[0] ?? 0)) > 20) leaned += 1;
        }
      }
    }
    // Each of the two worlds has a body that comes to its ground at some date.
    expect(leaned).toBeGreaterThan(0);
  });
});

function placeIn(picture: Picture, name: string) {
  return seenAt(picture, middleOf(HAND, `block:hand/${name}`, DAY));
}

function expectSeen(picture: Picture, places: Readonly<Record<string, readonly number[]>>): void {
  for (const [name, place] of Object.entries(places)) {
    expect(placeIn(picture, name).slice(0, 2)).toEqual(near(place));
  }
}

/** How far the top has turned from one picture to another, in degrees to the right. */
function turnBetween({ eye: [right, up] }: Picture, { eye: [, top] }: Picture): number {
  return Math.atan2(toNumber(dot(top, right)), toNumber(dot(top, up))) / DEGREE;
}
