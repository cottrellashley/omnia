import { describe, expect, test } from 'vitest';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { calledAround } from '../../engine/brain/called.ts';
import { stepIn } from '../../engine/brain/moves.ts';
import { blockOf, knownIn, made } from '../brain/known.ts';
import { insideOf } from '../oracles/inside.ts';
import { cosmos, inCosmos } from './sky.ts';

/* Where somebody comes to who has a whole of our own block in the picture, and turns the wheel in. */

// What things are made of makes no difference to where they lie.
const known = knownIn(blockOf({ ...cosmos, materials: [] }));
const { firstView, ruler, present } = cosmos.release;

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

describe('a zoom in', () => {
  test.for([
    ['universe', 'earth'],
    ['milky-way', 'earth'],
    // The Sun lies in the middle of these.
    ['near-stars', 'sun'],
    ['oort-cloud', 'sun'],
    ['solar-system', 'sun'],
  ] as const)('from the %s leads to the %s', ([from, to]) => {
    for (const times of [1.4, 30]) {
      const view = comeIn(viewOf(from), 2.2e7, times);
      expect(view.chosen).toBe(inCosmos(to));
      // Nothing is left over of what lay in the middle before.
      expect(view.away).toBeUndefined();
    }
  });

  test('from the universe is about the Earth long before that is there', () => {
    // Ten billion years ago our galaxy was there, and the Sun was not.
    const early = { day: -3_652_425_000_000, nanoseconds: 0 };
    expect(comeIn(viewOf('universe', early), 1e21, 3).chosen).toBe(firstView.chosen);
  });
});

test('the steps at the head name the whole way in, whichever whole is chosen', () => {
  const named = (view: View) => calledAround(known, view).map(({ thing }) => thing);
  const way = ['universe', 'milky-way', 'solar-system', 'earth'].map(inCosmos);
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
