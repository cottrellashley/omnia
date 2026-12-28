import { describe, expect, test } from 'vitest';
import { dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Thing } from '../../contract/things.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { type Stand, seenIn, standOf } from '../../engine/brain/stand.ts';
import type { Vector } from '../../engine/brain/vectors.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { aboutAt } from '../oracles/about.ts';
import { largestRadius, placeOnGround } from '../oracles/ground.ts';
import { furthestByShare } from '../oracles/growth.ts';
import { type Picture, pictureOf, seenAt } from '../oracles/picture.ts';
import { frameOf, middleOf, starAxes } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn } from './known.ts';
import { lotsOf, WINDOW, wayToGo } from './views.ts';

/** How far a pinned point may lie from where the precise answer has it, in pixels. */
const DRIFT = limits.pictures.pin.atMostPixels;

/** So many times narrower is the view when the up of a thing has come to the top than when it begins to. */
const TIMES = limits.pictures.wayIn.fromTimes * limits.pictures.wayIn.topAtPartOf;

/** The same world in which each thing but one stands almost on its head beside what it lies in. */
function onItsHead(world: World): World {
  const things = world.things.map((thing): Thing => {
    const { lean } = thing.frame;
    return { ...thing, frame: { ...thing.frame, ...(lean && { lean: { ...lean, by: 177 } }) } };
  });
  return { ...world, things };
}

const CASES = WORLDS.flatMap((name): [string, World][] => {
  const world = tinyWorld(name);
  return [
    [`tiny world ${name}`, world],
    [`tiny world ${name} on its head`, onItsHead(world)],
  ];
});

