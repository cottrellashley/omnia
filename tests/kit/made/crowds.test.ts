import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import type { Tile } from '../../../contract/tiles.ts';
import { numberOfCrowd } from '../../../kit/looks/crowds.ts';
import { someOfCrowdAt, type TreeStood } from '../../../kit/templates/crowd/packed.ts';
import { patchAt } from '../../../kit/templates/typical/covers.ts';
import { staysMade } from '../../../kit/templates/typical/page.ts';
import { placedIn } from '../../../kit/templates/typical/placed.ts';
import { crowdsOn, widthOf } from '../../../kit/templates/typical/sets.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import { groundThere } from '../../../kit/templates/typical/there.ts';
import { evenly, ground, LAND, PLATE, RADIUS, RULES } from './rules.ts';
import { toldBy } from './told.ts';

/* What stands on made ground by the many: that each stands where its kind says, and that nobody stands twice. */

const FROM = { day: -4e9, nanoseconds: 0 };
const [set] = crowdsOn(RULES, RADIUS);
const LEVEL = set?.level ?? 0;
const PARK = RULES.kinds.findIndex(({ name }) => name === 'park');
const ALL_PARK = { ...LAND, kinds: evenly({ [PARK]: 255 }) };

/** Everyone who stands in a tile: where, by the shares of the tile, and what. */
function membersOf(on: typeof LAND, tile: Tile) {
  const made = ground({ surfaces: [on] });
  const page = staysMade(made, { holds: 'crowds', of: RULES.of, plate: PLATE, tile, from: FROM });
  const wide = widthOf(RADIUS, tile.level);
  const members = toldBy(page).flatMap(({ place, height, own, shape }) => {
    const { sheet } = placedIn(tile, place, RADIUS);
    const trees = someOfCrowdAt(page.stays.shapes, shape) as readonly TreeStood[];
    return trees.map((tree) => ({
      ...tree,
      look: own[0] as number,
      height: height + tree.up,
      on: onTile(tree.at),
    }));

    /** Where on the tile somebody stands who stands so far from the middle of the grove. */
    function onTile([x, y]: Offset): Offset {
      let [across, up] = place;
      // A sheet and a tile are turned a little against each other, so the way there is found step by step.
      for (let again = 0; again < 12; again += 1) {
        const [atX, atY] = sheet.offsetOf(placeIn(tile, across, up).way);
        const [aX, aY] = sheet.offsetOf(placeIn(tile, across + 1e-4, up).way);
        const [bX, bY] = sheet.offsetOf(placeIn(tile, across, up + 1e-4).way);
        const [rightX, rightY, upX, upY] = [aX - atX, aY - atY, bX - atX, bY - atY].map(
          (one) => one / 1e-4,
        ) as [number, number, number, number];
        const whole = rightX * upY - rightY * upX;
        across += ((x - atX) * upY - (y - atY) * upX) / whole;
        up += (rightX * (y - atY) - rightY * (x - atX)) / whole;
      }
      return [across, up];
    }
  });
  return { made, members, wide };
}

const TILE: Tile = { face: 0, level: LEVEL, x: 2 ** (LEVEL - 1) + 77, y: 2 ** (LEVEL - 1) - 30 };

