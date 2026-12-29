import { expect, test } from 'vitest';
import { acrossGrid } from '../../../contract/grids.ts';
import { coverOfLayer } from '../../../contract/made.ts';
import type { Offset } from '../../../contract/plane.ts';
import { TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';
import { placeIn as sharesOn } from '../../../engine/brain/tiles.ts';
import { someOfCrowdAt } from '../../../kit/templates/crowd/packed.ts';
import type { Here } from '../../../kit/templates/typical/here.ts';
import { staysMade } from '../../../kit/templates/typical/page.ts';
import { placedIn } from '../../../kit/templates/typical/placed.ts';
import { crowdsOn, SQUARES_OF_NET, widthOf } from '../../../kit/templates/typical/sets.ts';
import { barenessOf, reachOf } from '../../../kit/templates/typical/shores.ts';
import { placeIn } from '../../../kit/templates/typical/surfaces.ts';
import { groundThere } from '../../../kit/templates/typical/there.ts';
import { randomWholes } from '../../random.ts';
import { evenly, ground, LAND, landBy, PLATE, RADIUS, RULES, SEA } from './rules.ts';
import { coversOf, shownAt, wayFrom } from './shown.ts';
import { toldBy } from './told.ts';

/*
 * What lies along a shore, held against a plain answer: how far a place is from the water, and how far a strip reaches there.
 * The coast of the map runs from the bottom to the top, with land to its right.
 */

const wholes = randomWholes(57n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

const MAP: Tile = { face: 1, level: 5, x: 5, y: 25 };
/** So many pixels of the map lie to the left of its coast. */
const LEFT = 100;
const across = acrossGrid(TILE_PIXELS);
const COAST = Uint8Array.from({ length: across * across }, (_, at) => {
  const right = (at % across) - (across - TILE_PIXELS) / 2 + 0.5;
  return Math.max(0, Math.min(255, Math.round(127.5 + 8 * (right - LEFT))));
});

const [PARK, SHORE] = [RULES.kinds.findIndex(({ name }) => name === 'park'), RULES.shores[0]];
const STRIPS = SHORE?.strips ?? [];
const HERE: Here = {
  surfaces: [SEA, { ...LAND, kinds: evenly({ [PARK]: 255 }) }],
  sheets: [landBy('coast', MAP)],
};
const MADE = ground(HERE, () => COAST);

/** A tile through which the coast runs, so many of them from the bottom of the map. */
function onCoast(level: number, up: number): Tile {
  const finer = 2 ** (level - MAP.level);
  return {
    face: MAP.face,
    level,
    x: Math.floor((MAP.x + LEFT / TILE_PIXELS) * finer),
    y: MAP.y * finer + up,
  };
}

/** How far from the water a place of a tile lies, and how bare the shore is there, as a net can tell it whose corners lie so far apart. */
function tellerOn(tile: Tile, apart: number) {
  const there = groundThere(MADE, apart);
  const bare = barenessOf(RULES, apart);
  return ([right, up]: Offset) => {
    const place = placeIn(tile, right, up);
    there.goTo(place);
    const [x, y, z] = place.way.map((along) => RADIUS * along) as [number, number, number];
    return { far: there.fromShore(1), bare: bare(x, y, z), kind: there.kind() };
  };
}

/** The strip that lies highest so far from the water, by its cover, or nothing. */
function stripAt(far: number, bare: number): string | undefined {
  return STRIPS.findLast((strip) => far > 0 && reachOf(strip, bare) > far)?.cover;
}

/** Some pages of a level through which the coast runs, and how wide a square of their nets is. */
function pagesOn(level: number, made = MADE) {
  const square = widthOf(RADIUS, level) / SQUARES_OF_NET;
  const rows = 2 ** (level - MAP.level);
  const asked = Math.min(rows, 80);
  // The coast strays from its map, so only some of the tiles have it.
  const tiles = Array.from({ length: asked }, (_, nth) => onCoast(level, Math.floor((nth * rows) / asked)));
  const cut = tiles.filter((tile) => {
    const tell = tellerOn(tile, square);
    const sides = [0, 0.25, 0.5, 0.75, 1].map((right) => tell([right, 0.5]).far);
    return Math.min(...sides) < 0 && Math.max(...sides) > 0;
  });
  return { square, pages: cut.slice(0, 20).map((tile) => ({ tile, page: coversOf(made, tile) })) };
}

const EACH_PLACE = 'each place has the strip that reaches it, and else what its ground has anyway: level %i';
test.for([16, 17, 18])(EACH_PLACE, (level) => {
  const { square, pages } = pagesOn(level);
  const met = new Map<string, number>();
  expect(pages.length).toBeGreaterThan(2);
  for (const { tile, page } of pages) {
    const tell = tellerOn(tile, square);
    for (let many = 0; many < 1_500; many += 1) {
      const place: Offset = [random(0, 1), random(0, 1)];
      const { far, bare } = tell(place);
      // On a line the net may be off by about a square.
      const lines = [0, ...STRIPS.map((strip) => reachOf(strip, bare))];
      if (lines.some((line) => Math.abs(line - far) < 2 * square)) continue;
      const shown = RULES.covers[shownAt(page, tile, place) ?? -1]?.name;
      const strip = stripAt(far, bare);
      if (far < 0) expect(shown, `in the water, at ${place}`).toBe('sea');
      else if (strip) expect(shown, `${far} m from the water`).toBe(strip);
      else expect(shown).not.toBe('sea');
      const word = strip ?? (far < 0 ? 'sea' : 'park');
      met.set(word, (met.get(word) ?? 0) + 1);
    }
  }
  for (const word of ['sea', 'stone', 'sand']) expect(met.get(word) ?? 0, word).toBeGreaterThan(50);
});

/** Places a hair to either side of a line, each on the sheet of its piece. */
function* besideThe(line: readonly Offset[]): Generator<Offset> {
  for (const [at, [x, y]] of line.entries()) {
    const [toX, toY] = line[(at + 1) % line.length] as Offset;
    const long = Math.hypot(toX - x, toY - y);
    for (const share of [0.2, 0.5, 0.8]) {
      for (const aside of [-0.04, 0.04]) {
        yield [
          x + share * (toX - x) - (aside * (toY - y)) / long,
          y + share * (toY - y) + (aside * (toX - x)) / long,
        ];
      }
    }
  }
}

test('no sliver of the ground shows between the water and a strip that is hardly two squares wide', () => {
  const level = 15;
  const { square } = pagesOn(level);
  const strip = { cover: 'stone', share: 0.7, wide: 2.6 * square };
  const rules = { ...RULES, shores: [{ name: 'beach', strips: [strip] }] };
  let asked = 0;
  for (const { tile, page } of pagesOn(level, { ...MADE, rules }).pages) {
    const tell = tellerOn(tile, square);
    // The line of the water is that of the grass, which lies higher than the sea.
    const grass = page.pieces.filter(({ layer }) => RULES.covers[coverOfLayer(layer)]?.name === 'grass');
    for (const { line, sheet } of grass) {
      for (const spot of besideThe(line)) {
        const place = sharesOn(tile, wayFrom(sheet, spot));
        if (!place?.every((part) => part >= 0 && part <= 1)) continue;
        const { far, bare } = tell(place);
        const reach = reachOf(strip, bare) / square;
        if (Math.abs(far) > square || reach < 1.5 || reach > 2.2) continue;
        asked += 1;
        const shown = RULES.covers[shownAt(page, tile, place) ?? -1]?.name;
        expect(['sea', 'stone'], `at ${place}, ${far} m from the water`).toContain(shown);
      }
    }
  }
  expect(asked).toBeGreaterThan(60);
});

test('a strip is there on as much of all shores as its share says, and is as wide as it should be', () => {
  const bare = barenessOf(RULES, 0);
  const all = Array.from({ length: 20_000 }, () => {
    const tile = { face: wholes(0, 6), level: 8, x: wholes(0, 256), y: wholes(0, 256) };
    const { way } = placeIn(tile, random(0, 1), random(0, 1));
    return bare(RADIUS * way[0], RADIUS * way[1], RADIUS * way[2]);
  });
  for (const share of [1, 0.7, 0.4]) {
    const reaches = all.map((bare) => reachOf({ share, wide: 30 }, bare)).filter((reach) => reach > 0);
    expect(reaches.length / all.length, `a share of ${share}`).toBeCloseTo(share, 1);
    const mean = reaches.reduce((sum, reach) => sum + reach, 0) / reaches.length;
    expect(mean / 30, `a share of ${share}`).toBeGreaterThan(0.8);
    expect(mean / 30, `a share of ${share}`).toBeLessThan(1.25);
  }
});

test('nothing stands on a strip that does not ask for it', () => {
  const [set] = crowdsOn(RULES, RADIUS);
  const level = set?.level ?? 0;
  let [stood, near] = [0, 0];
  for (let up = 0; up < 2 ** (level - 9); up += 3) {
    const tile = onCoast(level, up);
    const page = staysMade(MADE, {
      holds: 'crowds',
      of: RULES.of,
      plate: PLATE,
      tile,
      from: { day: -4e9, nanoseconds: 0 },
    });
    const tell = tellerOn(tile, 0);
    for (const { place, shape } of toldBy(page)) {
      const { sheet } = placedIn(tile, place, RADIUS);
      for (const { at } of someOfCrowdAt(page.stays.shapes, shape) as readonly { readonly at: Offset }[]) {
        const spot = sharesOn(tile, wayFrom(sheet, at));
        if (!spot) continue;
        const { far, bare } = tell(spot);
        stood += 1;
        near += far < 150 ? 1 : 0;
        const widest = Math.max(...STRIPS.map((strip) => reachOf(strip, bare)));
        // Corners are kept to the nearest step of a page.
        expect(far).toBeGreaterThan(widest - 0.2);
      }
    }
  }
  expect(stood).toBeGreaterThan(200);
  expect(near).toBeGreaterThan(20);
});