describe.for(CASES)('%s', { timeout: 60_000 }, ([, world]) => {
  const known = knownIn(blockOf(world));
  const stand = (view: View) => standOf(known, view) as Stand;

  test('a view is about what the oracle says, and the same frame is in front', () => {
    const lots = lotsOf(world, 1n);
    const states = new Set<string>();
    for (let at = 0; at < 5000; at += 1) {
      const view = lots.view();
      const { state, about } = aboutAt(world, view.chosen, view.date);
      const { subject, frame } = stand(view);
      const found = [subject.state, subject.way.at(-1)?.id, frame];
      expect(found, JSON.stringify(view)).toEqual([state, about, frameOf(world, view)]);
      states.add(`${state}, ${frame}`);
    }
    // Both frames, each with at least three of the four states.
    expect(states.size).toBeGreaterThanOrEqual(6);
  });

  test('the eye looks as the precise oracle says, and everything on the way lies where it says', () => {
    const lots = lotsOf(world, 2n);
    let frames = 0;
    for (let at = 0; at < 1000; at += 1) {
      const view = lots.view();
      const [mine, picture] = [stand(view), pictureOf(world, view)];
      const words = JSON.stringify(view);
      expect(turnBetween(mine, picture), words).toBeLessThan(1e-13);
      // It is as wide and as deep. The eye stands where the oracle has it.
      expect(mine.width / picture.width, words).toBeCloseTo(1, 12);
      expect(mine.perspective, words).toBeCloseTo(picture.perspective, 12);
      const far = 1 + wayToGo(view, picture);
      expect(offInPixels(mine, picture, view), words).toBeLessThan((DRIFT / 1000) * Math.max(1, far / 1e6));
      if (mine.frame === 'ground') frames += 1;
    }
    expect(frames).toBeGreaterThan(150);
  });

  // Things that lean toward one line have ups that lie half a turn apart from there, and both ways round are as long.
  test('right over a pole, what is rounded off never sends the picture round the other way', () => {
    const lots = lotsOf(world, 3n);
    let turns = 0;
    for (let at = 0; at < 1000; at += 1) {
      const { chosen, ...rest } = lots.view();
      const [longitude, latitude] = [lots.between(-180, 180), lots.oneOf([-90, 90])];
      const [view, beside] = [0, 1e-7].map((by) => ({
        ...rest,
        chosen,
        angles: { stars: [longitude + by, latitude] as const },
      })) as [View, View];
      const [one, other] = [stand(view), stand(beside)];
      if (one.turned !== 0) turns += 1;
      const off = Math.max(
        ...one.eye.flat().map((share, on) => Math.abs(share - (other.eye.flat()[on] ?? 9))),
      );
      expect(off, JSON.stringify(view)).toBeLessThan(1e-8);
    }
    expect(turns).toBeGreaterThan(150);
  });

  test('up comes to the top of the picture gently, and is there before the ground comes in front', () => {
    const lots = lotsOf(world, 4n);
    const inSpace = world.things.filter(({ id }) => widthsOfUp(id).last > 0 && !placeOnGround(world, id));
    const all = Math.log2(TIMES);
    /** So many doublings lie between two views. */
    const step = 1 / 64;
    const count = { inside: 0, outside: 0 };
    let fastest = 0;
    for (let at = 0; at < 2000; at += 1) {
      const { id, parent = id } = lots.oneOf(inSpace);
      const { away: _, ...any } = lots.viewOf(id);
      if (aboutAt(world, id, any.date).about !== id) continue;
      const { first, last } = widthsOfUp(id);
      const words = JSON.stringify(any);
      // From close by its own up is at the top, and from far out that of what it lies in.
      const inside = stand({ ...any, width: last * (1 + 1e-12) });
      if (!isRightOverPole(inside, id)) {
        expect(fromTop(inside, id), words).toBeLessThan(1e-9);
        count.inside += 1;
      }
      const outside = stand({ ...any, width: first });
      if (!isRightOverPole(outside, parent) && isDone(parent, first)) {
        expect(fromTop(outside, parent), words).toBeLessThan(1e-9);
        count.outside += 1;
      }
      const width = first * 2 ** -lots.between(0, all - step);
      if (!isDone(parent, width)) continue;
      const [before, after] = [width, width * 2 ** -step].map((width) => stand({ ...any, width })) as [
        Stand,
        Stand,
      ];
      const turn = (Math.acos(Math.min(1, dot(before.eye[1], after.eye[1]))) * 180) / Math.PI;
      // Half a turn, begun and ended without a jerk, goes half as fast again in its middle as it does on the whole.
      expect(turn / step, words).toBeLessThan((1.5 * 180) / all + 0.01);
      fastest = Math.max(fastest, turn / step);
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(100);
    expect(fastest).toBeGreaterThan(5);
    // So where the view grows ten times narrower in a second, no top turns by more than this in that second.
    expect(((1.5 * 180) / all) * Math.log2(10)).toBeLessThan(130);
  });

  /** The two widths between which the up of a thing comes to the top on the way in. A thing in the middle has none. */
  function widthsOfUp(id: Id): { first: number; last: number } {
    const { place } = world.things.find((thing) => thing.id === id) ?? {};
    const orbit = place && 'orbit' in place ? place.orbit.radius : 0;
    const point = place && 'point' in place ? Math.hypot(...place.point) : 0;
    const far = Math.max(orbit, point, furthestByShare(world, id));
    const { groundJoin, wayIn } = limits.pictures;
    const last = Math.max(far / wayIn.topAtPartOf, groundJoin.atRadii * largestRadius(world, id));
    return { first: TIMES * last, last };
  }

  /** Whether the up of a thing is at the top for good, and that of all that it lies in was before it. */
  function isDone(id: Id, width: number): boolean {
    const { parent } = world.things.find((thing) => thing.id === id) ?? {};
    const { last } = widthsOfUp(id);
    return parent === undefined || ((last === 0 || width < last) && isDone(parent, width));
  }

  /** How far the up of a thing is from the top of a picture, in degrees either way. */
  function fromTop({ eye: [right, up] }: Stand, id: Id): number {
    const axis = starAxes(world, id)[2].map(toNumber) as unknown as Vector;
    return Math.abs((Math.atan2(dot(axis, right), dot(axis, up)) * 180) / Math.PI);
  }

  function isRightOverPole({ eye: [, , toEye] }: Stand, id: Id): boolean {
    return Math.abs(dot(starAxes(world, id)[2].map(toNumber) as unknown as Vector, toEye)) > 1 - 1e-9;
  }

  /** How far the axes of the two eyes lie apart at most, on any one of the three axes that all is measured along. */
  function turnBetween({ eye }: Stand, picture: Picture): number {
    const [mine, exact] = [eye.flat(), picture.eye.flat().map(toNumber)];
    return Math.max(...mine.map((share, at) => Math.abs(share - (exact[at] ?? 9))));
  }

  /**
   * How far anything on the way lies from where the oracle has it. What lies outside the picture may be off by as many
   * times more as it is further away.
   */
  function offInPixels(mine: Stand, picture: Picture, { date }: View): number {
    const { subject, places, width } = mine;
    const pixels = Math.min(WINDOW.across, WINDOW.down);
    return Math.max(
      ...places.map((_, at) => {
        const place = seenIn(mine, at) ?? [];
        const exact = seenAt(picture, middleOf(world, subject.way[at]?.id ?? '', date));
        const off = Math.hypot(...place.map((metres, on) => metres / width - (exact[on] ?? 0)));
        return (off / Math.max(1, Math.hypot(...exact))) * pixels;
      }),
    );
  }
});