describe('trees that stand 14 m apart in a park', () => {
  const { made, members, wide } = membersOf(ALL_PARK, TILE);

  test('there are as many as the rules ask for, on the grass that is there', () => {
    const { apart = 1 } = RULES.kinds[PARK]?.stands[0] ?? {};
    const there = groundThere(made, 0);
    let [grass, asked] = [0, 0];
    for (let x = 0.5 / 80; x < 1; x += 1 / 80) {
      for (let y = 0.5 / 80; y < 1; y += 1 / 80) {
        const place = placeIn(TILE, x, y);
        there.goTo(place);
        const kind = there.kinds[there.kind()];
        const [toX, toY, toZ] = place.way.map((along) => RADIUS * along) as [number, number, number];
        const isHidden = [1, 2].some(
          (nth) => kind && (patchAt(RULES, RADIUS, kind, nth, 0)?.(toX, toY, toZ) ?? -1) > 0,
        );
        asked += 1;
        grass += isHidden ? 0 : 1;
      }
    }
    const wanted = (grass / asked) * (wide / apart) ** 2;
    // A row of a tile has a whole number of groves, so they stand a little closer together than asked, or further apart.
    expect(members.length / wanted).toBeGreaterThan(0.8);
    expect(members.length / wanted).toBeLessThan(1.25);
  });

  test('each stands in this tile, on its kind and on a cover that it may stand on', () => {
    const there = groundThere(made, 0);
    for (const { on, height } of members) {
      expect(Math.min(...on)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...on)).toBeLessThanOrEqual(1);
      const place = placeIn(TILE, ...on);
      there.goTo(place);
      const kind = there.kinds[there.kind()];
      expect(kind?.which).toBe(PARK);
      expect(Math.abs(there.height() - height)).toBeLessThan(0.15);
      const [x, y, z] = place.way.map((along) => RADIUS * along) as [number, number, number];
      const others = [1, 2].map((nth) => kind && patchAt(RULES, RADIUS, kind, nth, 0)?.(x, y, z));
      // Where one stands is kept to some centimetres, and so is how near it stands to a patch.
      for (const far of others) expect(far).toBeLessThan(0.2);
    }
  });

  test('no two stand in one another', () => {
    const inOrder = members.map(({ on }) => on).sort(([one], [other]) => one - other);
    for (const [at, [x, y]] of inOrder.entries()) {
      for (let next = at + 1; next < inOrder.length; next += 1) {
        const [otherX, otherY] = inOrder[next] as Offset;
        if ((otherX - x) * wide > 1.5) break;
        expect(Math.hypot(otherX - x, otherY - y) * wide).toBeGreaterThan(1.5);
      }
    }
  });

  test('both sorts of tree are there, by the shares that the climate gives them', () => {
    const [oak, fir] = ['broadleaf', 'conifer'].map((look) => {
      return members.filter((one) => one.look === numberOfCrowd(look)).length / members.length;
    }) as [number, number];
    expect(oak + fir).toBeCloseTo(1, 9);
    expect(oak).toBeCloseTo(200 / 255, 1);
  });

  test('nobody is higher or wider than the rules let them be', () => {
    for (const { high, wide } of members) {
      expect(high).toBeGreaterThan(5.8);
      expect(high).toBeLessThan(20.2);
      expect(wide).toBeGreaterThan(2.8);
      expect(wide).toBeLessThan(8.2);
    }
  });
});

test('where a park goes over into a desert, trees stand on the park alone', () => {
  const across = 2 ** (LEVEL - 8);
  const tile = { ...TILE, x: Math.floor(TILE.x / across) * across + Math.floor(across / 2) };
  const { made, members } = membersOf(LAND, tile);
  const there = groundThere(made, 0);
  expect(members.length).toBeGreaterThan(50);
  for (const { on, wide } of members) {
    there.goTo(placeIn(tile, ...on));
    expect(there.kinds[there.kind()]?.which).toBe(PARK);
    // Its crown does not hang over the sand of the desert.
    expect(there.inside[there.kind()]).toBeGreaterThan(wide / 3 - 0.2);
  }
});

test('what is made again is the same to the byte', () => {
  const made = ground({ surfaces: [LAND] });
  for (const holds of ['covers', 'crowds'] as const) {
    const make = () => staysMade(made, { holds, of: RULES.of, plate: PLATE, tile: TILE, from: FROM });
    const [one, other] = [make(), make()];
    expect(one.header).toEqual(other.header);
    expect(Buffer.compare(one.stays.table, other.stays.table)).toBe(0);
    expect(Buffer.compare(one.stays.shapes, other.stays.shapes)).toBe(0);
  }
});

test('overlapping crowns share the growth of a stand without moving a single planting site', () => {
  const made = ground({ surfaces: [ALL_PARK] });
  const page = { holds: 'crowds', of: RULES.of, plate: PLATE, tile: TILE, from: FROM } as const;
  const groves = (wide: { least: number; most: number }) => {
    const rules = { ...RULES, things: RULES.things.map((tree) => ({ ...tree, wide })) };
    const all = staysMade({ ...made, rules }, page);
    return toldBy(all).map(({ own, shape, place }) => {
      const trees = someOfCrowdAt(all.stays.shapes, shape) as readonly TreeStood[];
      // The file mask in the second byte is untouched, as are the last two.
      expect([own[1], own[3], own[4]]).toEqual([0, 0, 0]);
      return { place, look: own[0], growth: own[2] as number, trees };
    });
  };
  const sparse = groves({ least: 3, most: 8 });
  const dense = groves({ least: 15, most: 30 });
  expect(sparse.every((g) => g.growth === 0)).toBe(true);
  expect(dense.every((g) => g.growth > 0)).toBe(true);
  const sites = (grove: typeof dense) =>
    grove.map(({ place, look, trees }) => ({ place, look, roots: trees.map((t) => t.at) }));
  expect(sites(dense)).toEqual(sites(sparse));
  const mean = (above: boolean) => {
    const trees = dense.filter((g) => (above ? g.growth > 160 : g.growth < 96)).flatMap((g) => g.trees);
    expect(trees.length).toBeGreaterThan(20);
    return trees.reduce((sum, t) => sum + t.high, 0) / trees.length;
  };
  expect(mean(true) - mean(false)).toBeGreaterThan(3);
});
