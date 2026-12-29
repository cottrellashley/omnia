import { beforeAll, describe, expect, test } from 'vitest';
import type { GroundShape } from '../../contract/ground.ts';
import { stepOfSize } from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Offset } from '../../contract/plane.ts';
import { compareDates } from '../../contract/time/dates.ts';
import { deckOver } from '../../cook/ground/decks.ts';
import { cornersOf } from '../../cook/ground/lines.ts';
import { lineRound, mayStray, stretchesOf } from '../../cook/ground/patches.ts';
import { standsOn } from '../../cook/lives/stands.ts';
import { firstTiles, livesPagesOf } from '../../cook/lives/walk.ts';
import { numberOfGround } from '../../kit/looks/grounds.ts';
import { coverAt, type PieceOfCover } from '../../kit/templates/cover/packed.ts';
import { isDuring } from '../oracles/exists.ts';
import { coveringOf } from '../oracles/sheet.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, noMemory } from './cooked.ts';
import { decksOf, type Laid, laidIn, randomOffset } from './laid.ts';
import { type RowOnPage, rowsOnPages } from './on-pages.ts';

/*
 * What covers a ground close by, from the recipe onto the pages. It is read back as the engine will read it, and held
 * against an oracle that walks along the lines of the recipe and knows of no page.
 */

interface OnPage extends RowOnPage {
  readonly piece: PieceOfCover;
}

/** Where a place lies as a piece tells its corners: so far to its right, and so far ahead. */
function seenFrom({ at, ahead }: RowOnPage, place: Offset): Offset {
  const [east, north] = [place[0] - at[0], place[1] - at[1]];
  return [east * ahead[1] - north * ahead[0], east * ahead[0] + north * ahead[1]];
}

function isUnder(one: OnPage, place: Offset): boolean {
  const { line, width } = one.piece;
  const [x, y] = seenFrom(one, place);
  if (width !== undefined) {
    return line.slice(1).some((to, at) => {
      const from = line[at] as Offset;
      const [right, ahead] = [to[0] - from[0], to[1] - from[1]];
      const along = ((x - from[0]) * right + (y - from[1]) * ahead) / (right * right + ahead * ahead);
      const share = Math.min(1, Math.max(0, along));
      return Math.hypot(x - from[0] - share * right, y - from[1] - share * ahead) < width / 2;
    });
  }
  // A line that goes out to one side from a place inside crosses the edge an odd number of times.
  let crossings = 0;
  for (const [at, [toX, toY]] of line.entries()) {
    const [fromX, fromY] = line.at(at - 1) as Offset;
    if (fromY > y === toY > y) continue;
    if (fromX + ((y - fromY) / (toY - fromY)) * (toX - fromX) > x) crossings += 1;
  }
  return crossings % 2 === 1;
}

/** A place no further than 12 metres from the line of one of some shapes. */
function nearAnEdge(random: ReturnType<typeof randomWholes>, shapes: readonly GroundShape[]): Offset {
  const shape = shapes[random(0, shapes.length)] as GroundShape;
  const line = 'along' in shape ? shape.along : shape.outline;
  const at = random(1, line.length);
  const [from, to] = [line[at - 1], line[at]] as [Offset, Offset];
  const share = random(0, 101) / 100;
  const aside = () => random(-1200, 1201) / 100;
  return [from[0] + share * (to[0] - from[0]) + aside(), from[1] + share * (to[1] - from[1]) + aside()];
}

