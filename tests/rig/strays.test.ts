import { describe, expect, test } from 'vitest';
import { followStrokes, type Point, type Strays } from '../../apps/rig/strays.ts';

/*
 * A made-up zoom whose answer is known. The view comes closer by one hundredth in each picture, about the middle of the
 * picture, so a place that starts at p is at p times 1.01 to the power of n in picture n.
 */

type Spot = readonly [number, number];

const CLOSER = 1.01;
const PICTURES = 60;
/** Where the followed places are in the first picture, in pixels from its middle. All of them lie on level lines. */
const PLACES: readonly Spot[] = [
  [300, 40],
  [-520, 200],
  [80, -310],
  [-10, 5],
];
const LEVEL: Spot = [1, 0];

/** Draws every stroke by a rule, picture by picture, and gives back what the measure says. */
function strays(
  drawn: (place: Spot, picture: number, start: Spot) => Spot,
  cause?: (picture: number) => string | undefined,
  shortSide = 720,
): Strays {
  const follower = followStrokes(shortSide);
  for (let picture = 0; picture < PICTURES; picture += 1) {
    const by = CLOSER ** picture;
    follower.picture(
      PLACES.map((start): Point => {
        const place: Spot = [start[0] * by, start[1] * by];
        const why = cause?.(picture);
        return {
          place,
          way: LEVEL,
          drawn: drawn(place, picture, start),
          ...(why !== undefined && { cause: why }),
        };
      }),
    );
  }
  return follower.strays();
}

const CASES = PLACES.length * PICTURES;

describe('how far strokes stray from their things', () => {
  test('is nothing where each is drawn at its place', () => {
    const { stray, jump } = strays((place) => place);
    expect(stray).toEqual({ count: CASES, middle: 0, p95: 0, p99: 0, most: 0 });
    expect(jump).toMatchObject({ count: CASES - PLACES.length, most: 0 });
  });

  test('is what they lie beside their line, and no jump while that stays the same', () => {
    const { stray, jump } = strays(([x, y]) => [x, y + 0.3]);
    expect(stray.middle).toBeCloseTo(0.3, 9);
    expect(stray.most).toBeCloseTo(0.3, 9);
    expect(jump.most).toBeCloseTo(0, 9);
  });

  test('a stroke that is fixed to the screen is caught, by both marks', () => {
    const { stray, jump } = strays((_, _picture, start) => start);
    const [far] = PLACES.map(([x, y]) => Math.hypot(x, y)).sort((one, other) => other - one);
    // After n pictures the place has gone on by its distance from the middle times 1.01 ** n - 1.
    expect(stray.most).toBeCloseTo((far ?? 0) * (CLOSER ** (PICTURES - 1) - 1), 6);
    expect(jump.most).toBeCloseTo((far ?? 0) * CLOSER ** (PICTURES - 2) * (CLOSER - 1), 6);
    expect(stray.p95).toBeGreaterThan(0.5);
    expect(jump.most).toBeGreaterThan(1);
  });

  test('a stroke that slides along its line is caught, however slowly it goes', () => {
    const { stray, jump } = strays(([x, y], picture) => [x + 0.05 * picture, y]);
    expect(stray.most).toBeCloseTo(0.05 * (PICTURES - 1), 9);
    expect(stray.p95).toBeGreaterThan(0.5);
    expect(jump.most).toBeCloseTo(0.05, 9);
  });

  test('a stroke that runs past its corner does not stray, as long as it stays the same', () => {
    expect(strays(([x, y]) => [x + 1.2, y]).stray.most).toBeCloseTo(0, 9);
    expect(strays(([x, y]) => [x - 0.7, y]).stray.most).toBeCloseTo(0, 9);
    // What lies further off its place than any hand would run is no slip of the hand.
    expect(strays(([x, y]) => [x + 10, y]).stray.middle).toBeCloseTo(8.6, 9);
  });

  test('counts in a picture 720 pixels high, whatever the size of the one that was drawn', () => {
    const drawn = ([x, y]: Spot, picture: number): Spot => [x, picture < 30 ? y + 0.9 : y - 0.9];
    for (const shortSide of [180, 720, 1600]) {
      const { stray, jump } = strays(drawn, undefined, shortSide);
      expect(stray.middle).toBeCloseTo((0.9 * 720) / shortSide, 9);
      expect(jump.most).toBeCloseTo((1.8 * 720) / shortSide, 9);
    }
  });

  test('a stroke that is in the wrong place on its thing goes further astray as the view comes closer', () => {
    const { stray } = strays(([x, y], picture) => [x, y + 0.4 * CLOSER ** picture]);
    expect(stray.most).toBeCloseTo(0.4 * CLOSER ** (PICTURES - 1), 9);
  });

  test('one jump in one picture is seen, however still the stroke lies before and after', () => {
    const { stray, jump } = strays(([x, y], picture) => [x, picture < 30 ? y : y + 1.2]);
    expect(jump.p95).toBeCloseTo(0, 9);
    expect(jump.most).toBeCloseTo(1.2, 9);
    expect(stray.most).toBeCloseTo(1.2, 9);
  });
});

describe('a stroke with a cause to lie elsewhere', () => {
  test('is not counted until it has none any more', () => {
    const growing = (picture: number) => (picture < 20 ? 'it is still growing' : undefined);
    const { stray, jump } = strays(
      ([x, y], picture) => [x, picture < 20 ? y + 40 - 2 * picture : y],
      growing,
    );
    expect(stray).toEqual({ count: PLACES.length * 40, middle: 0, p95: 0, p99: 0, most: 0 });
    // The step out of its growing into its rest is no jump either.
    expect(jump).toMatchObject({ count: PLACES.length * 39, most: 0 });
  });

  test('comes back to the same place when it has been away', () => {
    const away = (picture: number) => (picture > 20 && picture < 40 ? 'it is still growing' : undefined);
    const { stray } = strays(([x, y], picture) => [picture < 40 ? x : x + 2, y], away);
    expect(stray.most).toBeCloseTo(2, 9);
  });
});
