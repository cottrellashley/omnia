import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { readVisitLink, visitLink } from '../../contract/link.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { joinOf, standOf } from '../../engine/brain/stand.ts';
import { blockOf, knownIn } from '../brain/known.ts';
import { cooked } from '../cook/cooked.ts';
import { HAND, midnight, viewOf } from '../oracles/by-hand.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';
import { asked, walk } from './walk.ts';

/** On day six this place is 60 degrees east, or 10 degrees east at rest on the moving lid. */
const here = viewOf(
  'planet',
  0.01,
  { stars: [90, 0], ground: [60, 15] },
  { release: HAND.release.name, date: midnight(6) },
);
const back = { pace: { days: -1, nanoseconds: 0 } };
const forward = { pace: { days: 1, nanoseconds: 0 } };
const size = { across: 720, down: 720 };
let pages: Awaited<ReturnType<typeof pagesOn>>;
let limited: typeof pages;
const navigation = { root: 'block:hand/all', wholeUntil: midnight(2), distantBodies: [] };
beforeAll(async () => {
  pages = await pagesOn((await cooked(HAND)).shelf);
  const world = { ...HAND, release: { ...HAND.release, navigation } };
  limited = await pagesOn((await cooked(world)).shelf);
});
afterEach(() => vi.unstubAllGlobals());

/** Prime real directory pages, outlines, hand motion and clock before comparing routes at identical logical ticks. */
function warm() {
  const visitor = new Visitor(new Host(pages), HAND.release.name, { first: here });
  visitor.act({ follow: 'land' });
  expect(visitor.untilSettled()).toBeLessThan(5000);
  expect(visitor.shown?.tracking).toBe('land');
  expect(visitor.view.pin.rides).toBe('lid');
  return visitor.parts.moves;
}

