import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { ALONG_Y, DAY, HAND, inFlat, near, viewOf } from './by-hand.ts';
import { shownInFront } from './front.ts';
import { clicked, zoomed } from './moves.ts';
import {
  drawnAt,
  facesEye,
  fromAbove,
  inFull,
  pictureOf,
  placeAt,
  seenAt,
  widthAt,
  widthBeside,
} from './picture.ts';
import { middleOf } from './pin.ts';
import { expectSame, randomClicks } from './walks.ts';

/*
 * What perspective adds to a picture, worked out by hand. The short side of a picture takes in 45 degrees in space, so its
 * eye stands 1.2071 widths before the middle: half a width over the tangent of 22.5 degrees.
 */

const FAR = 1 / 2 / Math.tan(Math.PI / 8);
const placeOf = (name: string) => middleOf(HAND, `block:hand/${name}`, DAY);
const [STAR, PLANET] = ['block:hand/star', 'block:hand/planet'];

test('in space, what is further off is drawn smaller, and what lies behind the eye is drawn nowhere', () => {
  // The planet lies 100 m to the right of the star. The other lies 20 m to the right of it, and 5,000 m behind it.
  const picture = pictureOf(HAND, viewOf('star', 200));
  expect(drawnAt(picture, placeOf('star'))).toEqual(near([0, 0]));
  expect(drawnAt(picture, placeOf('planet'))).toEqual(near([0.5, 0]));
  const away = 5_000 + 200 * FAR;
  expect(drawnAt(picture, placeOf('behind'))).toEqual(near([(20 / away) * FAR, 0]));
  expect(widthBeside(picture, placeOf('behind'))).toBeCloseTo(away / FAR, 8);
  // From the other side it stands before the star. The eye of a view 4,000 m wide looks from 4,828 m, and it lies behind.
  const other = pictureOf(HAND, viewOf('star', 4_000, { stars: [90, 0] }));
  expect(drawnAt(other, placeOf('behind'))).toBeUndefined();
  expect(widthBeside(other, placeOf('behind'))).toBeLessThan(0);
  expect(seenAt(other, placeAt(other, [0.1, 0.2, 0.3]))).toEqual(near([0.1, 0.2, 0.3]));
});

test('on the way in to a ball the picture goes flat, and the place under the eye is as wide as the view all the way', () => {
  // The planet has a radius of 0.05 m. Between 0.3 and 0.1 of it, the way counts by doublings. From there on the eye leans
  // back over that place, so the picture is told as it is seen from straight above.
  const at = (radii: number) => {
    const view = viewOf('planet', 0.05 * radii);
    return fromAbove(HAND, view, pictureOf(HAND, view));
  };
  const full = 1 / FAR;
  expect([40, 1, 0.3, 0.3 / Math.sqrt(3), 0.1, 0.01].map((radii) => at(radii).perspective)).toEqual(
    near([full, full, full, full / 2, 0, 0]),
  );
  for (const radii of [22, 1, 0.3, 0.2, 0.05]) {
    // The front of the globe lies one radius nearer than its middle.
    const picture = at(radii);
    const globe = middleOf(HAND, PLANET, DAY);
    const front = placeAt(picture, [0, 0, 0]);
    expect(seenAt(picture, globe)).toEqual(near([0, 0, -1 / radii]));
    expect(widthBeside(picture, front) / 0.05).toBeCloseTo(radii, 10);
  }
  // A galaxy or a nebula is no ball, and never flattens.
  expect(pictureOf(HAND, viewOf('star', 1e-3)).perspective).toBeCloseTo(full, 12);
});

test('the eye sees a globe as far as its horizon', () => {
  // The eye stands 1.2071 widths over the ground. So far out it sees all that lies less than 51 degrees from the middle.
  const view = viewOf('planet', 0.05 * 0.5, { stars: ALONG_Y, ground: [0, 0] });
  const picture = pictureOf(HAND, view);
  const horizon = (Math.acos(1 / (1 + 0.5 * FAR)) * 180) / Math.PI;
  const globe = middleOf(HAND, PLANET, DAY);
  const isSeen = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    // Counted in widths from the front of the globe, which is two widths from its middle.
    const place = placeAt(picture, [2 * Math.sin(angle), 0, 2 * Math.cos(angle) - 2]);
    return facesEye(picture, place, globe);
  };
  expect([0, horizon - 1e-6, horizon + 1e-6, 89, 180].map(isSeen)).toEqual([true, true, false, false, false]);
});

