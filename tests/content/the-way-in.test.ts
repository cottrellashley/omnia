import { describe, expect, test } from 'vitest';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { calledAround } from '../../engine/brain/called.ts';
import { stepIn, zoomTo } from '../../engine/brain/moves.ts';
import { placeOnGround } from '../../engine/brain/over.ts';
import { spotOn } from '../../engine/brain/places.ts';
import { standOf } from '../../engine/brain/stand.ts';
import { goTo } from '../../engine/brain/time.ts';
import { wayTo } from '../../engine/brain/tree.ts';
import { blockOf, knownIn, made } from '../brain/known.ts';
import { insideOf } from '../oracles/inside.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/* Where somebody comes to who has a whole of our own block in the picture, and turns the wheel in. */

// What things are made of makes no difference to where they lie.
const known = knownIn(blockOf({ ...cosmos, materials: [] }));
const { firstView, ruler, present } = cosmos.release;

const NEW_YORK = 'block:new-york/town';

/** A view of a thing, from the side from which the first view looks, as wide as the ruler allows. */
function viewOf(name: string, date: ExactDate = present, width: number = ruler.largest): View {
  const { ground: _, ...angles } = firstView.angles;
  return { ...firstView, chosen: inCosmos(name), angles, date, width };
}

/** The view that a hand comes to which zooms in by steps of so many times. */
function comeIn(from: View, width: number, times: number): View {
  let view = from;
  while (view.width > width) {
    view = made(stepIn(known, view, Math.max(width, view.width / times))).view;
  }
  return view;
}

/** How far New York lies from the middle of a picture, in widths of it. */
function fromMiddle(view: View): number {
  const { ground } = made(standOf(known, view));
  const place = made(placeOnGround(made(wayTo(known, NEW_YORK))));
  const [right, up] = spotOn(made(ground), place, view.date).at;
  return Math.hypot(right, up) / view.width;
}

describe('a zoom in', () => {
  test.for(['universe', 'milky-way'])('from the %s leads home to New York', (from) => {
    for (const times of [1.4, 30]) {
      const globe = comeIn(viewOf(from), 2.2e7, times);
      expect(globe.chosen).toBe(NEW_YORK);
      expect(fromMiddle(globe)).toBeLessThan(0.01);
      const close = comeIn(globe, 1e5, times);
      expect(fromMiddle(close)).toBeLessThan(1e-9);
      // Nothing is left over of what lay in the middle before.
      expect(close.away).toBeUndefined();
    }
  });

  test.for([
    // The Sun lies in the middle of these.
    ['near-stars', 'sun'],
    ['oort-cloud', 'sun'],
    ['solar-system', 'sun'],
  ] as const)('from the %s leads to the %s', ([from, to]) => {
    for (const times of [1.4, 30]) {
      const view = comeIn(viewOf(from), 2.2e7, times);
      expect(view.chosen).toBe(inCosmos(to));
      expect(view.away).toBeUndefined();
    }
  });

  test('leads back to New York after the first view, whatever date it is by then', () => {
    const out = made(zoomTo(known, firstView, ruler.largest));
    const back = comeIn(out, firstView.width, 3);
    expect(back.chosen).toBe(firstView.chosen);
    expect(fromMiddle(back)).toBeLessThan(0.01);
    const bang = made(goTo(known, out, cosmos.release.start)).view;
    const now = made(goTo(known, bang, present)).view;
    const home = comeIn(now, firstView.width, 3);
    expect(home.chosen).toBe(NEW_YORK);
    expect(fromMiddle(home)).toBeLessThan(0.01);
  });

  test('from the universe reaches the open part of the way home before New York exists', () => {
    // Ten billion years ago our galaxy was there, but our neighbourhood had not opened.
    const earlyGalaxy = { day: -3_652_425_000_000, nanoseconds: 0 };
    expect(comeIn(viewOf('universe', earlyGalaxy), 1e21, 3).chosen).toBe(inCosmos('milky-way'));
    // Once the neighbourhood opens, home is Earth even before the Sun is there.
    for (const early of [{ day: -2_556_697_500_000, nanoseconds: 0 }, dateOf('1000-06-01 17:00')]) {
      expect(comeIn(viewOf('universe', early), 1e21, 3).chosen).toBe(firstView.chosen);
    }
  });
});

test('the steps at the head name the whole way in, whichever whole is chosen', () => {
  const named = (view: View) => calledAround(known, view).map(({ thing }) => thing);
  const way = [...['universe', 'milky-way', 'solar-system', 'earth'].map(inCosmos), NEW_YORK];
  for (const name of ['universe', 'milky-way']) {
    expect(named(viewOf(name))).toEqual(expect.arrayContaining(way));
  }
  expect(named(viewOf('solar-system', present, 1e13)).at(-1)).toBe(inCosmos('sun'));
  expect(insideOf(cosmos, viewOf('andromeda', present, 1e22))).toBeUndefined();
});

test('from a moon, the step to its planet leads to that itself, because it does not lie round the moon', () => {
  for (const [moon, planet] of [
    ['moon', 'earth'],
    ['titan', 'saturn'],
    ['io', 'jupiter'],
  ] as const) {
    const around = calledAround(known, viewOf(moon, present, 1e7));
    const beside = around.filter(({ isElsewhere }) => isElsewhere).map(({ thing }) => thing);
    expect(beside).toEqual([inCosmos(planet)]);
  }
});
