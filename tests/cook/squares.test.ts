import { describe, expect, test } from 'vitest';
import { TILT } from '../../contract/tilt.ts';
import { standsAgainst } from '../../cook/ground/against.ts';
import { seenFrom } from '../../cook/ground/hidden.ts';
import { skyOver } from '../../cook/ground/sky.ts';
import { both, type Plot, squaresOf } from '../../cook/ground/squares.ts';
import { hiderOf, placeOf, type Standing, sightOf } from '../../cook/ground/standing.ts';
import { randomWholes } from '../random.ts';
import { randomTown } from './built.ts';

const FACING = { heading: 200, tilt: TILT };

/** The box round each building, as close as it can be. */
function plotsOf(town: readonly Standing[]): Plot[] {
  const sight = sightOf(FACING);
  return town.map((one, of): Plot => {
    const onSheet = one.bodies.map((body) => hiderOf(sight, one, of, body).box).reduce(both);
    return { at: [one.at[0], one.at[1]], onGround: placeOf(one), onSheet };
  });
}

/** All that is found of the sides of some buildings. */
function found(all: readonly Standing[], own?: readonly number[]) {
  const seen = seenFrom(FACING, all, own);
  return { seen, against: standsAgainst(all, own), sky: skyOver(all, seen, own) };
}

describe.each([30, 170, 5000])('a ground cut into squares of %i m', (across) => {
  const town = randomTown(randomWholes(11n), 400);
  const squares = squaresOf(plotsOf(town), across);

  test('has each building in one square', () => {
    const own = squares.flatMap(({ near, own }) => own.map((place) => near[place]));
    expect(own.toSorted((a, b) => Number(a) - Number(b))).toEqual([...town.keys()]);
  });

  test('gives each building the same as the ground in one piece', () => {
    const whole = found(town);
    for (const { near, own } of squares) {
      const part = found(
        near.map((of) => town[of] as Standing),
        own,
      );
      for (const [at, place] of own.entries()) {
        const of = near[place] as number;
        expect(part.seen[at]).toEqual(whole.seen[of]);
        expect(part.against[at]).toEqual(whole.against[of]);
        expect(part.sky[at]).toEqual(whole.sky[of]);
      }
    }
  });
});
