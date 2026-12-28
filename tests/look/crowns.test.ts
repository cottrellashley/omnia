import { describe, expect, test } from 'vitest';
import { Faces } from '../../apps/look/draw/faces.ts';
import { add, type Curve, long, minus, type Place, partOf } from '../../apps/look/draw/places.ts';
import { type Stroke, Strokes } from '../../apps/look/draw/strokes.ts';
import { LEAVES, plant, type Tree } from '../../apps/look/town/trees.ts';

/*
 * The outline of a crown is drawn by few strokes from afar and by many close by. A stroke gives its place to finer ones,
 * which begin exactly where it lies. So the outline never has a hole, however wide the picture is.
 */

const OAK: Tree = {
  ...{ foot: [0, 0, 0], round: 5, tall: 5.4, high: 6 },
  ...{ leaves: LEAVES.sage, life: [1600, 1e6], thing: 7, depth: 3 },
};
const TREES: readonly (readonly [string, Tree])[] = [
  ['a tree that stands alone', OAK],
  ['a tall and narrow one', { ...OAK, round: 1.7, tall: 8, high: 8.6, thing: 20002, depth: 2 }],
  ['a bush', { ...OAK, round: 1.2, tall: 1.2, high: 1.1, thing: 31, depth: 1 }],
  ['one in the middle of a wood', { ...OAK, thing: 412, depth: 2, isInWood: true }],
];

const STILL: Place = [0, 0, 0];

/** The strokes of the outline alone. No other stroke of a tree is joined or comes out of a coarser one. */
function outlineOf(tree: Tree): readonly Stroke[] {
  const scene = { faces: new Faces(), strokes: new Strokes() };
  plant(scene, tree);
  return scene.strokes.all.filter(({ joined, out }) => joined || out);
}

/** The level at which a stroke goes. The chip is told it in sixteenths. */
function goesAt({ retires = 15 }: Stroke): number {
  return Math.round(16 * retires) / 16;
}

/** Where a stroke lies once it is whole, and where it lay as it began. */
function lies({ from, bend = from, to }: Stroke): Curve {
  return [from, bend, to];
}
function began(stroke: Stroke): Curve {
  const [from, bend, to] = lies(stroke);
  const [a, b, c] = stroke.out ?? [STILL, STILL, STILL];
  return [add(from, a), add(bend, b), add(to, c)];
}

/** How far round the middle of the crown a stroke runs, as the eye sees it, in turns. */
function turnsOf({ from, to }: Stroke, { foot, high }: Tree): number {
  const angle = (place: Place) => {
    const [x, y, z] = minus(place, add(foot, [0, 0, high]));
    return Math.atan2(y + z, x * Math.SQRT2) / (2 * Math.PI);
  };
  const turned = angle(to) - angle(from);
  return turned - Math.round(turned);
}

describe.for(TREES)('the outline of %s', ([, tree]) => {
  const outline = outlineOf(tree);
  const first = Math.min(...outline.map(({ level }) => level));

  test('goes once round it at every width, from the first stroke on', () => {
    for (let level = first + 0.003; level < 12; level += 0.01) {
      const there = outline.filter((stroke) => stroke.level < level && level <= goesAt(stroke));
      const turns = there.reduce((sum, stroke) => sum + turnsOf(stroke, tree), 0);
      expect(turns, `at level ${level.toFixed(2)}`).toBeCloseTo(1, 6);
    }
  });

  test('gets each finer stroke out of a coarser one that goes at that moment', () => {
    const finer = outline.filter(({ out }) => out);
    expect(finer.length).toBeGreaterThan(4);
    for (const stroke of finer) {
      const middle = partOf(began(stroke), 0.5, 0.5)[0];
      const away = outline
        .filter((other) => goesAt(other) === stroke.level)
        .map((other) => distanceTo(lies(other), middle));
      expect(Math.min(...away)).toBeLessThan(0.001);
    }
  });
});

/**
 * How far a place lies from a curve, in metres. It looks along the whole of it first, and then closer where it was
 * near.
 */
function distanceTo(curve: Curve, place: Place): number {
  const away = (share: number) => long(minus(partOf(curve, share, share)[0], place));
  const nearest = (middle: number, reach: number) => {
    const shares = Array.from({ length: 101 }, (_, nth) => middle + reach * (nth / 50 - 1));
    return shares.reduce((best, share) => (away(share) < away(best) ? share : best));
  };
  return away(nearest(nearest(nearest(0.5, 0.5), 0.02), 0.001));
}
