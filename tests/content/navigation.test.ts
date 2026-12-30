import { expect, test } from 'vitest';
import { readVisitLink, visitLink } from '../../contract/link.ts';
import { rightBefore } from '../../contract/time/dates.ts';
import { asked, walk } from '../run/walk.ts';
import { cosmos, inCosmos } from './sky.ts';

const { firstView, navigation } = cosmos.release;
const root = inCosmos('universe');
const milkyWay = inCosmos('milky-way');
const andromeda = inCosmos('andromeda');
const world = { ...cosmos, materials: [] };

function birth(thing: string) {
  const found = cosmos.things.find(({ id }) => id === thing);
  if (!found) throw new Error(`No such thing in the release: ${thing}`);
  return found.life.start.date;
}

test('the actual release keeps its individual stellar lamps at a distance', () => {
  expect(navigation?.root).toBe(root);
  expect(navigation?.wholeUntil).toEqual(birth(milkyWay));
  const lamps = cosmos.parts.flatMap((part) =>
    part.kind === 'body' && part.phases.some(({ light }) => light) ? [part.of] : [],
  );
  expect(lamps).toContain(inCosmos('sun'));
  expect(lamps).toContain(inCosmos('sirius-b'));
  expect(navigation?.distantBodies).toEqual(lamps.sort());
  const visit = walk({ world });
  const moves = lamps.map((choose, at) => asked(at + 1, { choose }));
  expect(visit.next(moves).refused).toHaveLength(moves.length);
  expect(visit.view).toEqual(firstView);
});

test('a galaxy that forms later opens on its own date, whether by link, rewind or a new choice', () => {
  const date = rightBefore(birth(andromeda));
  const target = { ...firstView, chosen: andromeda, width: 1e22, angles: { stars: firstView.angles.stars } };
  const visit = walk({ world });
  visit.next([asked(1, { open: { ...target, date } })]);
  expect(visit.view).toMatchObject({ chosen: root, date });
  expect(
    visit.next([asked(2, { fly: { to: andromeda } }), asked(3, { choose: andromeda })]).refused,
  ).toHaveLength(2);
  visit.next([asked(4, { date: birth(andromeda) })]);
  expect(visit.view).toMatchObject({ chosen: andromeda, width: target.width });
  visit.next([asked(5, { date })]);
  expect(visit.view.chosen).toBe(root);
  visit.next([asked(6, { choose: milkyWay }), asked(7, { date: firstView.date })]);
  expect(visit.view.chosen).toBe(milkyWay);
});

test('a place on a plate survives the trip through the time of the whole alone', () => {
  const visit = walk({ world });
  const ground = [11.84703599, 47.14353446] as const;
  const here = {
    ...firstView,
    width: 32_595,
    pin: { follows: 'place', rides: 'africa' } as const,
    angles: { ...firstView.angles, ground },
  };
  expect(visit.next([asked(1, { open: here })]).refused).toEqual([]);
  expect(visit.view).toEqual(here);
  const date = rightBefore(birth(milkyWay));
  expect(visit.next([asked(2, { date })]).refused).toEqual([]);
  expect(visit.view).toMatchObject({ chosen: root, date, pin: { follows: 'body' } });
  // Crossing into space sets the sky angles from the ground. The returning pin keeps its own ground angles.
  const stars = visit.view.angles.stars;
  const waiting = visit.now.dormant;
  if (!waiting) throw new Error('No place waits.');
  const saved = readVisitLink(visitLink(visit.view, { view: waiting.view })).value;
  if (!saved?.intent) throw new Error('No place was saved.');
  const cold = walk({ world });
  const loaded = cold.next([asked(1, { open: saved.view, source: 'link', intent: saved.intent })]);
  expect(loaded.refused).toEqual([]);
  expect(cold.view).toEqual(visit.view);
  cold.next([asked(2, { date: here.date })]);
  visit.next([asked(3, { follow: 'land' })]);
  expect(visit.view.chosen).toBe(root);
  expect(visit.next([asked(4, { date: here.date })]).refused).toEqual([]);
  expect(visit.view).toEqual({ ...here, angles: { ground, stars } });
  expect(cold.view).toEqual(visit.view);
  visit.next([asked(5, { follow: 'coordinates' })]);
  expect(visit.view.pin).toEqual({ follows: 'place' });
  expect(visit.view.angles.ground).toEqual(ground);
});

