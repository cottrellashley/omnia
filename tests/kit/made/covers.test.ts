import { describe, expect, test } from 'vitest';
import type { Offset } from '../../../contract/plane.ts';
import type { Tile } from '../../../contract/tiles.ts';
import { placeIn as sharesOf } from '../../../engine/brain/tiles.ts';
import { patchAt } from '../../../kit/templates/typical/covers.ts';
import { SQUARES_OF_NET, widthOf } from '../../../kit/templates/typical/sets.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import { type GroundToMake, groundThere } from '../../../kit/templates/typical/there.ts';
import { randomWholes } from '../../random.ts';
import { ground, ICE, LAND, RADIUS, RULES, SEA } from './rules.ts';
import { coversOf, shownAt, wayFrom } from './shown.ts';

/*
 * What covers made ground, held against a slow and plain answer: the kind that a place has, and the highest of the covers
 * of that kind that lies there.
 */

const wholes = randomWholes(23n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

/** The kind that a place has by the rules, and the highest of its covers there, as far as a net of this tile can tell. */
function trueAt(made: GroundToMake, tile: Tile, [across, up]: Offset) {
  const square = widthOf(RADIUS, tile.level) / SQUARES_OF_NET;
  const there = groundThere(made, square);
  const place = placeIn(tile, across, up);
  there.goTo(place);
  const kind = there.kinds[there.kind()];
  if (!kind) return undefined;
  const [x, y, z] = place.way.map((along) => RADIUS * along) as [number, number, number];
  const lying = kind.of.covers.filter((_, nth) => {
    return nth === 0 || (patchAt(RULES, RADIUS, kind, nth, square)?.(x, y, z) ?? -1) > 0;
  });
  return { kind: kind.of.name, cover: lying.at(-1)?.cover };
}

const CORNERS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

const LEVELS = [10, 12, 15, 18] as const;
const tileOn = (level: number): Tile => ({
  face: 4,
  level,
  x: 2 ** (level - 1) + 1,
  y: 2 ** (level - 1) + 2,
});

describe.for(LEVELS)('on level %i', (level) => {
  const tile = tileOn(level);
  const page = coversOf(ground({ surfaces: [LAND] }), tile);

  test('every place has a cover, to the edge of the tile and a hair over it', () => {
    const over = 0.005 / SQUARES_OF_NET;
    for (let many = 0; many < 600; many += 1) {
      const place: Offset = [random(-over, 1 + over), random(-over, 1 + over)];
      expect(shownAt(page, tile, place), `at ${place}`).toBeDefined();
    }
  });

  test('where the four corners of a square have the same cover, all of the square has it', () => {
    let asked = 0;
    for (let many = 0; many < 2_500; many += 1) {
      const [column, row] = [wholes(0, SQUARES_OF_NET), wholes(0, SQUARES_OF_NET)];
      const corners = CORNERS.map(([right, up]) => {
        return trueAt(page.made, tile, [(column + right) / SQUARES_OF_NET, (row + up) / SQUARES_OF_NET]);
      });
      const [first] = corners;
      // Two kinds may have one cover, and what lies between them another.
      if (!first || corners.some((other) => other?.kind !== first.kind || other.cover !== first.cover))
        continue;
      asked += 1;
      const place: Offset = [
        (column + random(0.02, 0.98)) / SQUARES_OF_NET,
        (row + random(0.02, 0.98)) / SQUARES_OF_NET,
      ];
      expect(RULES.covers[shownAt(page, tile, place) ?? -1]?.name, `at ${place}`).toBe(first.cover);
    }
    expect(asked).toBeGreaterThan(500);
  });

  test('a side is a cut where it runs along the edge of the tile', () => {
    const [near, short] = [0.02 / SQUARES_OF_NET, 0.2 / SQUARES_OF_NET];
    let along = 0;
    for (const { sheet, line, cuts } of page.pieces) {
      const onTile = line.map((corner) => sharesOf(tile, wayFrom(sheet, corner)) as Offset);
      for (const [at, one] of onTile.entries()) {
        const other = onTile[(at + 1) % onTile.length] as Offset;
        const isAlong = ([0, 1] as const).some((axis) => {
          return [0, 1].some((edge) => [one, other].every((place) => Math.abs(place[axis] - edge) < near));
        });
        const length = Math.hypot(other[0] - one[0], other[1] - one[1]);
        // A line that crosses the edge beside a corner of the net has a short side there that is none along it.
        if (!isAlong || length < short) continue;
        expect(cuts[at], `from ${one} to ${other}`).toBe(true);
        along += length;
      }
    }
    // All of the four edges has something under it.
    expect(along).toBeGreaterThan(3.9);
  });

  test('two tiles side by side have the same cover along the edge between them', () => {
    const right = { ...tile, x: tile.x + 1 };
    const next = coversOf(ground({ surfaces: [LAND] }), right);
    let other = 0;
    for (let many = 0; many < 400; many += 1) {
      const up = random(0, 1);
      if (shownAt(page, tile, [1, up]) !== shownAt(next, right, [0, up])) other += 1;
    }
    // Corners are kept to the nearest step of a page, so a line may stray by one of those.
    expect(other).toBeLessThanOrEqual(4);
  });
});

test('no crack lies between two tiles, however fine they are', () => {
  for (const on of [SEA, LAND]) {
    for (const level of [14, 16, 18, 20]) {
      for (let many = 0; many < 12; many += 1) {
        const tile: Tile = { face: wholes(0, 6), level, x: wholes(0, 2 ** level), y: wholes(0, 2 ** level) };
        const page = coversOf(ground({ surfaces: [on] }), tile);
        for (const edge of [0, 1]) {
          for (const place of [[edge, random(0, 1)] as const, [random(0, 1), edge] as const]) {
            expect(shownAt(page, tile, place), `on level ${level}, at ${place}`).toBeDefined();
          }
        }
      }
    }
  }
});

test('each kind has as much of the ground as its share says, and each of its covers has too', () => {
  const half = { ...LAND, kinds: [[1, 128, 128, 128, 128] as const, [2, 128, 128, 128, 128] as const] };
  const there = groundThere(ground({ surfaces: [half] }), 0);
  const many = 20_000;
  const found = new Map<string, number>();
  for (let one = 0; one < many; one += 1) {
    const tile = { face: wholes(0, 6), level: 8, x: wholes(0, 256), y: wholes(0, 256) };
    const place = placeIn(tile, random(0, 1), random(0, 1));
    there.goTo(place);
    const kind = there.kinds[there.kind()];
    if (!kind) throw new Error('No kind lies there.');
    const [x, y, z] = place.way.map((along) => RADIUS * along) as [number, number, number];
    found.set(kind.of.name, (found.get(kind.of.name) ?? 0) + 1);
    for (const [nth, { cover }] of kind.of.covers.entries()) {
      if (nth === 0 || (patchAt(RULES, RADIUS, kind, nth, 0)?.(x, y, z) ?? -1) <= 0) continue;
      const name = `${cover} of the ${kind.of.name}`;
      found.set(name, (found.get(name) ?? 0) + 1);
    }
  }
  const share = (name: string, of = many) => (found.get(name) ?? 0) / of;
  expect(share('desert')).toBeCloseTo(0.5, 1);
  expect(share('park')).toBeCloseTo(0.5, 1);
  for (const kind of RULES.kinds.slice(1, 3)) {
    for (const { cover, share: wanted } of kind.covers.slice(1)) {
      expect(share(`${cover} of the ${kind.name}`, found.get(kind.name)), cover).toBeCloseTo(wanted, 1);
    }
  }
});

test('ground of one cover alone is a few squares', () => {
  for (const on of [SEA, ICE]) {
    for (const level of LEVELS) {
      const { pieces } = coversOf(ground({ surfaces: [on] }), tileOn(level));
      // A globe falls away, so none of them is wider than 1.5 km.
      expect(pieces.length).toBe(Math.ceil(widthOf(RADIUS, level) / 1_500) ** 2);
      for (const { line } of pieces) expect(line).toHaveLength(4);
    }
  }
});

test('a clearing keeps its place from the first net that can show it down to the sites of trees', () => {
  const made = ground({ surfaces: [LAND] });
  const exact = groundThere(made, 0);
  const plots = exact.kinds.flatMap((kind) =>
    kind.of.covers.slice(1).map(({ across }, i) => ({ kind, across, nth: i + 1 })),
  );
  const tile = tileOn(11);
  for (const level of [10, 11, 12, 13, 14, 15]) {
    const square = widthOf(RADIUS, level) / SQUARES_OF_NET;
    const shown = groundThere(made, square);
    for (const { kind, across, nth } of plots) {
      const patch = patchAt(RULES, RADIUS, kind, nth, square);
      if (square > across) {
        expect(patch).toBeUndefined();
        continue;
      }
      const full = patchAt(RULES, RADIUS, kind, nth, 0);
      if (!full || !patch) throw new Error('The cover fits the net.');
      for (let i = 0; i < 64; i++) {
        const place = placeIn(tile, (i % 8) / 8, Math.floor(i / 8) / 8);
        const [x, y, z] = place.way;
        const at = [RADIUS * x, RADIUS * y, RADIUS * z] as const;
        expect(patch(...at)).toBe(full(...at));
        const height = shown.heightAt(place);
        shown.goTo(place);
        expect(height).toBe(shown.height());
        exact.goTo(place);
        expect(shown.inside).toEqual(exact.inside);
      }
    }
  }
});

test('a surveyed patch owns its own soil, while an open block keeps its vegetation and excludes streets', () => {
  const tile = { face: 0, level: 12, x: 2048, y: 2048 };
  const centre = placeIn(tile, 0.5, 0.5);
  const raw = ground({ surfaces: [LAND] });
  const base = {
    ...raw,
    rules: { ...raw.rules, land: { farmed: 'park', grazed: 'desert', villages: [], uses: [] } },
  };
  const reserve = { up: centre.way, halfWidth: 250 };
  const survey = groundThere({ ...base, reserves: [reserve] }, 0);
  const park = groundThere(
    { ...base, reserves: [{ ...reserve, strip: { right: [0, 1, 0], halfLength: 600 } }] },
    0,
  );
  survey.goTo(centre);
  park.goTo(centre);
  expect(park.kind()).toBeGreaterThanOrEqual(0);
  expect(survey.kind()).toBe(-1);
  for (const field of [park, survey]) {
    expect(field.isToUse(0)).toBe(false);
    field.goTo(placeIn(tile, 0.61, 0.5));
    expect(field.isToUse(0)).toBe(true);
    expect(field.isToUse(50)).toBe(false);
    field.goTo(placeIn(tile, 0.8, 0.5));
    expect(field.kind()).toBeGreaterThanOrEqual(0);
    expect(field.isToUse(50)).toBe(true);
  }
});
