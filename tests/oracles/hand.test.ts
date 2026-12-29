import { describe, expect, test } from 'vitest';
import type { View, Window } from '../../contract/view.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { ALONG_Y, expectOver, HAND, inFlat, midnight, near, viewOf } from './by-hand.ts';
import { draggedBy, type Hand } from './hand.ts';
import { clicked, dated, zoomed } from './moves.ts';
import { drawnAt, pictureOf, seenAt, widthBeside } from './picture.ts';
import { frameOf, groundAxes, groundOf, middleOf, sideFrom } from './pin.ts';
import { exactly, precise, toNumber } from './precise.ts';
import { add, scaled } from './vectors.ts';
import { digitsOf, expectSame, isSeen, randomClicks, randomViews } from './walks.ts';

const DEGREE = Math.PI / 180;
/** A picture that is wider than it is high, so that its width is counted from the bottom to the top. */
const WINDOW: Window = {
  across: 1280,
  down: 720,
  quality: { across: 1280, down: 720, pictures: 60 },
  beat: 0,
};
const drag = (view: View, hand: Hand, window = WINDOW) => draggedBy(HAND, view, hand, window);

test('close to the ground, the ground goes with the hand', () => {
  // The planet has a radius of 0.05 m, so a picture 0.005 m wide shows a tenth of a radian.
  const over = (longitude: number, latitude: number) => {
    return viewOf('planet', 0.005, { stars: ALONG_Y, ground: [longitude, latitude] });
  };
  const tenth = 0.1 / DEGREE;
  // The hand goes to the right, and what lies to the left comes into the middle.
  expectOver(drag(over(0, 0), [1, 0]), [-tenth, 0]);
  expectOver(drag(over(0, 0), [-0.5, 0.25]), [tenth / 2, -tenth / 4]);
  // Halfway to the pole the longitudes lie half as far apart.
  expectOver(drag(over(20, 60), [1, 0]), [20 - 2 * tenth, 60]);
  expectOver(drag(over(-179, 0), [1, 0]), [181 - tenth, 0]);
});

test('where the eye leans back, a hand that goes up goes further over the ground than over the picture', () => {
  // A picture 0.0002 m wide shows 0.004 radians of the planet. By then the eye has leaned back by all of 45 degrees.
  const over = (latitude: number, turned: number) => {
    const away = { since: 0.0002, by: [0, 0, 0], turned } as const;
    return viewOf('planet', 0.0002, { stars: ALONG_Y, ground: [10, latitude] }, { away });
  };
  const level = 0.0004 / DEGREE;
  const up = level * Math.SQRT2;
  // North is at the top. At 60 degrees the longitudes lie half as far apart.
  expectOver(drag(over(60, 0), [0.1, 0]), [10 - 2 * level, 60]);
  expectOver(drag(over(60, 0), [0, 0.1]), [10, 60 - up]);
  // A click has left the picture turned to the left by a quarter. So east is at the top, and the eye leans away from there.
  expectOver(drag(over(60, 90), [0.1, 0]), [10, 60 + level]);
  expectOver(drag(over(60, 90), [0, 0.1]), [10 - 2 * up, 60]);
  // Beside a pole that would be many turns. There a hand turns the picture by one turn for each width, and by no more.
  const [longitude, latitude] = drag(over(89.9999, 90), [0, 0.1]).angles.ground ?? [];
  expect([longitude, latitude]).toEqual(near([10 - 36, 89.9999]));
});

test('a globe that is seen whole goes round by a whole turn for each width, and stops at its poles', () => {
  const globe = viewOf('planet', 1, { stars: ALONG_Y, ground: [10, 20] });
  expectOver(drag(globe, [0.25, 0]), [-80, 20]);
  expectOver(drag(globe, [0, 0.25]), [10, -70]);
  expectOver(drag(globe, [0, -1]), [10, 90]);
  expectOver(drag(globe, [0, 1]), [10, -90]);
  // At the pole a hand that goes to the side turns the picture.
  expectOver(drag(drag(globe, [0, -1]), [0.25, 0]), [-80, 90]);
});

test('among the stars, a drag goes round the up that is at the top of the picture', () => {
  // Far out that is the up of the star. The eye goes from the front of it to the left.
  const [left, high] = [Math.SQRT1_2, 0];
  const far = drag(viewOf('planet', 800), [0.125, 0]);
  expect(pictureOf(HAND, far).eye.map((axis) => axis.map(toNumber))).toEqual(
    near([
      [left, -left, 0],
      [0, high, 1],
      [-left, -left, 0],
    ]),
  );
  // Close by it is the planet's own up, which points to the right in space.
  expect(drag(viewOf('planet', 3), [0.125, 0]).angles.stars).toEqual(near([-135, 0]));
  expect(drag(viewOf('planet', 3), [0, 0.125]).angles.stars).toEqual(near([-90, -45]));
});

test('so close to the ground that no pair of angles could follow the hand, a drag changes nothing', () => {
  // The ground lies 0.05 m from the middle of the planet, and a pair says where to some 16 digits.
  const [close, closer] = [1e-15, 1e-16].map((width) => viewOf('town', width, { stars: ALONG_Y }));
  if (!close || !closer) throw new Error('Two widths give two views.');
  expect(drag(closer, [0.3, 0.1])).toBe(closer);
  expect(drag(close, [0.3, 0.1])).not.toEqual(close);
});