test('a cluster opens before a named galaxy inside it and the intended galaxy survives both crossings', () => {
  const galaxy = inCosmos('m87');
  const cluster = inCosmos('virgo-cluster');
  const first = birth(galaxy);
  const before = rightBefore(first);
  const target = { ...firstView, chosen: galaxy, width: 1e21, angles: { stars: firstView.angles.stars } };
  expect(navigation?.later?.find(({ ids }) => ids.includes(galaxy))?.from).toEqual(first);
  const direct = walk({ world });
  direct.next([asked(1, { open: { ...target, date: before } })]);
  expect(direct.view.chosen).toBe(cluster);
  expect(direct.now.dormant?.view.chosen).toBe(galaxy);
  const tested = direct.next([
    asked(2, { choose: galaxy }),
    asked(3, { fly: { to: galaxy } }),
    asked(4, { pick: galaxy }),
  ]);
  expect(tested.refused).toHaveLength(3);
  direct.next([asked(5, { zoom: 1.1 }), asked(6, { pick: 'nothing' })]);
  expect(direct.now.dormant?.view.chosen).toBe(galaxy);
  const saved = { view: direct.now.dormant?.view ?? target };
  const cold = walk({ world, unknown: [galaxy] });
  cold.next([asked(1, { open: direct.view, intent: saved })]);
  expect(cold.now.waits).toHaveLength(1);
  cold.learns(galaxy);
  cold.next();
  expect(cold.view).toEqual(direct.view);
  for (const visit of [direct, cold]) {
    visit.next([asked(5, { date: rightBefore(birth(milkyWay)) })]);
    expect(visit.view.chosen).toBe(root);
    visit.next([asked(6, { date: before })]);
    expect(visit.view.chosen).toBe(cluster);
    visit.next([asked(7, { date: first })]);
    expect(visit.view).toMatchObject({ chosen: galaxy, width: target.width, date: first });
    expect(visit.now.dormant).toBeUndefined();
  }
});

test('a historic Sun link leads to the Solar System and a binary component to its own system', () => {
  for (const [old, parent] of [
    ['sun', 'solar-system'],
    ['sirius-b', 'sirius'],
  ] as const) {
    const visit = walk({ world });
    const view = { ...firstView, chosen: inCosmos(old), width: 1e7 };
    const opening = visit.next([asked(1, { open: view, source: 'link' })]);
    expect(opening.refused).toEqual([]);
    expect(opening.redirected).toBe('parent');
    expect(visit.view).toMatchObject({
      chosen: inCosmos(parent),
      date: firstView.date,
      angles: { stars: firstView.angles.stars },
    });
    expect(visit.view.width).toBeGreaterThan(view.width);
  }
});

test('a picked galaxy can close while its cluster is still open, and the link still works', () => {
  const galaxy = inCosmos('m87');
  const cluster = inCosmos('virgo-cluster');
  const host = { ...firstView, chosen: cluster, width: 1e23, angles: { stars: firstView.angles.stars } };
  const visit = walk({ world });
  visit.next([asked(1, { open: host }), asked(2, { pick: galaxy })]);
  expect(visit.view.picked).toBe(galaxy);
  visit.next([asked(3, { date: rightBefore(birth(galaxy)) })]);
  expect(visit.view.chosen).toBe(cluster);
  expect(visit.view.picked).toBeUndefined();
  const cold = walk({ world });
  expect(cold.next([asked(1, { open: visit.view, source: 'link' })]).refused).toEqual([]);
  expect(cold.view).toEqual(visit.view);
});
