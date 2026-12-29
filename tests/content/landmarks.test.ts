import { resolve } from 'node:path';
import { beforeAll, expect, test } from 'vitest';
import type { Building, Style } from '../../contract/buildings.ts';
import { type Corners, isInside, middleOfArea } from '../../contract/footprints.ts';
import type { Ground } from '../../contract/ground.ts';
import type { BuiltOutside } from '../../contract/outside.ts';
import type { Offset } from '../../contract/plane.ts';
import { gregorian } from '../../contract/time/gregorian.ts';
import { isThere } from '../../contract/time/life.ts';
import { readWorld } from '../../contract/world.ts';
import { withChronologies } from '../../cook/command/chronology.ts';
import { recipesIn, recipesSharedBy, TOP } from '../../cook/command/recipes.ts';
import { builtOn } from '../../cook/outside/outside.ts';
import { ROOFINGS } from '../../kit/looks/roofs.ts';
import { WALLS } from '../../kit/looks/walls.ts';
import { dressIn, dressOf } from '../../kit/templates/building/dress.ts';

/*
 * The Statue of Liberty and the landmarks of New York are built by hand, out of solids that stand on each other. A slip in one
 * number would leave a piece in the air, or give a tower a height that it has not. So each is held against what is known of it.
 */

const COSMOS = resolve(import.meta.dirname, '../../content/cosmos');
/** The two recipes that build by hand. */
const BY_HAND = /^content\/new-york\/(landmarks|statue)\.yaml$/;

let town: Ground;
let solids: readonly Building[] = [];

beforeAll(() => {
  const own = recipesIn(COSMOS);
  // Resolve the observation dates against the unabridged survey before removing its buildings.
  const files = withChronologies([...own, ...recipesSharedBy(own).files], TOP).map(({ path, text }) => {
    return { path, text: path === 'content/new-york/ground.json' ? withoutBuildings(text) : text };
  });
  expect(files.filter(({ path }) => BY_HAND.test(path))).toHaveLength(2);
  const { world, faults } = readWorld(files);
  expect(faults).toBeUndefined();
  const grounds = world?.parts.filter((part): part is Ground => part.kind === 'ground') ?? [];
  town = grounds.find(({ of }) => of === 'block:new-york/town') as Ground;
  solids = town.buildings;
}, 60_000);

/**
 * The ground of the city with no building on it, so that only what is built by hand is there. Its styles say how many
 * buildings had them.
 */
function withoutBuildings(text: string): string {
  const [{ layers, crowds, styles, buildings, ...ground }] = JSON.parse(text) as [Told];
  const bare = layers.map((layer) => ({ ...layer, shapes: layer.shapes.slice(0, 1) }));
  const counted = new Map<string, number>();
  for (const { style } of buildings) counted.set(style, (counted.get(style) ?? 0) + 1);
  const many = styles.map((style) => ({ ...style, many: counted.get(style.name) ?? 0 }));
  return JSON.stringify([{ ...ground, layers: bare, styles: many, buildings: [] }]);
}

interface Told {
  readonly layers: readonly { readonly shapes: readonly unknown[] }[];
  readonly crowds: unknown;
  readonly styles: readonly { readonly name: string }[];
  readonly buildings: readonly { readonly style: string }[];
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

test('each original tower keeps its own recorded boundary on direct and reverse visits', () => {
  const clock = gregorian('2000-01-01').value;
  const towers = solids.filter((one) => one.style === 'silver columns');
  const occupied = (time: string) => {
    const at = clock?.read(`2001-09-11 ${time}`).value?.from;
    if (!at) throw new Error('Expected an exact date');
    return towers
      .filter((one) => one.life && isThere(at, one.life))
      .map((one) => one.height)
      .sort();
  };
  expect(occupied('13:58')).toEqual([415, 417]);
  expect(occupied('13:59')).toEqual([417]);
  expect(occupied('14:28')).toEqual([]);
  expect(occupied('14:27')).toEqual([417]);
  expect(occupied('13:58')).toEqual([415, 417]);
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

test('whoever goes on into a landmark comes to what that is really made of', () => {
  const { walls, roofs, byColour = [] } = builtOn(town).built as BuiltOutside;
  const styles = new Map(town.styles.map((style) => [style.name, style]));
  const comes = solids.map((solid) => {
    const style = styles.get(solid.style) as Style;
    // This is all that a page holds of it.
    const dress = dressIn(dressOf(solid, style));
    const [wall, roof] = [WALLS[dress.walls]?.name ?? '', ROOFINGS[dress.roofing]?.name ?? ''];
    const ofWall = byColour.find((one) => 'walls' in one && one.walls === wall && one.dye === dress.wallDye);
    const ofRoof = byColour.find((one) => 'roof' in one && one.roof === roof && one.dye === dress.roofDye);
    return {
      told: [style.name, style.material, style.roof.material],
      found: [style.name, (ofWall ?? walls[wall])?.material, (ofRoof ?? roofs[roof])?.material],
    };
  });
  expect(comes.map(({ found }) => found)).toEqual(comes.map(({ told }) => told));
  expect(comes.map(({ found }) => found)).toContainEqual(['copper', 'copper', 'copper']);
  // Most of the city that looks like them is made of something else.
  expect(walls.plain?.material).toBe('concrete');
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