test(
  'something on the ground that a drag takes out of the picture is let go, and its body is chosen',
  inFlat(() => {
    const view = viewOf('town', 0.02, { stars: ALONG_Y });
    // To the side the picture reaches 0.89 widths, and upward half a width. The ground falls away a little on the way.
    for (const [hand, isKept] of [
      [[0.88, 0], true],
      [[0.92, 0], false],
      [[0, 0.49], true],
      [[0, 0.51], false],
      [[-0.6, -0.6], false],
    ] as const) {
      const after = drag(view, hand);
      expect(after.chosen).toBe(isKept ? 'block:hand/town' : 'block:hand/planet');
      expect(after.pin).toEqual({ follows: 'body' });
      // Zooming in heads for the town while it is chosen, and for the ground in the middle once it is not.
      if (isKept) expectOver(zoomed(HAND, after, 0.02 / 16), [40, 20]);
      else expectSame(HAND, zoomed(HAND, after, 0.02), after);
      if (!isKept) expect(after.away).toBeUndefined();
    }
    // In a picture that is higher than it is wide, it is the other way round.
    const upright = { ...WINDOW, across: 720, down: 1280 };
    expect(drag(view, [0.6, 0], upright).chosen).toBe('block:hand/planet');
    expect(drag(view, [0, 0.6], upright).chosen).toBe('block:hand/town');
    // From further out it goes over the edge of the globe.
    const globe = viewOf('town', 1, { stars: ALONG_Y });
    expect(drag(globe, [0.2, 0]).chosen).toBe('block:hand/town');
    expect(drag(globe, [0.3, 0]).chosen).toBe('block:hand/planet');
  }),
);

test('what was not in the picture is not let go', () => {
  // The town has been chosen from a list, while the eye stood on the other side of the globe.
  const view = clicked(
    HAND,
    viewOf('planet', 0.05, { stars: ALONG_Y, ground: [-120, 0] }),
    'block:hand/town',
  );
  const after = drag(view, [0.3, 0.1]);
  expect(after.chosen).toBe('block:hand/town');
  expectOver(zoomed(HAND, after, 0.05 / 16), [40, 20]);
  // Once a plate has carried the village out of the picture, a drag does not let go of it either.
  const riding = { follows: 'place' } as const;
  const angles = { stars: ALONG_Y, ground: [10, 15] } as const;
  const village = viewOf('village', 0.02, angles, { pin: riding });
  const later = dated(HAND, village, midnight(4));
  expect(isSeen(HAND, later, 'block:hand/village')).toBe(false);
  expect(drag(later, [0.1, 0]).chosen).toBe('block:hand/village');
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const views = [
    ...randomViews(world),
    ...randomClicks(world, 20).map(({ view, id }) => clicked(world, view, id)),
  ];
  const random = randomWholes(47n);
  const turn = () => (random(0, 360_000) / 1000) * DEGREE;

  test('what faces the eye goes with the hand', () => {
    for (const view of views) {
      const toward = turn();
      const hand: Hand = [1e-6 * Math.cos(toward), 1e-6 * Math.sin(toward)];
      const { body = '', radius = 0 } = groundOf(world, view) ?? {};
      const isGround = frameOf(world, view) === 'ground';
      const [before, after] = [
        pictureOf(world, view),
        pictureOf(world, draggedBy(world, view, hand, WINDOW)),
      ];
      // The front of the globe, or of a ball round the middle of the picture that is half as large as the picture. On a
      // globe it is the place under the eye, however that leans back.
      const middle = isGround ? middleOf(world, body, view.date) : before.middle;
      const far = isGround ? radius : view.width / Math.PI;
      const front = add(middle, scaled(before.above[2], precise(exactly(far))));
      const [from, to] = [drawnAt(before, front), drawnAt(after, front)];
      // In perspective, what was clicked may lie beside the eye.
      if (!from || !to) continue;
      const gone = [(to[0] - from[0]) / 1e-6, (to[1] - from[1]) / 1e-6] as const;
      const along = gone[0] * Math.cos(toward) + gone[1] * Math.sin(toward);
      const aside = gone[1] * Math.cos(toward) - gone[0] * Math.sin(toward);
      expect(along).toBeGreaterThan(0);
      if (!isGround) continue;
      // Further out than this, or as close to a pole, the globe would turn faster than it may.
      const [, { cosine }] = sideFrom(groundAxes(world, body, view.date), before.above);
      if (widthBeside(before, front) > Math.PI * radius * toNumber(cosine)) continue;
      expect([along, aside]).toEqual([expect.closeTo(1, 4), expect.closeTo(0, 4)]);
    }
  });

  test('a hand never turns the whole picture by more than one turn for each width', () => {
    for (const view of views) {
      const toward = turn();
      const hand: Hand = [1e-6 * Math.cos(toward), 1e-6 * Math.sin(toward)];
      const [before, after] = [view, draggedBy(world, view, hand, WINDOW)].map((view) => {
        return pictureOf(world, view).eye.flat().map(toNumber);
      }) as [number[], number[]];
      // Three axes at right angles that turn by a small angle are off by it twice over, counted in squares.
      const squares = before.map((share, at) => (share - (after[at] ?? 9)) ** 2);
      const turned = Math.sqrt(squares.reduce((sum, square) => sum + square) / 2);
      expect(turned / 1e-6).toBeLessThan(2 * Math.PI + 1e-3);
    }
  });

  test('the middle of what is dragged stays where it is in the picture', () => {
    for (const view of views) {
      const after = draggedBy(world, view, [Math.cos(turn()) / 3, Math.sin(turn()) / 3], WINDOW);
      const { body } = groundOf(world, view) ?? {};
      const isGround = frameOf(world, view) === 'ground' && body !== undefined;
      const middle = isGround ? middleOf(world, body, view.date) : pictureOf(world, view).middle;
      const [from, to] = [view, after].map((at) => {
        return seenAt(pictureOf(world, at), middle).slice(0, 2);
      });
      const digits = Math.min(...[view, after].map((at) => digitsOf(at, pictureOf(world, at))));
      expect(to).toEqual(from?.map((widths) => expect.closeTo(widths, digits)));
    }
  });
});