describe.each(['land', 'coordinates'] as const)('tracking %s', (follow) => {
  const pin = follow === 'land' ? { follows: 'place', rides: 'lid' } : { follows: 'place' };
  test('a shared place keeps the same frame through a closed branch, a cold reload and an immediate seek', () => {
    const make = () => new Visitor(new Host(limited), HAND.release.name);
    const live = make();
    live.act({ open: here });
    live.act({ follow });
    expect(live.untilSettled()).toBeLessThan(5000);
    expect(live.shown?.tracking).toBe(follow);
    const first = live.view;
    expect(first.pin).toEqual(pin);
    // The direct link and the visit that waits must agree at a different position of the moving lid.
    const direct = make();
    direct.act({ open: first, source: 'link' });
    const date = midnight(4);
    direct.act({ date });
    expect(direct.untilSettled()).toBeLessThan(5000);
    live.act({ date: midnight(1) });
    expect(live.untilSettled()).toBeLessThan(5000);
    expect(live.view.chosen).toBe(navigation.root);
    expect(live.shown?.tracking).toBeUndefined();
    const link = readVisitLink(visitLink(live.view, live.shown?.intent)).value;
    if (!link?.intent) throw new Error('The link lost its waiting place.');
    expect(link.intent.view.pin).toEqual(pin);
    expect(link.intent.tracking).toBe(follow);
    const cold = make();
    cold.act({ open: link.view, intent: link.intent, source: 'link' });
    cold.act({ date });
    live.act({ date });
    for (const visit of [direct, live, cold]) {
      expect(visit.untilSettled()).toBeLessThan(5000);
      expect(visit.refused).toEqual([]);
      expect(visit.shown?.tracking).toBe(follow);
      expect(visit.shown?.intent).toBeUndefined();
      expect(visit.view).toMatchObject({ chosen: here.chosen, pin, date, width: first.width });
      expect(visit.view.angles.ground?.[0]).toBeCloseTo(follow === 'land' ? 10 : 60, 8);
      // A one-picture pin alone would be lost at this hand movement.
      visit.act({ zoom: 0.9, at: [0.001, 0] });
      expect(visit.untilSettled()).toBeLessThan(5000);
      expect(visit.view.pin).toEqual(pin);
      expect(visit.shown?.tracking).toBe(follow);
    }
    expect(cold.view).toEqual(live.view);
    expect(cold.view.angles.ground).toEqual(direct.view.angles.ground);
  });

  test.each([0.99, 0.5, 2])(
    'a wheel glide of %s one pixel off centre can overlap rewind, pause and reversal',
    (zoom) => {
      const moves = warm();
      const wheel = { glide: { zoom, at: [1 / size.across, 0] as const } };
      const route = (when: number) => {
        const visit = walk({ world: HAND, from: { view: here }, moves });
        visit.next([asked(1, { follow })], { size });
        if (when < 0) {
          visit.next([asked(2, wheel)], { size });
          for (let i = 0; i < 180; i++) visit.next([], { size });
        }
        visit.next([asked(3, back)], { size });
        for (let i = 0; i < 210; i++) {
          visit.next(i === when ? [asked(4, wheel)] : [], { size });
          expect(visit.view.pin).toEqual(pin);
        }
        visit.next([asked(5, { pace: STILL })]);
        const paused = visit.view;
        visit.next([asked(6, forward)]);
        visit.next([], { passed: 120 });
        expect(visit.view.pin).toEqual(pin);
        return [paused, visit.view];
      };
      const control = route(-1);
      for (const when of [0, 12, 27]) {
        const later = route(when);
        for (const [i, view] of later.entries()) {
          expect(view.date).toEqual(control[i]?.date);
          expect(view.width).toEqual(control[i]?.width);
          expect(view.angles.ground?.[0]).toBeCloseTo(control[i]?.angles.ground?.[0] ?? 0, 6);
          expect(view.angles.ground?.[1]).toBeCloseTo(control[i]?.angles.ground?.[1] ?? 0, 6);
        }
      }
    },
  );
  test('rewinding beyond the ground join returns to the same place, facing it on both sides', () => {
    const moves = warm();
    const known = knownIn(blockOf(HAND));
    const join = joinOf(known, here);
    if (!join) throw new Error('The globe has no ground join.');
    const visit = walk({ world: HAND, from: { view: here }, moves });
    visit.next([asked(1, { follow })]);
    const start = visit.view;
    const wide = join * (1 + 1e-8);
    visit.next([asked(2, { zoom: wide / start.width }), asked(3, { date: midnight(3) })]);
    const outer = standOf(known, visit.view);
    expect(outer?.frame).toBe('stars');
    expect(visit.view.pin).toEqual(pin);
    visit.next([asked(4, { zoom: 1 - 2e-8 })]);
    const inner = standOf(known, visit.view);
    expect(inner?.frame).toBe('ground');
    expect(visit.view.pin).toEqual(pin);
    expect(visit.view.angles.ground).toEqual(start.angles.ground);
    for (const [i, n] of (outer?.eye.flat() ?? []).entries()) expect(inner?.eye.flat()[i]).toBeCloseTo(n, 8);
    // Deliberately turning in space instead selects a fresh ground on descent.
    visit.next([asked(5, { zoom: 2 }), asked(6, { turn: [0.01, 0] }), asked(7, { zoom: 0.5 })]);
    expect(visit.view.angles.ground).not.toEqual(start.angles.ground);
    expect(visit.now.tracking).toBe(follow);
  });

  test('a turn, an instant aimed zoom and a time seek in one tick keep the policy, including after restoring a link', () => {
    const visit = walk({ world: HAND, from: { view: here }, moves: warm() });
    visit.next([asked(1, { follow })]);
    const actions = [
      asked(2, { turn: [0.005, 0] }),
      asked(3, { zoom: 0.9, at: [0.1, 0] }),
      asked(4, { date: midnight(5) }),
    ];
    visit.next([asked(5, { open: visit.view, tracking: follow }), ...actions]);
    expect(visit.now.tracking).toBe(follow);
    expect(visit.view.pin).toEqual(pin);
    expect(visit.view.angles.ground?.[0]).not.toEqual(follow === 'land' ? 10 : 60);
    visit.next([asked(7, { choose: 'block:hand/star' })]);
    expect(visit.now.tracking).toBeUndefined();
  });

  test('changing mode after a turn in space applies the new choice at the next ground crossing', () => {
    const moves = warm();
    const visit = walk({ world: HAND, from: { view: here }, moves });
    const other = follow === 'land' ? 'coordinates' : 'land';
    visit.next([asked(1, { follow: other }), asked(2, { zoom: 500 }), asked(3, { turn: [0.001, 0] })]);
    const outer = visit.view;
    expect(outer.pin).toEqual({ follows: 'body' });
    visit.next([asked(4, { follow })]);
    expect(visit.now.tracking).toBe(follow);
    expect(visit.view).toEqual(outer);
    const visitor = new Visitor(new Host(pages), HAND.release.name, { first: outer });
    visitor.act({ follow });
    expect(visitor.untilSettled()).toBeLessThan(5000);
    expect(visitor.shown?.tracking).toBe(follow);
    expect(visitor.view.pin).toEqual({ follows: 'body' });
    const reopened = walk({ world: HAND, moves });
    reopened.next([asked(5, { open: outer, tracking: follow })]);
    for (const route of [visit, reopened]) {
      route.next([asked(6, { zoom: 0.002 }), asked(7, { date: midnight(5) })]);
      expect(route.now.tracking).toBe(follow);
      expect(route.view.pin).toEqual(pin);
    }
    expect(reopened.view).toEqual(visit.view);
  });
});

