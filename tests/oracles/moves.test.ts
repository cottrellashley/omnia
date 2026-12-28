import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { aboutAt } from './about.ts';
import { ALONG_Y, DAY, expectOver, HAND, midnight, near, noon, viewOf } from './by-hand.ts';
import { bodyUnder, comeTo } from './ground.ts';
import { clicked, dated, dragged, ran, slid, zoomed } from './moves.ts';
import { type Picture, pictureOf, seenAt, turnedLeft } from './picture.ts';
import { frameOf, groundAxes, groundOf, joinOf, lookingFrom, middleOf, sideFrom } from './pin.ts';
import { toNumber } from './precise.ts';
import { inDegrees, side } from './sides.ts';
import { dateIn, inOne } from './time.ts';
import { dot } from './vectors.ts';
import { expectSame, expectSameEye, randomClicks, randomViews } from './walks.ts';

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
  expectSeen(pictureOf(HAND, before), 1, { planet: [0, 0] });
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
  expect(joinsOf('young')).toEqual([0, 0, 9, 9, 18, 0, 0]);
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
  const other = dragged(HAND, dated(HAND, riding, noon(0)), [170, 0]);
  expect(dated(HAND, other, midnight(5)).pin).toEqual({ follows: 'place' });
});

test('something that a plate carries keeps its place in the picture after a click, while time runs', () => {
  const view = clicked(HAND, viewOf('planet', 1, { stars: ALONG_Y, ground: [0, 0] }), 'block:hand/village');
  // The pole of the plate is the north pole, so nothing turns in the picture either.
  const seen = (at: View) => seenAt(pictureOf(HAND, at), 1, middleOf(HAND, 'block:hand/village', at.date));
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
  expect(seenAt(after, 1, globe)).toEqual(near(seenAt(before, 1, globe)));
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
  for (const [view, end] of [
    [running(2, midnight(present.day - 1)), present],
    [running(-2, midnight(start.day + 1)), start],
  ] as const) {
    const over = ran(HAND, view, 60, 60);
    expect([over.date, over.pace]).toEqual([end, STILL]);
    // Another run can start there, and one that goes no further is over at once.
    const back = { ...over, pace: { days: -view.pace.days, nanoseconds: 0 } };
    expect(ran(HAND, back, 60, 60).pace).toEqual(back.pace);
    expect(ran(HAND, { ...over, pace: view.pace }, 60, 1)).toEqual(over);
  }
});

test('straight above a pole, the pair at the join comes from the picture that the view is on its way to', () => {
  const turned = { since: 10, by: [0.1, 0, 0], turned: 40 } as const;
  const view = { ...viewOf('planet', 10, { stars: [30, 90] }), away: turned };
  const [out, close] = [zoomed(HAND, view, 4.5), zoomed(HAND, view, 4.5 * (1 - 2 ** -53))];
  expect(close.angles.ground).toEqual(near([30, 90]));
  expect(close.away).toEqual(turned);
  expectSame(HAND, close, out);
});

test('in the first tiny world, a town on a plate keeps its distance from the middle through 300 million years', () => {
  const world = tinyWorld('one');
  const [home, town] = ['block:one/home', 'block:one/town'];
  const distance = (view: View) => {
    const [right, up] = seenAt(pictureOf(world, view), view.width, middleOf(world, town, view.date));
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
      return inDegrees(sideFrom(groundAxes(world, body, view.date), pictureOf(world, view).eye));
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
    let joins = 0;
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
});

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
