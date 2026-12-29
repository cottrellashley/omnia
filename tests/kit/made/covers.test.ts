import { describe, expect, test } from 'vitest';
import { coverOfLayer } from '../../../contract/made.ts';
import type { Offset } from '../../../contract/plane.ts';
import type { Direction, Tile } from '../../../contract/tiles.ts';
import { placeIn as sharesOf } from '../../../engine/brain/tiles.ts';
import { coverAt, layerIn } from '../../../kit/templates/cover/packed.ts';
import { patchAt } from '../../../kit/templates/typical/covers.ts';
import type { SurfaceHere } from '../../../kit/templates/typical/here.ts';
import { staysMade } from '../../../kit/templates/typical/page.ts';
import { placedIn, type Sheet } from '../../../kit/templates/typical/placed.ts';
import { SQUARES_OF_NET, widthOf } from '../../../kit/templates/typical/sets.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import { type GroundToMake, groundThere } from '../../../kit/templates/typical/there.ts';
import { randomWholes } from '../../random.ts';
import { ground, ICE, LAND, PLATE, RADIUS, RULES, SEA } from './rules.ts';
import { toldBy } from './told.ts';

/*
 * What covers made ground, held against a slow and plain answer: the kind that a place has, and the highest of the covers
 * of that kind that lies there.
 */

const wholes = randomWholes(23n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

const FROM = { day: -4e9, nanoseconds: 0 };

/** The covers of a tile, as whoever draws the page reads them, each with its line in metres round a place of its own. */
function coversOf(on: readonly SurfaceHere[], tile: Tile) {
  const made = ground({ surfaces: on });
  const page = staysMade(made, { holds: 'covers', of: RULES.of, plate: PLATE, tile, from: FROM });
  const pieces = toldBy(page).map(({ place, own, shape }) => {
    const { line, cuts = [] } = coverAt(page.stays.shapes, shape);
    return { sheet: placedIn(tile, place, RADIUS).sheet, line, cuts, layer: layerIn(own) };
  });
  return { made, pieces };
}

/** The way from the middle of the globe to a place on a sheet that touches it. */
function wayFrom({ way, offsetOf }: Sheet, [right, ahead]: Offset): Direction {
  const [x, y] = [right / RADIUS, ahead / RADIUS];
  const out = Math.sqrt(1 - x * x - y * y);
  const along = (axis: Direction, own: number) => {
    const [ofRight, ofAhead] = offsetOf(axis);
    return (x * ofRight + y * ofAhead) / RADIUS + out * own;
  };
  return [along([1, 0, 0], way[0]), along([0, 1, 0], way[1]), along([0, 0, 1], way[2])];
}

/** Which cover lies highest at a place of the tile, as the page has it. */
function shownAt(
  { pieces }: ReturnType<typeof coversOf>,
  tile: Tile,
  [across, up]: Offset,
): number | undefined {
  const { way } = placeIn(tile, across, up);
  let highest = -1;
  for (const { sheet, line, layer } of pieces) {
    if (layer > highest && goesRound(line, sheet.offsetOf(way))) highest = layer;
  }
  return highest < 0 ? undefined : coverOfLayer(highest);
}

function goesRound(line: readonly Offset[], [x, y]: Offset): boolean {
  let times = 0;
  let [fromX, fromY] = line.at(-1) as Offset;
  for (const [toX, toY] of line) {
    const side = (toX - fromX) * (y - fromY) - (x - fromX) * (toY - fromY);
    if (fromY <= y && toY > y && side > 0) times += 1;
    if (fromY > y && toY <= y && side < 0) times -= 1;
    [fromX, fromY] = [toX, toY];
  }
  return times !== 0;
}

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
  const page = coversOf([LAND], tile);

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
    const next = coversOf([LAND], right);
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
        const page = coversOf([on], tile);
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
      const { pieces } = coversOf([on], tileOn(level));
      // A globe falls away, so none of them is wider than 1.5 km.
      expect(pieces.length).toBe(Math.ceil(widthOf(RADIUS, level) / 1_500) ** 2);
      for (const { line } of pieces) expect(line).toHaveLength(4);
    }
  }
});