test('a scripted place with no follow request still releases at the ground join', () => {
  const visit = walk({ world: HAND, from: { view: here }, moves: warm() });
  visit.next([asked(1, { follow: 'land' })]);
  visit.next([asked(2, { open: visit.view }), asked(3, { zoom: 1000 })]);
  expect(visit.now.tracking).toBeUndefined();
  expect(visit.view.pin).toEqual({ follows: 'body' });
});

test('the wired visit holds the source date until a delayed outline can carry the destination', () => {
  const host = new Host(pages);
  host.lateOf = (key) => ('layers' in (pages.get(key)?.unpacked ?? {}) ? 700 : 0);
  const seen: View[] = [];
  const visitor = new Visitor(host, HAND.release.name, { first: here, sees: ({ view }) => seen.push(view) });
  visitor.act({ follow: 'land' });
  const first = visitor.act({ date: midnight(5) });
  visitor.goOn(450);
  expect(visitor.shown?.tracking).toBe('pending');
  expect(visitor.shown?.settled).not.toBe('yes');
  expect(visitor.view.date).toEqual(here.date);
  expect(visitor.isWaiting(first)).toBe(true);
  visitor.act({ date: midnight(4) });
  expect(visitor.untilSettled()).toBeLessThan(5000);
  expect(visitor.refused.map(({ number }) => number)).toEqual([first]);
  expect(visitor.shown?.tracking).toBe('land');
  expect(visitor.view.date).toEqual(midnight(4));
  expect(visitor.view.pin.rides).toBe('lid');
  expect(visitor.view.angles.ground?.[0]).toBeCloseTo(10, 8);
  for (const view of seen) {
    if (view.date.day !== here.date.day) {
      expect(view.date).toEqual(midnight(4));
      expect(view.pin.rides).toBe('lid');
    }
  }
});

