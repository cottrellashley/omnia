import { describe, expect, test } from 'vitest';
import { acrossGrid } from '../../../contract/grids.ts';
import { CELL, type HereMade, PARTS_ACROSS, type Sheet } from '../../../contract/made.ts';
import { pairOf } from '../../../contract/plane.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from '../../../contract/tiles.ts';
import { type PartOfGlobe, SURFACES, type TypicalThing } from '../../../contract/typical.ts';
import { type Here, hereMade } from '../../../kit/templates/typical/here.ts';
import { FAR, placeIn, STRAYS, surfacesIn } from '../../../kit/templates/typical/surfaces.ts';
import { randomWholes } from '../../random.ts';
import { RADIUS, RULES } from './rules.ts';

/* What the maps show on a piece of a globe, and what is there on each of its parts. */

const wholes = randomWholes(91n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

const DATE = { day: 0, nanoseconds: 0 };
const PIECE: Tile = { face: 1, level: CELL, x: 40, y: 200 };
/** The tile of a map that the piece lies in, some levels up. */
const MAP: Tile = { face: 1, level: 5, x: 5, y: 25 };

const across = acrossGrid(TILE_PIXELS);
/** The grid of a map with a straight coast from the bottom to the top, so many pixels from the left. Land lies to its right. */
function coastAt(pixels: number): Uint8Array {
  return Uint8Array.from({ length: across * across }, (_, at) => {
    const right = (at % across) - (across - TILE_PIXELS) / 2 + 0.5;
    return Math.max(0, Math.min(255, Math.round(127.5 + 8 * (right - pixels))));
  });
}

const NOBODY = (): never => {
  throw new Error('No picture is asked for here.');
};

function pagesOf(grids: Readonly<Record<string, Uint8Array>>) {
  return { gridOf: (page: string) => grids[page] as Uint8Array, pictureOf: NOBODY };
}

function made(sheets: readonly Sheet[], grids: Readonly<Record<string, Uint8Array>> = {}): HereMade {
  const pages = pagesOf(grids);
  return hereMade({ tile: PIECE, when: DATE, sheets }, { rules: RULES, radius: RADIUS, yearZero: 0, pages });
}

const surfacesOf = (text: string | undefined) => {
  return (JSON.parse(text ?? '{}') as Here).surfaces.map(({ is }) => is);
};

describe('a piece on which all maps are even', () => {
  const CASES: readonly (readonly [string, readonly Sheet[], string])[] = [
    ['no map', [], 'sea'],
    ['land all over', [{ layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] }], 'land'],
    ['nothing of any land', [{ layer: 'land', tiles: [{ tile: MAP, now: 'nothing' }] }], 'sea'],
    [
      'ice over the land',
      [
        { layer: 'ice', tiles: [{ tile: MAP, now: 'whole' }] },
        { layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] },
      ],
      'ice on land',
    ],
    [
      'ice that has hardly come yet',
      [
        { layer: 'ice', tiles: [{ tile: MAP, now: 'nothing', next: 'whole', gone: 4 }] },
        { layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] },
      ],
      'land',
    ],
    [
      'ice that has nearly come',
      [
        { layer: 'ice', tiles: [{ tile: MAP, now: 'nothing', next: 'whole', gone: 12 }] },
        { layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] },
      ],
      'ice on land',
    ],
    [
      'a layer that the rules do not name',
      [{ layer: 'borders', tiles: [{ tile: MAP, now: 'whole' }] }],
      'sea',
    ],
  ];

  test.for(CASES)('%s: every part says the same', ([, sheets, is]) => {
    const { parts, texts } = made(sheets);
    expect(new Set(parts)).toEqual(new Set([1]));
    expect(texts.map(surfacesOf)).toEqual([[is], [is]]);
    // The maps need not be told again to whoever makes the ground.
    expect(texts.join()).not.toContain('sheets');
  });
});

