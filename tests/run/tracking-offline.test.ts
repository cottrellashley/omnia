import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import type { View } from '../../contract/view.ts';
import type { Failure } from '../../engine/load/fetching.ts';
import { cooked } from '../cook/cooked.ts';
import { HAND, midnight, viewOf } from '../oracles/by-hand.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

const here = viewOf(
  'planet',
  0.01,
  { stars: [90, 0], ground: [60, 15] },
  { release: HAND.release.name, date: midnight(6) },
);
const destination = midnight(4);
let pages: Awaited<ReturnType<typeof pagesOn>>;

beforeAll(async () => {
  pages = await pagesOn((await cooked(HAND)).shelf);
});
afterEach(() => vi.unstubAllGlobals());

function seek(fault: (attempt: number) => Failure | undefined) {
  const host = new Host(pages);
  let attempts = 0;
  host.faultOf = (key) => ('layers' in (pages.get(key)?.unpacked ?? {}) ? fault(++attempts) : undefined);
  const seen: View[] = [];
  const visitor = new Visitor(host, HAND.release.name, { first: here, sees: ({ view }) => seen.push(view) });
  visitor.act({ follow: 'land' });
  const request = visitor.act({ date: destination });
  return { visitor, seen, request, attempts: () => attempts };
}

test.each(['no answer', 'wrong'] as const)(
  'a transient outline failure (%s) keeps the original date and plate until the retry',
  (failure) => {
    const { visitor, seen, attempts } = seek((n) => (n === 1 ? failure : undefined));
    expect(visitor.untilSettled()).toBeLessThan(5000);
    expect(attempts()).toBeGreaterThanOrEqual(2);
    expect(visitor.shown?.tracking).toBe('land');
    expect(visitor.view.date).toEqual(destination);
    expect(visitor.view.angles.ground?.[0]).toBeCloseTo(10, 8);
    for (const view of seen) {
      if (view.date.day !== here.date.day) expect(view.pin.rides).toBe('lid');
    }
  },
);

test('an outage followed by a corrupt copy still retries the host', () => {
  const { visitor, attempts } = seek((n) => (n === 1 ? 'no answer' : n === 2 ? 'wrong' : undefined));
  expect(visitor.untilSettled()).toBeLessThan(5000);
  expect(attempts()).toBeGreaterThanOrEqual(3);
  expect(visitor.view.pin.rides).toBe('lid');
  expect(visitor.view.date).toEqual(destination);
});

test('a visitor can cancel a land seek while offline by choosing coordinates', () => {
  const { visitor, request, attempts } = seek(() => 'no answer');
  visitor.goOn(900);
  expect(attempts()).toBeGreaterThan(0);
  expect(visitor.shown?.tracking).toBe('pending');
  expect(visitor.view.date).toEqual(here.date);
  expect(visitor.isWaiting(request)).toBe(true);
  visitor.act({ follow: 'coordinates' });
  visitor.goOn(100);
  expect(visitor.refused.map(({ number }) => number)).toContain(request);
  expect(visitor.shown?.tracking).toBe('coordinates');
  visitor.act({ date: destination });
  visitor.goOn(100);
  expect(visitor.view.date).toEqual(destination);
  expect(visitor.view.pin.rides).toBeUndefined();
});

test.each(['not there', 'wrong'] as const)(
  'an unusable host outline (%s) releases the seek with an unavailable notice',
  (failure) => {
    const { visitor, request } = seek(() => failure);
    visitor.goOn(2000);
    expect(visitor.isWaiting(request)).toBe(false);
    expect(visitor.view.date).toEqual(destination);
    expect(visitor.shown?.tracking).toBe('unavailable');
  },
);

test('a waiting place can switch to fixed coordinates while its outline is offline', async () => {
  const navigation = { root: 'block:hand/all', wholeUntil: midnight(2), distantBodies: [] };
  const world = { ...HAND, release: { ...HAND.release, navigation } };
  const limited = await pagesOn((await cooked(world)).shelf);
  const host = new Host(limited);
  let offline = true;
  host.faultOf = (key) =>
    offline && 'layers' in (limited.get(key)?.unpacked ?? {}) ? 'no answer' : undefined;
  const visitor = new Visitor(host, world.release.name);
  const open = viewOf('all', 1e6, { stars: [90, 0] }, { date: midnight(1), release: world.release.name });
  const view = { ...here, pin: { follows: 'place' as const } };
  visitor.act({ open, source: 'link', intent: { view, tracking: 'land' } });
  const first = visitor.act({ date: destination });
  visitor.goOn(900);
  expect(host.wentWrong).toBeGreaterThan(0);
  expect(visitor.isWaiting(first)).toBe(true);
  expect(visitor.view.chosen).toBe(navigation.root);
  expect(visitor.shown?.intent?.tracking).toBe('land');
  expect(visitor.shown?.intentPending).toBe(true);
  expect(visitor.shown?.tracking).toBeUndefined();
  visitor.act({ turn: [0.05, 0] });
  visitor.act({ follow: 'coordinates' });
  visitor.goOn(100);
  expect(visitor.refused.map(({ number }) => number)).toContain(first);
  expect(visitor.shown?.intent?.tracking).toBe('coordinates');
  expect(visitor.shown?.intentPending).toBeUndefined();
  visitor.act({ date: destination });
  visitor.goOn(100);
  expect(visitor.view.date).toEqual(destination);
  expect(visitor.shown?.tracking).toBe('coordinates');
  offline = false;
  visitor.goOn(3000);
  expect(visitor.view.angles.ground).toEqual(here.angles.ground);
  expect(visitor.view.pin).toEqual({ follows: 'place' });
});