test('an uncovered point reports fixed geography without forgetting the requested land policy', () => {
  const first = { ...here, angles: { ...here.angles, ground: [-75, 15] as const } };
  const visitor = new Visitor(new Host(pages), HAND.release.name, { first });
  visitor.act({ follow: 'land' });
  visitor.act({ date: midnight(4) });
  expect(visitor.untilSettled()).toBeLessThan(5000);
  expect(visitor.shown?.tracking).toBe('unavailable');
  expect(visitor.view.pin).toEqual({ follows: 'place' });
  expect(visitor.view.angles.ground).toEqual(first.angles.ground);
  visitor.act({ follow: 'coordinates' });
  visitor.goOn(60);
  expect(visitor.shown?.tracking).toBe('coordinates');
});

test('opening unresolved land and seeking in one action batch waits for the original plate', () => {
  const moves = warm();
  let ready = false;
  const visit = walk({
    world: HAND,
    moves: { ...moves, riding: (view, taken) => (ready ? moves.riding(view, taken) : undefined) },
  });
  const open = { ...here, pin: { follows: 'place' as const } };
  const start = visit.next([asked(1, { open, tracking: 'land' }), asked(2, { date: midnight(5) })]);
  expect(start.done).toEqual([1]);
  expect(visit.view.date).toEqual(here.date);
  expect(visit.now.place?.latest).toBe(true);
  ready = true;
  expect(visit.next().done).toEqual([2]);
  expect(visit.view.date).toEqual(midnight(5));
  expect(visit.view.pin.rides).toBe('lid');
  expect(visit.view.angles.ground?.[0]).toBeCloseTo(10, 8);
});

test('a link with a waiting ground choice can seek before its delayed outline arrives', () => {
  const moves = warm();
  const world = { ...HAND, release: { ...HAND.release, navigation } };
  let ready = false;
  const visit = walk({
    world,
    moves: { ...moves, riding: (view, taken) => (ready ? moves.riding(view, taken) : undefined) },
  });
  const open = viewOf('all', 1e6, { stars: [90, 0] }, { date: midnight(1), release: HAND.release.name });
  const original = { ...here, pin: { follows: 'place' as const } };
  const intent = { view: original, tracking: 'land' as const };
  const start = visit.next([asked(1, { open, source: 'link', intent }), asked(2, { date: midnight(5) })]);
  expect(start.refused).toEqual([]);
  expect(start.done).toEqual([1]);
  expect(visit.now.dormant?.place?.latest).toBe(true);
  expect(visit.view.chosen).toBe(navigation.root);
  ready = true;
  expect(visit.next().done).toEqual([2]);
  expect(visit.view.date).toEqual(midnight(5));
  expect(visit.view.pin.rides).toBe('lid');
  expect(visit.now.tracking).toBe('land');
  expect(visit.view.angles.ground?.[0]).toBeCloseTo(10, 8);
});

test('unavailable land and a turn off the ground each keep the chosen frame in a waiting link', () => {
  for (const ground of [[-75, 15], undefined] as const) {
    const source = new Visitor(new Host(limited), HAND.release.name);
    const target = ground
      ? { ...here, angles: { ...here.angles, ground } }
      : { ...here, width: 5, angles: { stars: here.angles.stars } };
    source.act({ open: target, tracking: 'land' });
    expect(source.untilSettled()).toBeLessThan(5000);
    expect(source.shown?.tracking).toBe(ground ? 'unavailable' : 'land');
    expect(source.view.pin.rides).toBeUndefined();
    source.act({ date: midnight(1) });
    expect(source.untilSettled()).toBeLessThan(5000);
    const link = readVisitLink(visitLink(source.view, source.shown?.intent)).value;
    if (!link?.intent) throw new Error('The waiting frame was lost.');
    expect(link.intent.tracking).toBe('land');
    const cold = new Visitor(new Host(limited), HAND.release.name);
    cold.act({ open: link.view, source: 'link', intent: link.intent });
    cold.act({ date: here.date });
    expect(cold.untilSettled()).toBeLessThan(5000);
    expect(cold.refused).toEqual([]);
    expect(cold.shown?.tracking).toBe(ground ? 'unavailable' : 'land');
    expect(cold.view.pin.follows).toBe(ground ? 'place' : 'body');
  }
});