describe('a piece with a coast through it', () => {
  // The piece takes an eighth of the tile of the map each way, and the coast runs through its middle.
  const middle = ((PIECE.x + 0.5) / 8 - MAP.x) * TILE_PIXELS;
  const sheets = [{ layer: 'land', tiles: [{ tile: MAP, now: 'coast' }] }];
  const grids = { coast: coastAt(middle) };
  const { parts, texts } = made(sheets, grids);

  test('the parts on its two sides say land and sea, and those on the coast say both', () => {
    expect(texts.map(surfacesOf)).toEqual([['sea', 'land'], ['sea'], ['land']]);
    for (let row = 0; row < PARTS_ACROSS; row += 1) {
      const said = [...parts.slice(row * PARTS_ACROSS, (row + 1) * PARTS_ACROSS)];
      expect(said.slice(0, 7)).toEqual(new Array(7).fill(1));
      expect(said.slice(-7)).toEqual(new Array(7).fill(2));
      expect(said.slice(7, 9)).toEqual([0, 0]);
    }
  });

  test('a place strays from the side that the map gives it by no more than a coast bends', () => {
    const inside = new Float64Array(SURFACES.length);
    const [sea, land] = [SURFACES.indexOf('sea'), SURFACES.indexOf('land')];
    const tell = surfacesIn(sheets, RULES, { radius: RADIUS, pages: pagesOf(grids), apart: 0 });
    const wide = pixelAt(RADIUS, CELL) * TILE_PIXELS;
    let [strayed, most] = [0, 0];
    for (let many = 0; many < 2_000; many += 1) {
      const [x, y] = [random(0.4, 0.6), random(0, 1)];
      tell(placeIn(PIECE, x, y), inside);
      const [far, by] = [inside[land] as number, (x - 0.5) * wide];
      expect(inside[sea]).toBe(-far);
      most = Math.max(most, Math.abs(far - by));
      strayed += Math.sign(far) === Math.sign(by) ? 0 : 1;
    }
    // Toward the corner of a face a pixel is a little narrower than in its middle.
    expect(most).toBeLessThan(STRAYS + 0.12 * 0.1 * wide);
    expect(strayed).toBeGreaterThan(0);
  });

  test('a map that lies turned tells the same as one that lies straight', () => {
    const straight = surfacesIn(sheets, RULES, { radius: RADIUS, pages: pagesOf(grids), apart: 0 });
    const turned = surfacesIn(
      [{ ...(sheets[0] as Sheet), turned: [1, 0, 0, 0, 1, 0, 0, 0, 1] } as Sheet],
      RULES,
      {
        radius: RADIUS,
        pages: pagesOf(grids),
        apart: 0,
      },
    );
    const [one, other] = [new Float64Array(SURFACES.length), new Float64Array(SURFACES.length)];
    for (let many = 0; many < 1_000; many += 1) {
      const place = placeIn(PIECE, random(0, 1), random(0, 1));
      straight(place, one);
      turned(place, other);
      for (const [at, far] of one.entries()) {
        if (Math.abs(far) < FAR) expect(Math.abs(far - (other[at] as number))).toBeLessThan(0.01);
        else expect(other[at]).toBe(far);
      }
    }
  });
});

test('the shares of the kinds in each corner of a piece are the whole of it', () => {
  const { texts } = made([{ layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] }]);
  for (const { kinds, things } of (JSON.parse(texts[0] as string) as Here).surfaces) {
    for (const all of [kinds, things]) {
      for (const corner of [1, 2, 3, 4]) {
        const sum = all.reduce((sum, shares) => sum + (shares[corner] as number), 0);
        expect(Math.abs(sum - 255)).toBeLessThanOrEqual(all.length);
      }
    }
  }
});

test('what grows only in some part of the globe stands on the pieces that lie there', () => {
  const [oak, fir] = RULES.things as [TypicalThing, TypicalThing];
  const [east, north] = pairOf(directionIn(PIECE, 0.5, 0.5)) as [number, number];
  const round = (far: number) => ({
    east: { least: east + far - 5, most: east + far + 5 },
    north: { least: north - 5, most: north + 5 },
  });
  const thingsWith = (onlyIn: readonly PartOfGlobe[]) => {
    const rules = { ...RULES, things: [oak, { ...fir, onlyIn }] };
    const sheets: readonly Sheet[] = [{ layer: 'land', tiles: [{ tile: MAP, now: 'whole' }] }];
    const by = { rules, radius: RADIUS, yearZero: 0, pages: pagesOf({}) };
    const { texts } = hereMade({ tile: PIECE, when: DATE, sheets }, by);
    return (JSON.parse(texts[0] as string) as Here).surfaces.flatMap(({ things }) =>
      things.map(([which]) => which),
    );
  };
  expect(thingsWith([round(0)])).toEqual([0, 1]);
  expect(thingsWith([round(30)])).toEqual([0]);
});
