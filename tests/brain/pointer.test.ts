import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { View } from '../../contract/view.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import { type Aim, aimedFrom, zoomedAt } from '../../engine/brain/pointer.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { pointsAtNothing } from '../oracles/inside.ts';
import { zoomed } from '../oracles/moves.ts';
import type { Spot } from '../oracles/rays.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { JUMP, PIXELS, pixelsApart } from './apart.ts';
import { blockOf, knownIn, made } from './known.ts';
import { CLOSEST, spotsIn } from './spots.ts';
import { lotsOf, WINDOW } from './views.ts';

/* A zoom at a spot of the picture, by decision note D-0217. What lies there is worked out from the oracles alone. */

const { inFromRadii, inToRadii, edgeDegrees, outFromRadii, outToRadii } = limits.pictures.pointer;
const { middleFromMetres, middleToMetres, halvingLeaves } = limits.pictures.pointer;

/** A tenth of a picture away from the middle and more, and never at the edge. */
const SPOTS = [
  [0.3, 0.2],
  [-0.5, 0.1],
  [0.05, -0.4],
] as const;

/** How many degrees lie between two ways that are each 1 long. */
function degreesApart(one: Spot, other: Spot): number {
  const cosine = one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
  return (Math.acos(Math.min(1, Math.max(-1, cosine))) * 180) / Math.PI;
}