describe.each(WORLDS)('what covers the ground of the town in world %s', { timeout: 120_000 }, (name) => {
  const world = coarser(tinyWorld(name), 16);
  let whole: Cooked;
  let laid: Laid;
  let pieces: OnPage[];

  beforeAll(async () => {
    whole = await cooked(world);
    laid = laidIn(whole.block)[0] as Laid;
    const rows = await rowsOnPages(whole, [...laid.middle], laid.radius);
    pieces = rows
      .filter(({ isCover }) => isCover)
      .map((row) => ({ ...row, piece: coverAt(row.shape.bytes, row.shape.begins) }));
  }, 120_000);

  test('at any place and date every layer lies there or not, just as the recipe says', () => {
    const { ground } = laid;
    const random = randomWholes(200n);
    const { life: town = whole.block.thing(ground.of).life } = ground;
    // Every date at which something comes or goes, because it is hardest to be right there.
    const lives = [town, ...ground.layers.flatMap(({ shapes }) => shapes.flatMap(({ life }) => life ?? []))];
    const dates = [
      world.release.present,
      ...lives.flatMap(({ start, end }) => [start.date, ...(end ? [end.date] : [])]),
    ].filter((date) => compareDates(date, world.release.present) <= 0);
    let [inside, outside] = [0, 0];
    for (let round = 0; round < 24; round += 1) {
      const date =
        round === 0 ? world.release.present : (dates[random(0, dates.length)] as (typeof dates)[0]);
      const there = pieces.filter(({ from, to }) => {
        return compareDates(from, date) <= 0 && (!to || compareDates(date, to) < 0);
      });
      const isThere = isDuring(town, date);
      const bridges = decksOf(laid).filter(({ life }) => isDuring(life, date));
      for (const [order, layer] of ground.layers.entries()) {
        if (layer.shown !== 'always') continue;
        const covering = coveringOf(ground, layer.name, date);
        const own = there.filter(({ own }) => own[1] === order);
        for (const { own: bytes } of own) expect(bytes[0]).toBe(numberOfGround(layer.look));
        for (let place = 0; place < 40; place += 1) {
          const at = random(0, 3) === 0 ? randomOffset(random, laid) : nearAnEdge(random, layer.shapes);
          const depth = covering.depth(at);
          // A line on a page may stray from that of the recipe by a part of the finest detail that the recipe asks for.
          if (Math.abs(depth) < ground.detail / 2) continue;
          // A bridge carries whatever goes along it. What is left under it is asked of the decks themselves.
          if (bridges.some((deck) => deckOver(deck, at, 12))) continue;
          const isCovered = own.some((one) => isUnder(one, at));
          expect(isCovered, `${layer.name} at ${at.join(' ')}`).toBe(isThere && depth > 0);
          if (depth > 0) inside += 1;
          else outside += 1;
        }
      }
    }
    expect(inside).toBeGreaterThan(100);
    expect(outside).toBeGreaterThan(100);
  });

  test('no part of a piece lies further from its place than the directory says of its page', async () => {
    const { of } = laid.ground;
    const [entry] = await entriesAt(whole.directory, { holds: 'thing', of });
    const reaches = new Map<PageName, number>();
    for (const { id, lives = [] } of entry?.way ?? []) {
      for (const on of lives) {
        const first = await firstTiles(whole.block, standsOn, noMemory(), id, on);
        for (const { entry } of await livesPagesOf(whole.directory, id, on, first)) {
          for (const { page, reach } of entry?.pages ?? []) reaches.set(page, reach);
        }
      }
    }
    for (const { piece, page } of pieces) {
      const far = Math.max(...piece.line.map((corner) => Math.hypot(...corner))) + (piece.width ?? 0) / 2;
      expect(far).toBeLessThanOrEqual(reaches.get(page) as number);
    }
  });

  test('a street counts as large as 3.6 times its width, and a stretch of it is no longer than 400 metres', () => {
    const ways = pieces.filter(({ piece }) => piece.width !== undefined);
    expect(ways.length).toBeGreaterThan(0);
    for (const { piece, size } of ways) {
      const { line, width = 0 } = piece;
      // The width is rounded to 1/32 of a metre, and may lie on the other side of a step.
      expect(Math.abs(size - stepOfSize(3.6 * width))).toBeLessThanOrEqual(1);
      const long = line
        .slice(1)
        .reduce(
          (sum, to, at) => sum + Math.hypot(to[0] - (line[at] as Offset)[0], to[1] - (line[at] as Offset)[1]),
          0,
        );
      expect(long).toBeLessThan(402);
    }
  });
});

test('a way is cut into stretches of one length that follow one another without a gap', () => {
  const random = randomWholes(201n);
  for (let round = 0; round < 200; round += 1) {
    const line = Array.from({ length: random(2, 12) }, (): Offset => [random(0, 2000), random(0, 2000)]);
    const lengths = (some: readonly Offset[]) => {
      return some
        .slice(1)
        .reduce(
          (sum, [x, y], at) => sum + Math.hypot(x - (some[at] as Offset)[0], y - (some[at] as Offset)[1]),
          0,
        );
    };
    const stretches = stretchesOf(line, 400);
    const whole = lengths(line);
    expect(stretches).toHaveLength(Math.max(1, Math.ceil(whole / 400)));
    for (const [at, stretch] of stretches.entries()) {
      expect(Math.abs(lengths(stretch) - whole / stretches.length)).toBeLessThan(1e-6);
      expect(stretch[0]).toEqual(at === 0 ? line[0] : stretches[at - 1]?.at(-1));
    }
    expect(stretches.at(-1)?.at(-1)).toEqual(line.at(-1));
  }
});

test('a round wood has only as many corners as its size calls for', () => {
  const random = randomWholes(204n);
  let large = 0;
  for (let round = 0; round < 200; round += 1) {
    const broad = 2 ** (random(20, 100) / 10);
    const points = random(5, 13);
    const outline = Array.from({ length: points }, (_, at): Offset => {
      const [turn, out] = [(2 * Math.PI * at) / points, (broad * random(80, 121)) / 200];
      return [Math.cos(turn) * out, Math.sin(turn) * out];
    });
    const shape = { outline, bends: 'smoothly' } as const;
    const line = lineRound(shape, 1);
    const most = mayStray(1.8 * broad, 1);
    expect(most).toBeGreaterThanOrEqual(1 / 8);
    expect(most).toBeLessThanOrEqual(1);
    for (const at of cornersOf(outline, { bends: 'smoothly', isClosed: true, most: 1 / 1000 })) {
      const far = Math.min(...line.map((to, corner) => farFrom(line.at(corner - 1) as Offset, to, at)));
      // How broad it is follows from its own line, which is not a circle.
      expect(far).toBeLessThan(1.3 * most);
    }
    if (broad < 250) continue;
    large += 1;
    const fine = cornersOf(outline, { bends: 'smoothly', isClosed: true, most: 1 / 8 });
    expect(line.length).toBeLessThan(0.55 * fine.length);
  }
  expect(large).toBeGreaterThan(30);
});

/** How far a place is from a straight line between two others. */
function farFrom(from: Offset, to: Offset, [x, y]: Offset): number {
  const [right, ahead] = [to[0] - from[0], to[1] - from[1]];
  const along = ((x - from[0]) * right + (y - from[1]) * ahead) / (right * right + ahead * ahead);
  const share = Math.min(1, Math.max(0, along));
  return Math.hypot(x - from[0] - share * right, y - from[1] - share * ahead);
}
