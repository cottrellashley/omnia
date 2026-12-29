import { describe, expect, test } from 'vitest';
import type { Spot } from '../../engine/plan/plan.ts';
import { blocksFor, type Past, pastOf, type Stand, wasAt } from '../../engine/stages/space/past.ts';
import { randomWholes } from '../random.ts';

/* Where the matter behind a pixel of the glow lay in the picture before. The oracle puts a point into both pictures. */

const LIGHT_YEAR = 9.46e15;
const RADIUS = 50_000 * LIGHT_YEAR;

interface Looking {
  /** What the picture shows in its middle, in metres from the middle of the galaxy, and how wide it is there. */
  readonly at: Spot;
  readonly width: number;
  /** From where it looks, in degrees round the galaxy and above its plane. */
  readonly from: readonly [round: number, above: number];
  readonly bright?: number;
}

const PERSPECTIVE = 0.8;

function standOf(
  { at, width, from: [round, above], bright = 1 }: Looking,
  others: Partial<Stand> = {},
): Stand {
  const [a, b] = [(round * Math.PI) / 180, (above * Math.PI) / 180];
  const toward: Spot = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  const right: Spot = [-Math.sin(a), Math.cos(a), 0];
  const up: Spot = [-Math.sin(b) * Math.cos(a), -Math.sin(b) * Math.sin(a), Math.cos(b)];
  const eye = at.map(
    (part, axis) => part + ((toward[axis] as number) * width) / PERSPECTIVE,
  ) as unknown as Spot;
  const leaned = [0.8 * PERSPECTIVE, 0.5 * PERSPECTIVE] as const;
  const pixels = [1600, 1000] as const;
  return {
    of: 'galaxy',
    eye,
    right,
    up,
    toward,
    radius: RADIUS,
    isFlat: true,
    leaned,
    pixels,
    bright,
    ...others,
  };
}

/** Where a point lies in a picture, from -1 to 1. */
function inPicture({ eye, right, up, toward, leaned }: Stand, point: Spot): readonly [number, number] {
  const off = point.map((part, axis) => part - (eye[axis] as number));
  const along = (way: Spot) => off.reduce((sum, part, axis) => sum + part * (way[axis] as number), 0);
  const away = -along(toward);
  return [along(right) / away / leaned[0], along(up) / away / leaned[1]];
}

const SUN: Spot = [26_000 * LIGHT_YEAR, 0, 50 * LIGHT_YEAR];

describe('where the light of the glow comes from', () => {
  test.each<[string, Looking, Looking]>([
    [
      'the whole galaxy on the way out',
      { at: SUN, width: 1.02e5 * LIGHT_YEAR, from: [20, 60] },
      { at: SUN, width: 1e5 * LIGHT_YEAR, from: [20, 60] },
    ],
    [
      'the whole galaxy as it is turned',
      { at: SUN, width: 1e5 * LIGHT_YEAR, from: [23, 58] },
      { at: SUN, width: 1e5 * LIGHT_YEAR, from: [20, 60] },
    ],
    [
      'from far away',
      { at: SUN, width: 1.05e6 * LIGHT_YEAR, from: [-120, 25] },
      { at: SUN, width: 1e6 * LIGHT_YEAR, from: [-120, 25] },
    ],
    [
      'as the middle of the picture goes on',
      { at: [0, 0, 0], width: 6e4 * LIGHT_YEAR, from: [0, 40] },
      { at: [2e3 * LIGHT_YEAR, 0, 0], width: 6e4 * LIGHT_YEAR, from: [0, 40] },
    ],
  ])('in the plane of a disc is found again: %s', (_, now, before) => {
    const [one, other] = [standOf(now), standOf(before)];
    const past = pastOf(one, other);
    if (!past) throw new Error('This picture is to have a past.');
    const whole = randomWholes(7n);
    const random = () => whole(0, 1e9) / 1e9;
    let seen = 0;
    for (let count = 0; count < 500; count += 1) {
      const [out, round] = [Math.sqrt(random()) * 0.95 * RADIUS, 2 * Math.PI * random()];
      const point: Spot = [out * Math.cos(round), out * Math.sin(round), 0];
      const place = inPicture(one, point);
      if (Math.max(...place.map(Math.abs)) > 1) continue;
      seen += 1;
      const [x, y] = wasAt(past, one, other, place) ?? [Number.NaN, 0];
      const [right, up] = inPicture(other, point);
      expect(Math.hypot(x - right, y - up)).toBeLessThan(1e-6);
    }
    expect(seen).toBeGreaterThan(50);
  });

  test.each([
    ['in a picture that stands still', 1],
    ['with a picture that goes along', 1.03],
  ])('is found further in while a disc grows %s', (_, goesAlong) => {
    const [grown, width] = [1.03, 1e5 * LIGHT_YEAR];
    const one = standOf({ at: [0, 0, 0], width, from: [20, 60] });
    const other = standOf(
      { at: [0, 0, 0], width: width / goesAlong, from: [20, 60] },
      { radius: RADIUS / grown },
    );
    const past = pastOf(one, other) as Past;
    for (const [out, round] of [
      [0.2, 1],
      [0.6, 2.5],
      [0.7, 5],
    ] as const) {
      const point: Spot = [out * RADIUS * Math.cos(round), out * RADIUS * Math.sin(round), 0];
      const [x, y] = wasAt(past, one, other, inPicture(one, point)) ?? [Number.NaN, 0];
      const [right, up] = inPicture(other, point.map((part) => part / grown) as unknown as Spot);
      expect(Math.hypot(x - right, y - up)).toBeLessThan(1e-9);
      if (goesAlong === grown)
        expect([x, y]).toEqual(inPicture(one, point).map((part) => expect.closeTo(part, 9)));
    }
  });

  const here: Looking = { at: SUN, width: 1e5 * LIGHT_YEAR, from: [20, 60] };
  test('keeps its place from inside, where nothing but a turn can move it', () => {
    const [one, other] = [1.02, 1].map((times) => standOf({ ...here, width: 2e7 * times })) as [Stand, Stand];
    const past = pastOf(one, other) as Past;
    for (const place of [
      [0, 0],
      [0.9, -0.7],
      [-0.3, 1],
    ] as const) {
      const [x, y] = wasAt(past, one, other, place) ?? [Number.NaN, 0];
      expect(Math.hypot(x - place[0], y - place[1])).toBeLessThan(1e-9);
    }
  });

  test.each<[string, Stand]>([
    ['another place', standOf({ ...here, width: 3e7 })],
    ['another side', standOf({ ...here, from: [60, 60] })],
    ['another thing', standOf(here, { of: 'another galaxy' })],
    ['a time when all was twice as bright', standOf({ ...here, bright: 2 })],
  ])('is not looked for after a jump from %s', (_, before) => {
    expect(pastOf(standOf(here), standOf(here))).toBeDefined();
    expect(pastOf(standOf(here), before)).toBeUndefined();
  });
});

describe('the parts of a glow', () => {
  test.each([
    [60, 4],
    [120, 8],
  ])('at %i pictures a second give each pixel of a block its turn in every %i pictures', (aSecond, many) => {
    const { across, down, turns } = blocksFor(aSecond);
    expect(across * down).toBe(many);
    expect(turns.length % many).toBe(0);
    for (let first = 0; first < turns.length; first += many) {
      const run = turns.slice(first, first + many);
      expect(run.toSorted((one, other) => one - other)).toEqual(Array.from({ length: many }, (_, at) => at));
    }
  });
});