/** How many degrees a place on a ball lies from the nearer pole. */
function fromPole(way: Spot): number {
  return degreesApart([0, 0, Math.sign(way[2])], way);
}

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { groundIn, wayUnder, drawnOn, asideIn, isRoundPole, hasPole } = spotsIn(world);

  /** The view after a zoom at a spot, and what the next one there is for. */
  function zoomAt(view: View, width: number, aim: Aim) {
    return zoomedAt(known, view, width, WINDOW, aim) ?? { view: made(zoomTo(known, view, width)), aim };
  }

  /**
   * Whether a place on a ground can be brought to a spot of such a picture for certain. No drag goes over a pole. So the place
   * has to lie further from there than from the middle of the picture.
   */
  function canBeHeld(view: View, body: Id, way: Spot, spot: readonly [number, number]): boolean {
    if (!hasPole(view, body)) return true;
    const [seen, under] = [wayUnder(view, body, spot), wayUnder(view, body, [0, 0])];
    if (!seen || !under || isRoundPole(view, body)) return false;
    return fromPole(way) > degreesApart(seen, under) + 1;
  }

  test('over a ground what lies at that spot stays there, and further out the middle does', () => {
    const lots = lotsOf(world, 1701n);
    const count = {
      'stays, on the way in': 0,
      'stays, on the way out': 0,
      'stays in part': 0,
      'into the middle': 0,
      'no ground': 0,
    };
    for (let at = 0; at < 1500; at += 1) {
      const view = lots.isSo(5) ? lots.view() : lots.viewOfGround();
      const spot = lots.oneOf(SPOTS);
      const width = view.width * lots.oneOf([0.9, 0.97, 1.05, 2, 0.5]);
      const words = `to ${width} at ${spot} of ${JSON.stringify(view)}`;
      const plain = zoomed(world, view, width);
      const { view: next } = zoomAt(view, width, { at: spot });
      expect(next.width, words).toBeCloseTo(plain.width, 9 - Math.log10(plain.width));
      const ground = groundIn(view);
      const way = ground && wayUnder(view, ground.body, spot);
      const isInward = width < view.width;
      const [all, none] = isInward ? [inToRadii, inFromRadii] : [outFromRadii, outToRadii];
      const [wide, narrow] = [Math.max(view.width, next.width), Math.min(view.width, next.width)];
      if (!ground || !way || narrow >= none * ground.radius) {
        expect(pixelsApart(world, next, plain), words).toBeLessThan(JUMP);
        count[ground && way ? 'into the middle' : 'no ground'] += 1;
        continue;
      }
      if (narrow < Math.max(CLOSEST, middleFromMetres)) continue;
      if (!canBeHeld(plain, ground.body, way, spot)) continue;
      const farOff = (view: View) => {
        const [right = 9, up = 9] = drawnOn(view, ground.body, way) ?? [];
        return Math.hypot(right - spot[0], up - spot[1]);
      };
      const isHeld = wide <= all * ground.radius && asideIn(view, ground.body, way) <= edgeDegrees;
      if (isHeld) expect(farOff(next) * PIXELS, words).toBeLessThan(JUMP);
      // With a pole close to the middle, up goes round that at the least step, and what lies further out goes along.
      else if (fromPole(wayUnder(view, ground.body, [0, 0]) ?? way) < 10) continue;
      // Everywhere else it goes no further than it would without a hand.
      else expect((farOff(next) - farOff(plain)) * PIXELS, words).toBeLessThan(JUMP);
      if (!isHeld) count['stays in part'] += 1;
      else count[isInward ? 'stays, on the way in' : 'stays, on the way out'] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(12);
  });

  test('what somebody points at on the whole globe is where they come to', () => {
    const lots = lotsOf(world, 1705n);
    let count = 0;
    for (let at = 0; count < 25 && at < 1500; at += 1) {
      const given = lots.viewOfGround();
      const ball = groundIn(given);
      if (!ball || given.away || given.kept) continue;
      const from: View = { ...given, width: inToRadii * ball.radius };
      const spot = lots.oneOf([
        [0.1, 0.06],
        [-0.13, 0.03],
        [0.02, -0.12],
      ] as const);
      const way = groundIn(from) && wayUnder(from, ball.body, spot);
      if (!way || asideIn(from, ball.body, way) > edgeDegrees || !canBeHeld(from, ball.body, way, spot))
        continue;
      // Close to a pole, up goes round it while the eye leans back.
      if (Math.abs(way[2]) > 0.9) continue;
      let [view, aim]: [View, Aim] = [from, { at: spot }];
      while (view.width > 1.2 * middleFromMetres) {
        ({ view, aim } = zoomAt(view, Math.max(view.width * 0.7, middleFromMetres), aim));
        const [right = 9, up = 9] = drawnOn(view, ball.body, way) ?? [];
        const words = `at ${spot} of ${JSON.stringify(view)}, from ${JSON.stringify(from)}`;
        expect(Math.hypot(right - spot[0], up - spot[1]) * PIXELS, words).toBeLessThan(JUMP);
      }
      count += 1;
    }
    expect(count).toBeGreaterThan(12);
  });

  test('who goes in and out again by the same steps comes back to where they were', () => {
    const lots = lotsOf(world, 1702n);
    let count = 0;
    for (let at = 0; count < 40 && at < 900; at += 1) {
      const from = lots.viewOfGround();
      const ground = groundIn(from);
      // What a click has left over wears off either way, so a view with some of it never comes back.
      if (!ground || from.away || from.kept || from.width > outFromRadii * ground.radius) continue;
      const spot = lots.oneOf(SPOTS);
      const widths = [1, 0.95, 0.9, 0.8, 0.72, 0.6].map((share) => share * from.width);
      if (from.width * 0.6 < middleFromMetres || !wayUnder(from, ground.body, spot)) continue;
      if (hasPole(from, ground.body)) continue;
      let view = made(zoomTo(known, from, from.width));
      const first = zoomAt(view, view.width * (1 - 1e-9), { at: spot }).view;
      view = first;
      for (const width of [...widths.slice(1), ...widths.toReversed().slice(1)]) {
        ({ view } = zoomAt(view, width, { at: spot }));
      }
      const way = made(wayUnder(from, ground.body, [0, 0]));
      const [right = 9, up = 9] = drawnOn(view, ground.body, way) ?? [];
      expect(Math.hypot(right, up) * PIXELS, JSON.stringify(from)).toBeLessThan(10 * JUMP);
      count += 1;
    }
    expect(count).toBeGreaterThan(15);
  });

  test('close by, what somebody pointed at comes to the middle on the way in, and stays there on the way out', () => {
    const lots = lotsOf(world, 1703n);
    let count = 0;
    for (let at = 0; count < 40 && at < 900; at += 1) {
      const given = lots.viewOfGround();
      const from: View = { ...given, width: lots.oneOf([middleFromMetres * 1.5, middleToMetres]) };
      const ground = groundIn(from);
      if (!ground || from.away || from.kept || from.width > outFromRadii * ground.radius) continue;
      if (isRoundPole(from, ground.body)) continue;
      const spot = lots.oneOf(SPOTS);
      const way = made(wayUnder(from, ground.body, spot));
      const farOff = (view: View) => Math.hypot(...(drawnOn(view, ground.body, way) ?? [9, 9]));
      let [view, aim]: [View, Aim] = [from, { at: spot }];
      let before = farOff(view);
      while (view.width > 0.3) {
        ({ view, aim } = zoomAt(view, view.width * 0.9, aim));
        const now = farOff(view);
        expect(now, JSON.stringify(view)).toBeLessThanOrEqual(before + 1e-6);
        // It never comes so fast that it runs over the picture.
        expect(before - now, JSON.stringify(view)).toBeLessThan(0.18 * Math.hypot(...spot));
        before = now;
      }
      // From a width of 10 m on the way goes by thirds.
      const halvings = Math.log2(Math.min(from.width, middleToMetres) / view.width);
      expect(before).toBeLessThan(Math.hypot(...spot) * halvingLeaves ** halvings * 1.05 + 1e-6);
      const least = before;
      while (view.width < 300) ({ view, aim } = zoomAt(view, view.width * 1.1, aim));
      expect(farOff(view)).toBeLessThan(least + 1e-6);
      count += 1;
    }
    expect(count).toBeGreaterThan(15);
  });

  test('while a ground is too far off to point at a place on it, a pointer that rests points at nothing', () => {
    const lots = lotsOf(world, 1705n);
    const count = { nothing: 0, 'a place': 0 };
    for (let at = 0; at < 2000; at += 1) {
      const view: View = lots.isSo() ? lots.view() : lots.viewOfGround();
      const aim: Aim = { at: [0.1, 0.2] };
      const isNothing = pointsAtNothing(world, view);
      expect(aimedFrom(known, view, aim), JSON.stringify(view)).toEqual(
        isNothing ? { ...aim, rests: true } : aim,
      );
      // Once it rests it goes on doing so, however close the ground comes.
      expect(aimedFrom(known, view, { ...aim, rests: true })).toEqual({ ...aim, rests: true });
      count[isNothing ? 'nothing' : 'a place'] += 1;
    }
    for (const times of Object.values(count)) expect(times).toBeGreaterThan(200);
  });

  test('somebody who points elsewhere takes along what lies there, and lets go of what they pointed at before', () => {
    const lots = lotsOf(world, 1704n);
    let count = 0;
    for (let at = 0; count < 20 && at < 900; at += 1) {
      const from: View = { ...lots.viewOfGround(), width: 1000 };
      const ground = groundIn(from);
      if (!ground || from.away || from.kept) continue;
      if (isRoundPole(from, ground.body)) continue;
      const first = zoomAt(from, 12, { at: [0.4, 0.1] });
      const spot = [-0.3, 0.2] as const;
      const way = made(wayUnder(first.view, ground.body, spot));
      const next = zoomAt(first.view, 6, { at: spot });
      const [right, up] = made(drawnOn(next.view, ground.body, way));
      expect(right / spot[0]).toBeCloseTo(up / spot[1], 6);
      expect(right / spot[0]).toBeLessThan(0.6);
      count += 1;
    }
    expect(count).toBeGreaterThan(10);
  });
});
