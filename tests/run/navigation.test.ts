import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { readVisitLink, visitLink } from '../../contract/link.ts';
import { rightBefore } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import { readWorld } from '../../contract/world.ts';
import { widestOn } from '../../engine/brain/whole.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { filesOf, worldIn } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

const SUN = 'block:one/sun';
const SYSTEM = 'block:one/system';
const ROOT = 'block:one/all';
const GALAXY = 'block:one/galaxy';

function recipes(id = GALAXY) {
  return filesOf('one').map(({ path, text }) => ({
    path,
    text: text.replace(
      'release: one',
      `release: one\nnavigation: { whole until: ${id}, distant bodies: [star] }`,
    ),
  }));
}

const world = coarser(worldIn(recipes()), 4);
const { name, firstView, start, navigation } = world.release;
if (!navigation) throw new Error('No rules for this visit.');
const opens = navigation.wholeUntil;
const before = rightBefore(opens);
const whole = { ...firstView, chosen: ROOT, width: world.release.ruler.largest };
const system = { ...firstView, chosen: SYSTEM, width: 1e13 };

let pages: Awaited<ReturnType<typeof pagesOn>>;
beforeAll(async () => {
  pages = await pagesOn((await cooked(world)).shelf);
});
afterEach(() => vi.unstubAllGlobals());

test('the rule names a thing, and the first view cannot name a distant body', () => {
  expect(readWorld(recipes('block:one/unknown')).faults).toMatchObject([
    { said: expect.stringContaining('block:one/unknown') },
  ]);
  const files = recipes().map(({ path, text }) => ({
    path,
    text: text.replace('chosen: block:one/home', 'chosen: block:one/sun'),
  }));
  expect(readWorld(files).faults?.some(({ said }) => said.includes('visitors'))).toBe(true);
});

test('a visit receives the authored rule and refuses direct targets even while their pages are missing', () => {
  const visit = new Visitor(new Host(pages), name, { first: { ...firstView, chosen: SUN } });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.parts.release?.navigation).toEqual({ root: ROOT, wholeUntil: opens, distantBodies: [SUN] });
  expect(visit.view).toEqual(firstView);
  expect(visit.refused).toHaveLength(1);
  const actions = [
    { choose: SUN },
    { pick: SUN },
    { fly: { to: SUN } },
    { fly: { place: { on: SUN, at: [0, 0], width: 100 } } },
    { open: { ...firstView, picked: SUN } },
    { open: { ...firstView, kept: { thing: SUN, since: firstView.width } } },
  ] as const;
  for (const action of actions) visit.act(action);
  visit.act({ find: 'sun' });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(1 + actions.length);
  expect(visit.view).toEqual(firstView);
  expect(visit.found[0]?.found).toEqual([]);
});

test('neither a width flight nor an automatic step in can target the body at the centre of a system', () => {
  const visit = new Visitor(new Host(pages), name, { first: system });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.shown?.around.map(({ thing }) => thing)).not.toContain(SUN);
  expect(visit.shown?.names.map(({ thing }) => thing)).not.toContain(SUN);
  const width = 1e7;
  visit.act({ fly: { width } });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(1);
  visit.act({ zoom: width / system.width });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  const limit = visit.view.width;
  expect(limit).toBeGreaterThan(width);
  expect(limit).toBeLessThan(system.width);
  visit.act({ open: system });
  visit.act({ glide: { zoom: width / system.width } });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view.chosen).toBe(SYSTEM);
  expect(visit.view.width).toBe(limit);
  // A saved link to the system at a stellar surface width cannot bypass the same transition.
  const cold = new Visitor(new Host(pages), name, { first: { ...system, width } });
  expect(cold.untilSettled()).toBeLessThan(2_000);
  expect(cold.view.chosen).toBe(SYSTEM);
  expect(cold.view.width).toBe(limit);
});

test('a rewind holds the destination until the opening instant, including in a single batch of actions', () => {
  const visit = new Visitor(new Host(pages), name);
  expect(visit.untilSettled()).toBeLessThan(2_000);
  visit.act({ date: before });
  // A search sent with the jump must answer for its destination, even with the old page still resident.
  visit.act({ find: 'home' });
  visit.act({ zoom: 0.01 });
  visit.act({ glide: { zoom: 0.1 } });
  visit.act({ fly: { width: 10 } });
  const actions = [
    { fly: { to: SYSTEM, width: 10 } },
    { fly: { place: { on: firstView.chosen, at: [0, 0], width: 10 } } },
    { choose: SYSTEM },
    { pick: SYSTEM },
  ] as const;
  for (const action of actions) visit.act(action);
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(actions.length);
  const known = visit.parts.held.known;
  if (!known) throw new Error('No release was loaded.');
  const largest = widestOn(known, ROOT, before);
  expect(visit.shown?.wholeRuler).toEqual({ largest, smallest: largest / 8 });
  expect(visit.view.width).toBe(largest / 8);
  expect(visit.shown?.around.map(({ thing }) => thing)).toEqual([ROOT]);
  expect(visit.view).toMatchObject({ chosen: ROOT, date: before });
  expect(visit.found[0]?.found).toEqual([]);
  visit.act({ date: opens });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.shown?.wholeRuler).toBeUndefined();
  expect(visit.view).toMatchObject({ chosen: firstView.chosen, date: opens, width: firstView.width });
  visit.act({ date: firstView.date });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view.chosen).toBe(firstView.chosen);
});

