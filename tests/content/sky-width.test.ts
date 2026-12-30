import { expect, test } from 'vitest';
import { readVisitLink, visitLink } from '../../contract/link.ts';
import { compareDates, rightBefore } from '../../contract/time/dates.ts';
import { lineOfTime, paceOf } from '../../engine/brain/flow.ts';
import { widened } from '../../engine/brain/moves.ts';
import { standOf } from '../../engine/brain/stand.ts';
import { goTo, runTo } from '../../engine/brain/time.ts';
import { widestOn } from '../../engine/brain/whole.ts';
import { blockOf, knownIn } from '../brain/known.ts';
import { movesIn } from '../run/oracles/parts.ts';
import { asked, type Walk, walk } from '../run/walk.ts';
import { cosmos, inCosmos } from './sky.ts';

const world = { ...cosmos, materials: [] };
const known = knownIn(blockOf(world));
const root = inCosmos('universe');
const { firstView, ruler, navigation } = world.release;
const home = known.outside(inCosmos('near-stars'));
if (!navigation || !home) throw new Error('No way home.');
const galaxy = navigation.wholeUntil;
const stars = home.life.start.date;

// Exercise the runtime clock and expanding ruler, including the distinction between a physical
// width and the identical width that a growing universe has temporarily clipped to the ruler.
const moves = {
  ...movesIn(world),
  dated: goTo.bind(null, known),
  ran: runTo.bind(null, known),
  widened: widened.bind(null, known),
  timeAt: lineOfTime.bind(null, known),
  paceOf: paceOf.bind(null, known),
};

function zoomedOut() {
  const visit = walk({ world, moves });
  visit.next();
  const whole = moves.aroundAt(visit.view).find(({ thing }) => thing === root);
  if (!whole) throw new Error('No step for the whole.');
  visit.next([asked(1, { fly: { width: whole.width } })]);
  visit.next([], { passed: 1200 });
  expect(visit.view.chosen).toBe(firstView.chosen);
  expect(visit.view.width / whole.width).toBeCloseTo(1, 12);
  return visit;
}

function reopened(visit: Walk) {
  const target = visit.now.dormant;
  if (!target) throw new Error('No waiting destination.');
  const saved = readVisitLink(
    visitLink(visit.view, { view: target.view, ...(target.inFull && { full: target.inFull }) }),
  ).value;
  if (!saved?.intent) throw new Error('Lost the saved destination.');
  const copy = walk({ world, moves });
  expect(copy.next([asked(1, { open: saved.view, intent: saved.intent, source: 'link' })]).refused).toEqual(
    [],
  );
  return copy;
}

test('the whole keeps its framing through both births, in either direction and across a reload', () => {
  const visit = zoomedOut();
  const share = visit.view.width / ruler.largest;
  const eye = standOf(known, visit.view)?.eye.flat();
  if (!eye) throw new Error('Missing camera.');
  const earlier = [stars, rightBefore(stars), galaxy, rightBefore(galaxy)];
  let number = 1;
  for (const date of [...earlier, ...earlier.toReversed(), firstView.date]) {
    visit.next([asked(++number, { date })]);
    expect(visit.view.date).toEqual(date);
    expect(visit.view.width / widestOn(known, root, date)).toBeCloseTo(share, 12);
    expect(moves.timeAt(visit.view)?.of).toBe(root);
    const axes = standOf(known, visit.view)?.eye.flat();
    for (const [i, component] of eye.entries()) expect(axes?.[i]).toBeCloseTo(component, 10);
    if (visit.now.dormant) expect(reopened(visit).view.width).toBe(visit.view.width);
  }
  expect(visit.view.chosen).toBe(firstView.chosen);
  expect(visit.now.dormant).toBeUndefined();
});

test.each(['flow', 'flow back'] as const)('the clock stays on the whole throughout %s', (pace) => {
  const visit = zoomedOut();
  const share = visit.view.width / ruler.largest;
  const forward = pace === 'flow';
  if (forward) visit.next([asked(2, { date: rightBefore(galaxy) })]);
  visit.next([asked(3, { glide: { pace } })]);
  for (let frame = 0; frame < 220; frame++) {
    const previous = visit.view.date;
    visit.next([], { passed: frame % 2 ? 22 : 5 });
    const { date, width } = visit.view;
    expect(compareDates(date, previous) * (forward ? 1 : -1)).toBeGreaterThanOrEqual(0);
    expect(width / widestOn(known, root, date)).toBeCloseTo(share, 12);
    expect(moves.timeAt(visit.view)?.of).toBe(root);
    if (forward ? compareDates(date, stars) >= 0 : compareDates(date, galaxy) < 0) return;
  }
  throw new Error('The clock did not cross both openings.');
});

