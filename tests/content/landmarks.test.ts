import { resolve } from 'node:path';
import { beforeAll, expect, test } from 'vitest';
import type { Building } from '../../contract/buildings.ts';
import { type Corners, isInside, middleOfArea } from '../../contract/footprints.ts';
import type { Ground } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { readWorld } from '../../contract/world.ts';
import { recipesIn, recipesSharedBy } from '../../cook/command/recipes.ts';

/*
 * The Statue of Liberty and the landmarks of New York are built by hand, out of solids that stand on each other. A slip in one
 * number would leave a piece in the air, or give a tower a height that it has not. So each is held against what is known of it.
 */

const COSMOS = resolve(import.meta.dirname, '../../content/cosmos');
/** The two recipes that build by hand. */
const BY_HAND = /^content\/new-york\/(landmarks|statue)\.yaml$/;

let solids: readonly Building[] = [];

beforeAll(() => {
  const own = recipesIn(COSMOS);
  const files = [...own, ...recipesSharedBy(own).files].map(({ path, text }) => {
    return { path, text: path === 'content/new-york/ground.json' ? withoutBuildings(text) : text };
  });
  expect(files.filter(({ path }) => BY_HAND.test(path))).toHaveLength(2);
  const { world, faults } = readWorld(files);
  expect(faults).toBeUndefined();
  const grounds = world?.parts.filter((part): part is Ground => part.kind === 'ground') ?? [];
  solids = grounds.find(({ of }) => of === 'block:new-york/town')?.buildings ?? [];
}, 60_000);

/** The ground of the city with no building on it, so that only what is built by hand is there. */
function withoutBuildings(text: string): string {
  const [{ layers, crowds, ...ground }] = JSON.parse(text) as [Layered];
  const bare = layers.map((layer) => ({ ...layer, shapes: layer.shapes.slice(0, 1) }));
  return JSON.stringify([{ ...ground, layers: bare, buildings: [] }]);
}

interface Layered {
  readonly layers: readonly { readonly shapes: readonly unknown[] }[];
  readonly crowds: unknown;
}

/** Where each of them ends, in metres over its ground, and a place inside its foot, in metres from the middle of the map. */
test.for([
  ['the torch of the Statue of Liberty', [-3090.9, -3334], 92.99],
  ['the aerial of the Empire State Building', [1886, 3238.9], 443.2],
  ['the needle of the Chrysler Building', [2758.8, 3592.5], 318.9],
  ['the mast of One World Trade Center', [-438.2, -694.5], 541.3],
  ['the Woolworth Building', [-16, -763], 241.4],
  ['the Flatiron Building', [1550, 2419], 93.6],
  ['432 Park Avenue', [3053, 4705], 425.5],
  ['the spire of Trinity Church', [-330.8, -1261.1], 85.6],
  ['Washington Square Arch', [918.2, 1331.9], 23.5],
  ['the marble walls of the United Nations', [3348.4, 3256.8], 157.3],
] as const)('%s ends where it is known to', ([, place, known]) => {
  const there = solids.filter(({ outline }) => isInside(outline, place));
  expect(Math.abs(Math.max(...there.map(topOf)) - known)).toBeLessThan(0.7);
});

test('no piece of a landmark hangs in the air', () => {
  const hanging = solids.filter((solid) => {
    const { from = 0 } = solid;
    if (from === 0) return false;
    return !solids.some((other) => {
      return other !== solid && (other.from ?? 0) < from && topOf(other) >= from - 0.11 && meet(solid, other);
    });
  });
  expect(hanging.map(({ style, from, height, outline }) => [style, from, height, outline[0]])).toEqual([]);
});

test('the feet of the Statue of Liberty stand on her pedestal', () => {
  const [below, above] = [46.95, 47.05].map((height) => {
    return solids.filter((solid) => isInside(solid.outline, [-3088, -3331.17]) && reaches(solid, height));
  }) as [Building[], Building[]];
  expect(below.map(({ style }) => style)).toContain('granite block');
  expect(above.map(({ style }) => style)).toEqual(['copper']);
});

/** How high a solid reaches, with its roof. */
function topOf({ height, roofHeight = 0 }: Building): number {
  return height + roofHeight;
}

function reaches(solid: Building, height: number): boolean {
  return (solid.from ?? 0) <= height && height < topOf(solid) + 0.02;
}

/** Whether the feet of two solids share some ground. */
function meet(one: Building, other: Building): boolean {
  return lieIn(one.outline, other.outline) || lieIn(other.outline, one.outline);
}

/** Whether a corner of a line, the middle of one of its sides or the middle of it all lies inside another line. */
function lieIn(line: Corners, other: Corners): boolean {
  const sides = line.map(([east, north], at): Offset => {
    const [toEast, toNorth] = line[(at + 1) % line.length] as Offset;
    return [(east + toEast) / 2, (north + toNorth) / 2];
  });
  return [...line, ...sides, middleOfArea(line)].some((place) => isInside(other, place));
}