test('an early deep link turns and runs at the width of the growing whole, then resumes its requested subject', () => {
  const visit = new Visitor(new Host(pages), name, { first: { ...system, date: start } });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  const known = visit.parts.held.known;
  if (!known) throw new Error('No release was loaded.');
  expect(visit.view.chosen).toBe(ROOT);
  expect(visit.view.width / widestOn(known, ROOT, start)).toBeCloseTo(1, 12);
  visit.act({ turn: [0.15, -0.1] });
  visit.act({ date: { ...opens, day: opens.day - 3 } });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  const stars = visit.view.angles.stars;
  expect(stars).not.toEqual(whole.angles.stars);
  expect(visit.view.width / widestOn(known, ROOT, visit.view.date)).toBeCloseTo(1, 12);
  visit.act({ pace: { days: 60, nanoseconds: 0 } });
  visit.goOn(250);
  visit.act({ pace: STILL });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view).toMatchObject({ chosen: SYSTEM, angles: { stars }, width: system.width });
  visit.act({ pace: { days: -120, nanoseconds: 0 } });
  visit.goOn(500);
  visit.act({ pace: STILL });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view.chosen).toBe(ROOT);
  expect(visit.view.width / widestOn(known, ROOT, visit.view.date)).toBeCloseTo(1, 12);
});

test('old links redirect to the enclosing system and can never make a star the destination', () => {
  const changes: string[] = [];
  const visit = new Visitor(new Host(pages), name, {
    sees: ({ redirected }) => {
      if (redirected) changes.push(redirected);
    },
  });
  const date = { ...firstView.date, nanoseconds: 1, finer: '00002' };
  const stars = [21, -15] as const;
  const old = { ...firstView, date, chosen: SUN, angles: { stars }, width: 10 };
  visit.act({ open: old, source: 'link' });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(0);
  expect(visit.view).toMatchObject({ chosen: SYSTEM, date, angles: { stars }, pin: { follows: 'body' } });
  expect(visit.view.width).toBeGreaterThan(old.width);
  expect(changes).toEqual(['parent']);
  visit.act({
    open: { ...firstView, picked: SUN, kept: { thing: SUN, since: firstView.width } },
    source: 'link',
  });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view).toEqual(firstView);
  expect(changes).toEqual(['parent', 'selection']);
  visit.act({ open: old });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(1);
});

test('an early link reopens cold and follows the waiting target at the current date after a turn', () => {
  const live = new Visitor(new Host(pages), name, { first: system });
  live.act({ date: before });
  live.act({ turn: [0.15, 0.05] });
  expect(live.untilSettled()).toBeLessThan(2_000);
  expect(live.shown?.intent?.view.chosen).toBe(SYSTEM);
  const link = visitLink(live.view, live.shown?.intent);
  const saved = readVisitLink(link).value;
  if (!saved?.intent) throw new Error('No target travelled with the visible view.');
  const reloaded = new Visitor(new Host(pages), name);
  reloaded.act({ open: saved.view, intent: saved.intent, source: 'link' });
  expect(reloaded.untilSettled()).toBeLessThan(2_000);
  expect(reloaded.view).toEqual(live.view);
  expect(reloaded.shown?.intent).toEqual(live.shown?.intent);
  for (const visit of [live, reloaded]) {
    visit.act({ date: opens });
    expect(visit.untilSettled()).toBeLessThan(2_000);
    expect(visit.shown?.intent).toBeUndefined();
    expect(visit.view).toMatchObject({ chosen: SYSTEM, date: opens, width: system.width });
  }
  expect(reloaded.view).toEqual(live.view);
});

test('a hidden target cannot smuggle in a star, an invalid plate, a stale date or a new release', () => {
  const visit = new Visitor(new Host(pages), name);
  for (const view of [
    { ...system, chosen: SUN },
    { ...system, picked: SUN },
    { ...system, kept: { thing: SUN, since: 1 } },
    { ...system, release: 'two' },
    { ...system, date: rightBefore(start) },
    { ...firstView, pin: { follows: 'place' as const, rides: 'missing' } },
  ])
    visit.act({ open: { ...whole, date: before }, source: 'link', intent: { view } });
  visit.act({ open: whole, intent: { view: system } });
  visit.act({
    open: { ...whole, date: before },
    intent: { view: system, full: world.release.ruler.largest * 2 },
  });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.refused).toHaveLength(8);
  expect(visit.view).toEqual(firstView);
});

test('opening the early whole does not queue a sudden zoom when the first branch opens', () => {
  const first = { ...whole, date: { ...opens, day: opens.day - 3 }, width: 1e23 };
  const visit = new Visitor(new Host(pages), name, { first });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  const known = visit.parts.held.known;
  if (!known) throw new Error('No release was loaded.');
  expect(visit.view.width / widestOn(known, ROOT, first.date)).toBeCloseTo(1, 12);
  expect(visit.shown?.intent).toBeUndefined();
  visit.act({ pace: { days: 60, nanoseconds: 0 } });
  visit.goOn(250);
  visit.act({ pace: STILL });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.view.date.day).toBeGreaterThan(opens.day);
  expect(visit.view.width / widestOn(known, ROOT, visit.view.date)).toBeCloseTo(1, 12);

  // A width actually visited later is a real choice. Keep it through a rewind and a reload.
  const later = { ...whole, width: 1e23 };
  visit.act({ open: later });
  visit.act({ date: before });
  expect(visit.untilSettled()).toBeLessThan(2_000);
  expect(visit.shown?.intent?.view.width).toBe(later.width);
  const saved = readVisitLink(visitLink(visit.view, visit.shown?.intent));
  if (!saved.value?.intent) throw new Error('No saved destination.');
  const copy = new Visitor(new Host(pages), name);
  copy.act({ open: saved.value.view, intent: saved.value.intent, source: 'link' });
  copy.act({ date: later.date });
  expect(copy.untilSettled()).toBeLessThan(2_000);
  expect(copy.view).toMatchObject({ chosen: ROOT, date: later.date, width: later.width });
});