test('a clipped physical width recovers in the waiting parent on both sides of a reload', () => {
  const width = 5e25;
  const visit = walk({ world, moves });
  visit.next([asked(1, { open: { ...firstView, width } }), asked(2, { date: galaxy })]);
  expect(visit.view.width).toBeLessThan(width);
  const copy = reopened(visit);
  const later = { ...stars, day: stars.day - 365250000 };
  for (const arrival of [visit, copy]) {
    arrival.next([asked(3, { date: later })]);
    expect(arrival.view.width).toBe(width);
    expect(arrival.now.dormant?.view.chosen).toBe(firstView.chosen);
  }
});

test('zooming out while a destination waits sets the scale for later crossings', () => {
  const visit = walk({ world, moves });
  visit.next([asked(1, { date: rightBefore(stars) })]);
  expect(visit.view.chosen).toBe(inCosmos('milky-way'));
  const whole = moves.aroundAt(visit.view).find(({ thing }) => thing === root);
  if (!whole) throw new Error('Missing the whole while waiting.');
  visit.next([asked(2, { fly: { width: whole.width } })]);
  visit.next([], { passed: 1200 });
  const share = visit.view.width / widestOn(known, root, visit.view.date);
  expect(share).toBeGreaterThan(0.9);
  for (const traveller of [visit, reopened(visit)]) {
    let number = 2;
    for (const date of [rightBefore(galaxy), galaxy, stars, firstView.date]) {
      traveller.next([asked(++number, { date })]);
      expect(traveller.view.width / widestOn(known, root, date)).toBeCloseTo(share, 12);
      expect(moves.timeAt(traveller.view)?.of).toBe(root);
    }
    expect(traveller.view.chosen).toBe(firstView.chosen);
  }
});

test('a width in metres keeps the same heading whether or not the journey stops at a birth', () => {
  const direct = walk({ world, moves });
  const stopped = walk({ world, moves });
  for (const visit of [direct, stopped]) {
    visit.next([asked(1, { open: { ...firstView, width: 1e21 } })]);
    if (visit === stopped) visit.next([asked(2, { date: stars })]);
    visit.next([asked(3, { date: rightBefore(stars) })]);
  }
  expect(direct.view.angles.stars).toEqual(stopped.view.angles.stars);
});

test('the earliest whole refuses a hidden close width even with a conflicting full width', () => {
  const visit = walk({ world, moves });
  const date = rightBefore(galaxy);
  const width = widestOn(known, root, date);
  const open = { ...firstView, chosen: root, date, width };
  const intent = { view: { ...firstView, date }, full: ruler.largest };
  visit.next([asked(1, { open, intent, source: 'link' })]);
  expect(visit.view.width).toBe(width);
});

test('a link at the beginning holds the same view of the sky as the first galaxies appear', () => {
  const visit = walk({ world, moves });
  const date = world.release.start;
  const width = widestOn(known, root, date);
  visit.next([asked(1, { open: { ...firstView, width, date }, source: 'link' })]);
  expect(visit.view.chosen).toBe(root);
  const eye = standOf(known, visit.view)?.eye.flat();
  if (!eye) throw new Error('Missing the earliest camera.');
  visit.next([asked(2, { date: stars })]);
  expect(visit.view.chosen).toBe(firstView.chosen);
  const axes = standOf(known, visit.view)?.eye.flat();
  for (const [i, component] of eye.entries()) expect(axes?.[i]).toBeCloseTo(component, 10);
});

test('turning the early sky survives the return of the original destination and a saved link', () => {
  const visit = zoomedOut();
  visit.next([asked(2, { date: rightBefore(galaxy) }), asked(3, { turn: [0.12, 0.03] })]);
  const eye = standOf(known, visit.view)?.eye.flat();
  if (!eye) throw new Error('Missing the turned camera.');
  for (const traveller of [visit, reopened(visit)]) {
    traveller.next([asked(4, { date: firstView.date })]);
    const axes = standOf(known, traveller.view)?.eye.flat();
    for (const [i, component] of eye.entries()) expect(axes?.[i]).toBeCloseTo(component, 10);
  }
});

test.each([-90, 90])('at latitude %i the top of the wide picture survives a change of axes', (latitude) => {
  const visit = zoomedOut();
  visit.next([asked(2, { date: rightBefore(galaxy) })]);
  const target = visit.now.dormant;
  if (!target) throw new Error('No waiting destination.');
  const open = { ...visit.view, angles: { stars: [73, latitude] as const } };
  visit.next([asked(3, { open, intent: { view: target.view }, source: 'link' })]);
  const eye = standOf(known, visit.view)?.eye.flat();
  if (!eye) throw new Error('Missing the polar camera.');
  let number = 3;
  for (const date of [stars, rightBefore(galaxy), galaxy, firstView.date]) {
    visit.next([asked(++number, { date })]);
    const axes = standOf(known, visit.view)?.eye.flat();
    for (const [i, component] of eye.entries()) expect(axes?.[i]).toBeCloseTo(component, 10);
  }
});
