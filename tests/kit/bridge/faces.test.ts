import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import { type FaceOfBridge, madeOfBridge, type Rod } from '../../../kit/templates/bridge/faces.ts';
import type { StretchOfBridge } from '../../../kit/templates/bridge/stretch.ts';
import type { Corner } from '../../../kit/templates/building/solid.ts';
import { randomWholes } from '../../random.ts';
import { levelBridge } from './some.ts';

/* What a bridge is built of: what a person who looks at a real one would expect of it. */

const cablesOf = (rods: readonly Rod[]) =>
  rods.filter(({ paint, counts }) => paint === 'cable' && counts >= 1_000);
const ropesOf = (rods: readonly Rod[]) =>
  rods.filter(({ paint, counts }) => paint === 'cable' && counts < 1_000);
const isPlumb = ({ from, to }: Rod) => Math.hypot(from[0] - to[0], from[1] - to[1]) < 1e-6;
const long = ({ from, to }: Rod) => Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]);
const round = (corner: Corner) => corner.map((one) => Math.round(one * 1_000) + 0).join(' ');

/** The same bridge as two stretches that meet in one of its corners. */
function inTwo(whole: StretchOfBridge, cut: number): readonly StretchOfBridge[] {
  const last = whole.corners.length - 1;
  const alongOf = (corner: number) => {
    let along = whole.begins;
    for (let at = 1; at <= corner; at += 1) {
      const [a, b] = [whole.corners[at - 1]?.at, whole.corners[at]?.at] as [Offset, Offset];
      along += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return along;
  };
  return [
    { ...whole, corners: whole.corners.slice(0, cut + 2), own: [0, cut] },
    { ...whole, corners: whole.corners.slice(cut - 1), own: [1, last - cut + 1], begins: alongOf(cut - 1) },
  ];
}

describe('what holds a bridge', () => {
  test('a cable follows the curve of a rope that carries a level road', () => {
    const cables = cablesOf(madeOfBridge(levelBridge()).rods);
    const curve = (y: number) => {
      if (y > 100 && y < 500) return 42 + 48 * ((y - 300) / 200) ** 2;
      // Between a tower and the shore the lowest place of the curve lies elsewhere, but its three heights are told.
      const gone = (y <= 100 ? y : 600 - y) / 100;
      return 40 * (1 - gone) * (1 - 2 * gone) + 4 * 63 * gone * (1 - gone) + 90 * gone * (2 * gone - 1);
    };
    expect(cables).toHaveLength(2 * 60);
    for (const { from, to } of cables) {
      for (const [x, y, up] of [from, to]) {
        expect(Math.abs(x)).toBeCloseTo(12, 9);
        expect(up).toBeCloseTo(curve(y), 6);
      }
    }
  });

  test('ropes hang plumb from the cable down to the deck', () => {
    const ropes = ropesOf(madeOfBridge(levelBridge()).rods);
    expect(ropes.length).toBeGreaterThan(2 * 50);
    for (const rope of ropes) {
      expect(isPlumb(rope)).toBe(true);
      expect(rope.from[2]).toBe(40);
      const y = rope.from[1];
      if (y > 100 && y < 500) expect(rope.to[2]).toBeCloseTo(42 + 48 * ((y - 300) / 200) ** 2, 6);
    }
  });

  test('stays run from a tower to the deck, and the far ones begin higher up', () => {
    const highs = [90, 74, 58] as const;
    const held = [
      { by: 'stays', from: 100, to: 0, highs },
      { by: 'stays', from: 100, to: 300, highs },
    ] as const;
    const stays = ropesOf(madeOfBridge(levelBridge({ held })).rods);
    expect(stays.length).toBeGreaterThan(2 * 20);
    for (const { from, to } of stays) {
      expect(from[2]).toBe(40);
      expect(to[1]).toBeCloseTo(100, 9);
      const share = Math.abs(from[1] - 100) / (from[1] < 100 ? 100 : 200);
      expect(to[2]).toBeCloseTo(58 + 32 * share, 6);
    }
  });

  test('a truss has a bar along its upper edge, and bars lead down from it to the deck', () => {
    const held = [{ by: 'truss', from: 100, to: 500, highs: [90, 50, 90] }] as const;
    const { rods } = madeOfBridge(levelBridge({ held }));
    const upper = rods.filter(({ paint, counts }) => paint === 'frame' && counts >= 1_000);
    expect(upper.reduce((sum, rod) => sum + Math.abs(rod.to[1] - rod.from[1]), 0)).toBeCloseTo(2 * 400, 6);
    const ends = new Set(upper.flatMap(({ from, to }) => [round(from), round(to)]));
    const bars = rods.filter(
      ({ from, to, counts }) => counts < 1_000 && (ends.has(round(from)) || ends.has(round(to))),
    );
    expect(bars.some(isPlumb)).toBe(true);
    expect(bars.some((bar) => !isPlumb(bar) && Math.min(bar.from[2], bar.to[2]) === 40)).toBe(true);
  });

  test('posts stand where nothing else holds the deck, and reach into the ground', () => {
    const isPost = ({ sort, corners }: FaceOfBridge) => {
      const ups = corners.map(([, , up]) => up);
      return sort === 'beam' && Math.min(...ups) === -2 && Math.max(...ups) < 38;
    };
    const places = (own: Partial<StretchOfBridge>) => {
      const { faces } = madeOfBridge(levelBridge({ stood: [], ...own }));
      return new Set(faces.filter(isPost).map(({ corners }) => Math.round((corners[0] as Corner)[1] / 25)));
    };
    expect(places({ held: [] }).size).toBe(24);
    const held = [{ by: 'cables', from: 100, to: 500, highs: [90, 42, 90] }] as const;
    const left = places({ held });
    expect(left.size).toBeGreaterThan(6);
    for (const place of left) expect(place * 25 <= 101 || place * 25 >= 499).toBe(true);
  });
});

describe('two stretches of one bridge', () => {
  const bent = levelBridge({
    corners: levelBridge().corners.map(({ at: [, y], ...rest }, which) => ({
      ...rest,
      at: [0.02 * which * which, y],
      up: 40 + Math.sin(which / 3),
    })),
  });

  test('together have what the whole has: its cables, its ropes, its posts and its deck', () => {
    for (const whole of [
      levelBridge(),
      levelBridge({ held: [] }),
      bent,
      { ...bent, held: [], towers: 'gates' as const },
    ]) {
      const all = madeOfBridge(whole);
      for (const cut of [2, 7, 13]) {
        const parts = inTwo(whole, cut).map(madeOfBridge);
        const rods = parts.flatMap((part) => part.rods);
        const sum = (some: readonly Rod[]) => some.reduce((most, rod) => most + long(rod), 0);
        // A cable, a rail or a lane may be cut where the stretches meet. A rope hangs at one place, and is there once.
        expect(sum(rods)).toBeCloseTo(sum(all.rods), 1);
        const ropes = (some: readonly Rod[]) =>
          ropesOf(some)
            .map(({ from }) => round(from))
            .sort();
        expect(ropes(rods)).toEqual(ropes(all.rods));
        const faces = (sort: FaceOfBridge['sort'], some: readonly FaceOfBridge[]) => {
          return some
            .filter((face) => face.sort === sort)
            .map(({ corners }) => corners.map(round).join(', '))
            .sort();
        };
        for (const sort of ['deck', 'rim', 'bare wall', 'beam'] as const) {
          expect(
            faces(
              sort,
              parts.flatMap((part) => part.faces),
            ),
          ).toEqual(faces(sort, all.faces));
        }
      }
    }
  });
});

describe('a bridge as somebody sees it', () => {
  const minus = (a: Corner, b: Corner): Corner => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: Corner, b: Corner): Corner => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: Corner, b: Corner) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  /** How far along a ray a face is met, and whether it looks toward where the ray comes from. */
  function metBy([begins, way]: readonly [Corner, Corner], { corners }: FaceOfBridge) {
    const [a, b, c, d] = corners as readonly [Corner, Corner, Corner, Corner];
    const looks = cross(minus(c, a), minus(d, b));
    const against = dot(looks, way);
    if (Math.abs(against) < 1e-9) return undefined;
    const far = dot(looks, minus(a, begins)) / against;
    const at: Corner = [begins[0] + far * way[0], begins[1] + far * way[1], begins[2] + far * way[2]];
    const isInside = corners.every((corner, which) => {
      const next = corners[(which + 1) % corners.length] as Corner;
      return dot(cross(minus(next, corner), minus(at, corner)), looks) >= -1e-6;
    });
    return isInside ? { far, at, isToward: against < 0 } : undefined;
  }

  test('every face that is met first looks toward the eye, wherever it looks from', () => {
    const random = randomWholes(77n);
    const flat = levelBridge();
    for (const own of [
      {},
      { towers: 'gates' },
      { held: [], stood: [] },
      { standsOn: 'walls', held: [] },
    ] as const) {
      const { faces } = madeOfBridge({ ...flat, ...own });
      let met = 0;
      for (let ray = 0; ray < 4_000; ray += 1) {
        const [turn, tilt] = [(random(0, 3_600) * Math.PI) / 1_800, (random(200, 890) * Math.PI) / 1_800];
        const way: Corner = [
          Math.cos(tilt) * Math.cos(turn),
          Math.cos(tilt) * Math.sin(turn),
          0 - Math.sin(tilt),
        ];
        const aim: Corner = [random(-200, 200) / 10, random(-50, 6_050) / 10, random(0, 900) / 10];
        const begins: Corner = [aim[0] - 900 * way[0], aim[1] - 900 * way[1], aim[2] - 900 * way[2]];
        const all = faces.flatMap((face) => metBy([begins, way], face) ?? []);
        const first = all.sort((one, other) => one.far - other.far)[0];
        if (!first) continue;
        // The edge of a deck stands up by a hand's breadth. It is thin, and has no back.
        if (first.at[2] > 40 && first.at[2] <= 40.3 + 1e-6 && Math.abs(first.at[0]) > 11.99) continue;
        met += 1;
        const isToward = all.some(({ far, isToward }) => isToward && far - first.far < 0.02);
        expect(isToward, `${JSON.stringify(own)}: from ${round(way)}, at ${round(first.at)}`).toBe(true);
      }
      expect(met).toBeGreaterThan(1_500);
    }
  });

  test('the way through a tower of stone is free', () => {
    const { faces } = madeOfBridge(levelBridge({ towers: 'gates' }));
    const north: Corner = [0, 1, 0];
    // Cars go to the left and to the right of the shaft in the middle.
    for (const x of [-9, -7, -5, 5, 7, 9]) {
      for (const up of [40.5, 42, 45]) {
        const inTheWay = faces.flatMap((face) => metBy([[x, -10, up], north], face) ?? []);
        expect(inTheWay.filter(({ at }) => at[1] > 50 && at[1] < 550)).toEqual([]);
      }
    }
    // And over the arches the tower is closed.
    expect(faces.some((face) => metBy([[6, -10, 88], north], face))).toBe(true);
  });
});
