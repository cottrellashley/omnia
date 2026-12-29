import { expect, test } from 'vitest';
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
