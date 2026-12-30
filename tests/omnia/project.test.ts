import { afterEach, expect, test, vi } from 'vitest';
import { project } from '../../apps/omnia/history/project.ts';
import type { Pair } from '../../contract/places.ts';
import type { View } from '../../contract/view.ts';
import { projectOnGlobe } from '../../engine/act/geography.ts';
import type { Shown, Surface } from '../../engine/act/notices.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { drawnAt, facesEye, pictureOf } from '../oracles/picture.ts';
import { middleOf, onGround } from '../oracles/pin.ts';
import { Host, pagesOn } from '../run/host.ts';
import { Visitor } from '../run/visitor.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';

afterEach(() => vi.unstubAllGlobals());

/** North up, looking at the equator from longitude zero. */
const surface: Surface = {
  thing: 'globe',
  at: [0, 0, 0],
  axes: [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  radius: 0.3,
  perspective: 0,
};

test('places use the short side of the canvas in CSS pixels, and north goes up', () => {
  expect(project({ surface }, 'globe', [30, 0], 900, 600)).toEqual({ x: 540, y: 300 });
  expect(project({ surface }, 'globe', [0, 30], 600, 900)).toEqual({ x: 300, y: 360 });
});

test('the horizon comes closer in perspective, even with the same side of the globe facing the eye', () => {
  const close = { ...surface, perspective: 1 };
  expect(project({ surface }, 'globe', [80, 0], 900, 600)).toBeDefined();
  expect(project({ surface: close }, 'globe', [80, 0], 900, 600)).toBeUndefined();
  expect(project({ surface: close }, 'globe', [70, 0], 900, 600)).toBeDefined();
  expect(project({ surface }, 'globe', [180, 0], 900, 600)).toBeUndefined();
});

test('nothing is pinned on another world, outside the picture or at an invalid place', () => {
  expect(project({}, 'globe', [0, 0], 600, 600)).toBeUndefined();
  expect(project({ surface }, 'elsewhere', [0, 0], 600, 600)).toBeUndefined();
  expect(project({ surface: { ...surface, radius: 0 } }, 'globe', [0, 0], 600, 600)).toBeUndefined();
  const behind = { ...surface, at: [0, 0, 1], perspective: 1 } as const;
  expect(project({ surface: behind }, 'globe', [0, 0], 600, 600)).toBeUndefined();
  const near = { surface: { ...surface, radius: 2 } };
  for (const point of [
    [20, 0],
    [-20, 0],
    [0, 20],
    [0, -20],
    [360, 0],
    [0, -360],
  ] as const)
    expect(project(near, 'globe', point, 600, 600)).toBeUndefined();
});

function open(visitor: Visitor, view: View): Shown {
  visitor.act({ open: view });
  expect(visitor.untilSettled()).toBeLessThan(Infinity);
  const shown = structuredClone(visitor.shown);
  if (!shown) throw new Error('The engine gave no picture.');
  expect(shown.view).toEqual(view);
  return shown;
}

test.for(WORLDS)(
  'the surface in each notice follows the picture on %s, from orbit to a tilted map',
  async (name) => {
    const world = coarser(tinyWorld(name), 4);
    const { firstView } = world.release;
    const { chosen, date } = firstView;
    const { shelf } = await cooked(world);
    const visitor = new Visitor(new Host(await pagesOn(shelf)), name);
    const { across, down } = visitor.window;
    const short = Math.min(across, down);
    const middle = middleOf(world, chosen, date);
    const focus: Pair = [179.99, 40];
    const angles = { ...firstView.angles, ground: focus };
    for (const width of [2e7, 8e6, 1e6, 2e5, 25_000, 12_000]) {
      const shown = open(visitor, { ...firstView, angles, width, pin: { follows: 'place' } });
      expect(shown.surface?.thing).toBe(chosen);
      const picture = pictureOf(world, visitor.view);
      const points: Pair[] = [focus, [-179.99, 40.01], [175, 43], [-156, 20], [0, -40]];
      for (const ground of points) {
        const place = onGround(world, chosen, { ground }, date);
        const actual = project(shown, chosen, ground, across, down);
        const [right, up] = drawnAt(picture, place) as Pair;
        const x = across / 2 + right * short;
        const y = down / 2 - up * short;
        if (facesEye(picture, place, middle) && x >= 0 && x < across && y >= 0 && y < down) {
          expect(actual?.x).toBeCloseTo(x, 5);
          expect(actual?.y).toBeCloseTo(y, 5);
        } else expect(actual).toBeUndefined();
      }
    }
    // Each tiny world's journey passes its town at the second stop. Add the turn and shift a click can leave.
    const stop = world.journeys[0]?.stops[1]?.view;
    const town = world.things.find(({ place }) => place && 'ground' in place);
    if (!stop || !town?.place || !('ground' in town.place)) throw new Error('Expected a stop near a town.');
    const moved = open(visitor, {
      ...stop,
      width: 8e6,
      away: { since: 8e6, turned: 15, by: [0.2, -0.05, 0] },
    });
    const named = moved.names.find(({ thing }) => thing === town.id);
    if (!named) throw new Error('The town has no name in the picture.');
    const point = project(moved, chosen, town.place.ground, across, down);
    expect(point?.x).toBeCloseTo(across / 2 + named.at[0] * short, 5);
    expect(point?.y).toBeCloseTo(down / 2 - named.at[1] * short, 5);
    for (const width of [6_000, 1e11])
      expect(open(visitor, { ...firstView, angles, width }).surface).toBeUndefined();
  },
);

test('a large overlay may extend offscreen but never projects a point behind the globe', () => {
  const close = { surface: { ...surface, radius: 2 } };
  expect(project(close, 'globe', [30, 0], 600, 600)).toBeUndefined();
  expect(projectOnGlobe(close, 'globe', [30, 0], 600, 600)?.x).toBeCloseTo(900);
  expect(projectOnGlobe(close, 'globe', [170, 0], 600, 600)).toBeUndefined();
});