describe('A click', () => {
  test('measures the width anew where the thing lies, and changes nothing in the picture', () => {
    const before = viewOf('star', 200);
    const after = clicked(HAND, before, 'block:hand/behind');
    // The width of a view is the way to its thing, over 1.2071.
    const away = Math.hypot(20, 5_000 + 200 * FAR);
    expect(after.width).toBeCloseTo(away / FAR, 8);
    expect(after.away?.before).toBe(200);
    expectSame(HAND, after, before);
    // The nearness of things still counts from the middle that the picture had, and in its width.
    const [one, two] = [before, after].map((view) => pictureOf(HAND, view));
    if (!one || !two) throw new Error('Two views give two pictures.');
    expect(two.width).toBeCloseTo(one.width, 9);
    expect(seenAt(two, placeOf('planet'))).toEqual(near(seenAt(one, placeOf('planet'))));
    // At a 16th of the width all of it is gone.
    const close = zoomed(HAND, after, after.width / 16);
    expect(close.away).toBeUndefined();
    expect(drawnAt(pictureOf(HAND, close), placeOf('behind'))).toEqual(near([0, 0]));
  });

  test('goes no further in than to a 16th, however close to the eye the thing lies', () => {
    // The globe lies 100 m from the core along its up, and the eye looks from 1 m above its middle.
    const before = viewOf('core', 101 / FAR, { stars: [0, 90] });
    expect(widthAt(HAND, pictureOf(HAND, before), 'block:hand/globe', DAY)).toBeCloseTo((1 - 0.05) / FAR, 10);
    const after = clicked(HAND, before, 'block:hand/globe');
    expect(after.width).toBeCloseTo(before.width / 16, 10);
    expectSame(HAND, after, before);
  });

  test('on what is as far away as the middle leaves the width as it is', () => {
    const before = viewOf('star', 200);
    expect(clicked(HAND, before, STAR).width).toBe(200);
    // In a flat picture everything is as wide.
    inFlat(() => expect(clicked(HAND, before, 'block:hand/behind').width).toBe(200))();
  });

  test('on a ball measures the width at the side that faces the eye, once a view would look at that', () => {
    // The middle of a picture rises to the surface of a ball between a width of 2.25 m and half that.
    const from = (far: number) => viewOf('core', (100 + far) / FAR, { stars: [0, 90] });
    const width = (far: number) => {
      return widthAt(HAND, pictureOf(HAND, from(far)), 'block:hand/globe', DAY);
    };
    expect([10, 1, 0.1].map(width)).toEqual(near([10 / FAR, 0.95 / FAR, 0.05 / FAR]));
    // Seen from inside the ball there is no such side.
    expect(width(0.01)).toBeLessThan(0);
  });
});

describe('What stands before the chosen thing', () => {
  // The meteor lies 50 m from the planet along its up. An eye that looks from under it has the planet between.
  const planetBefore = (view: View) => shownInFront(HAND, view, PLANET);
  const from = (width: number) => viewOf('meteor', width, { stars: [0, -90] });
  /** The width at which the eye is so many radii of the planet away from its middle. */
  const eyeAt = (radii: number) => (50 + 0.05 * radii) / FAR;

  test('hides it, as in nature, and goes clear only where the eye would fly into it', () => {
    expect([1_000, eyeAt(100), eyeAt(6)].map((width) => planetBefore(from(width)))).toEqual(near([1, 1, 1]));
    // Three radii are halfway from 6 to 1.5 by doublings.
    expect([eyeAt(3), eyeAt(1.5), eyeAt(0)].map((width) => planetBefore(from(width)))).toEqual(
      near([0.5, 0, 0]),
    );
    // Once it lies behind the eye it cannot be seen, and it comes back there.
    expect(planetBefore(from(eyeAt(-6)))).toBeCloseTo(1, 10);
  });

  test('stays where the way of the eye passes it by', () => {
    // The eye goes past the planet at 2 radii from its middle, and at 1.5.
    const beside = (radii: number) => {
      const angle = Math.asin((0.05 * radii) / 50) * (180 / Math.PI);
      return { ...from(eyeAt(0)), angles: { stars: [0, -90 + angle] } } as const;
    };
    expect(planetBefore(beside(2))).toBeCloseTo(1, 6);
    expect(planetBefore(beside(1.5))).toBeCloseTo(0.5, 2);
  });

  test('goes clear on the way in as far as the picture is flat', () => {
    // In a flat picture 50 m are half gone in a view 25 m wide, and gone at 12.5 m.
    const flat = [50, 25, 12.5].map((width) => {
      let shown = Number.NaN;
      inFlat(() => {
        shown = planetBefore(from(width));
      })();
      return shown;
    });
    expect(flat).toEqual(near([1, 0.5, 0]));
  });
});

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const clicks = randomClicks(world, 40);

  test('a click changes nothing of where a picture is told from', () => {
    for (const { view, id } of clicks) {
      const [before, after] = [view, clicked(world, view, id)].map((either) => pictureOf(world, either));
      if (!before || !after) throw new Error('Two views give two pictures.');
      expect(after.width / before.width).toBeCloseTo(1, 9);
      expect(after.perspective).toBeCloseTo(before.perspective, 9);
      // It shows best in how near to the eye something lies.
      const [one, two] = [before, after].map((picture) => seenAt(picture, middleOf(world, id, view.date)));
      const far = Math.max(1, Math.hypot(...(one ?? [])));
      expect(two?.map((widths) => widths / far)).toEqual(
        one?.map((widths) => expect.closeTo(widths / far, 8)),
      );
    }
  });

  test('after a click, the eye comes nearer to the thing all the way in, as long as nothing flattens', () => {
    let count = 0;
    for (const { view, id } of clicks) {
      const start = clicked(world, view, id);
      const place = middleOf(world, id, view.date);
      // Whoever has looked out from inside a ball first comes out of it.
      if (widthAt(world, pictureOf(world, view), id, view.date) <= 0) continue;
      let before = Number.POSITIVE_INFINITY;
      for (let step = 0; step < 20; step += 1) {
        const picture = pictureOf(world, zoomed(world, start, start.width / 2 ** (step / 4)));
        const { perspective, width } = picture;
        if (perspective < inFull() - 1e-9) break;
        const [right, up, toward] = seenAt(picture, place);
        const far = Math.hypot(right, up, 1 / perspective - toward) * width;
        expect(far).toBeLessThan(before);
        before = far;
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(100);
  });
});
