import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { Direction } from '../../contract/tiles.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { cooked } from '../cook/cooked.ts';
import {
  angleOfPixel,
  drawSheets,
  FACES_WHOLE,
  type MadeUpGround,
  ownFolder,
  pictureRecipe,
} from '../sheets.ts';
import { worldIn } from '../worlds/worlds.ts';
import { lampAt } from './by-hand.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * Rivers and roads that are too narrow to have two banks, seen from so close by that their picture is far too coarse. Each
 * pixel of that says how far the line is, and not on which side.
 */

const PATIENCE = 120_000;
const [ACROSS, DOWN] = [240, 160] as const;
const GLOBE = 'block:small/globe';
const RADIUS = 1e6;
const SMALL = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8');

/** From one pixel to the next of those that say how far a line is, as an angle. In a view it takes so many pixels. */
const STEP = 2 * angleOfPixel(0);
const PIXELS_A_STEP = 20;
const A_PIXEL = STEP / PIXELS_A_STEP;

/** Straight pieces, each at an angle of its own, side by side from west to east. The next begins four steps on. */
const TURNS = [0, 8, 26.6, 45, 61, 83, 90, 117, 158];
const APART = 0.13;
const HALF = 3.3 * STEP;
interface Piece {
  readonly degrees: number;
  /** Where the middle of it lies, as angles to the east and north of the middle of a face. No line runs just between two pixels. */
  readonly east: number;
  readonly north: number;
}
/** The rivers lie in a row north of the equator, and the roads in one south of it. */
const NORTH = { river: 0.1, road: -0.1 } as const;
type Line = keyof typeof NORTH;
const piecesOf = (line: Line): readonly Piece[] => {
  return TURNS.map((degrees, at) => {
    return { degrees, east: (at - (TURNS.length - 1) / 2) * APART + 0.3 * STEP, north: NORTH[line] };
  });
};
const PIECES = { river: piecesOf('river'), road: piecesOf('road') };

/** Where a place lies along a piece from its middle, and how far to one side of it. */
function onPiece({ degrees }: Piece, right: number, up: number) {
  const turn = (degrees * Math.PI) / 180;
  return {
    along: right * Math.cos(turn) + up * Math.sin(turn),
    aside: up * Math.cos(turn) - right * Math.sin(turn),
  };
}

/** How far a direction is from the nearest piece of one of the two lines, as an angle. */
function awayFrom(line: Line, [x, y, z]: Direction): number {
  const [east, north] = [Math.atan2(y, x), Math.asin(z)];
  const all = PIECES[line].map((piece) => {
    const { along, aside } = onPiece(piece, (east - piece.east) * Math.cos(north), north - piece.north);
    return Math.hypot(aside, Math.max(0, Math.abs(along) - HALF));
  });
  return Math.min(...all);
}

/** A tributary enters a straight river from the north. Beyond it a ridge runs down the meridian. */
const JUNCTION = 0.42;
const RIDGE = 0.64;
function branches([x, y, z]: Direction) {
  const up = Math.asin(z) - JUNCTION;
  if (Math.abs(up) > 0.12) return 1;
  return Math.min(Math.abs(up), Math.hypot(Math.atan2(y, x) * Math.cos(JUNCTION), Math.min(0, up)));
}

// A road averaged onto a coarser map. Neither of the two nearest rows
// samples the centre. The four rows still agree on its direction.
const WORN = -32 * STEP;
function wornRoad([x, y, z]: Direction) {
  // Stay halfway between sample rows on the cube face, even at its edges.
  const across = Math.abs(Math.atan2(z, x) - WORN) / STEP;
  const along = Math.abs(Math.atan2(y, x)) / STEP;
  return STEP * Math.hypot(0.97 + 0.5 * Math.max(0, across - 0.5), Math.max(0, along - 7));
}

/** The land is light round the rivers, and dark round the roads. */
const land: MadeUpGround = (way) => ({
  colour: way[2] > 0 ? [220, 200, 170] : [30, 60, 30],
  shore: 1,
  river: Math.min(awayFrom('river', way), branches(way)),
  road: Math.min(awayFrom('road', way), wornRoad(way)),
  lean: Math.asin(way[2]) > RIDGE - 0.08 ? [-0.08 * Math.sign(way[1]), 0] : [0, 0],
});

let browser: PinnedBrowser;
let world: DrawnWorld | undefined;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const folder = ownFolder();
  const small = { path: `${folder}/world.yaml`, text: SMALL };
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, land, FACES_WHOLE));
  world = await openDrawing(browser, await cooked(worldIn([small, recipe])), { width: ACROSS, height: DOWN });
}, PATIENCE);
afterAll(() => browser?.close());

/**
 * How strongly each pixel shows a line, from 0 for bare land to 1, where the middle of a piece is that of the picture. Each
 * is told by how far along the piece it lies, and how far to one side.
 */
async function strengthsRound(piece: Piece) {
  if (!world) throw new Error('The world is not open.');
  const ground = [piece.east, piece.north].map((angle) => (angle * 180) / Math.PI) as [number, number];
  const width = DOWN * A_PIXEL * RADIUS;
  await world.draw(world.planOf({ angles: { stars: [0, 0], ground }, width }), { style: { bright: 12 } });
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  const reds = Array.from({ length: ACROSS * DOWN }, (_, at) => data[4 * at] as number);
  const bare = reds.toSorted((one, other) => one - other)[reds.length / 2] as number;
  const most = Math.max(...reds.map((red) => Math.abs(red - bare)));
  expect(most).toBeGreaterThan(15);
  return reds.map((red, at) => {
    const right = ((at % ACROSS) + 0.5 - ACROSS / 2) * A_PIXEL;
    const up = (DOWN / 2 - Math.floor(at / ACROSS) - 0.5) * A_PIXEL;
    return { strength: Math.abs(red - bare) / most, ...onPiece(piece, right, up) };
  });
}

describe.each(['river', 'road'] as const)('a narrow %s from close by', { timeout: PATIENCE }, (line) => {
  test.each(PIECES[line])('runs in one piece at $degrees degrees, and nowhere else', async (piece) => {
    const shows = (await strengthsRound(piece)).filter(({ strength }) => strength > 0.4);
    const inner = HALF - 0.6 * STEP;
    // Each length of two pixels along it shows it, close to where it is.
    const gaps: number[] = [];
    for (let along = -inner; along < inner; along += A_PIXEL) {
      const isThere = shows.some((pixel) => {
        return Math.abs(pixel.along - along) <= A_PIXEL && Math.abs(pixel.aside) < 0.12 * STEP;
      });
      if (!isThere) gaps.push(along / STEP);
    }
    expect(gaps).toEqual([]);
    const astray = shows.filter(({ along, aside }) => {
      if (Math.abs(along) < inner) return Math.abs(aside) > 0.15 * STEP;
      return Math.hypot(aside, Math.max(0, Math.abs(along) - HALF)) > 0.4 * STEP;
    });
    expect(astray).toEqual([]);
  });
});

/** Two places with the same wash, seen much closer than a single step of the map. */
async function atLatitude(latitude: number, width: number) {
  if (!world) throw new Error('The world is not open.');
  const ground: [number, number] = [0, (latitude * 180) / Math.PI];
  const plan = world.planOf({ angles: { stars: [0, 0], ground }, width: width * RADIUS });
  await world.draw({ ...plan, lamps: [lampAt('sun', [300, 200, 900], 5)] });
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  return (x: number, y: number) => data[4 * ((DOWN / 2 - y) * ACROSS + ACROSS / 2 + x)] as number;
}

test('a continuous road survives averaging between two rows of samples', { timeout: PATIENCE }, async () => {
  const red = await atLatitude(WORN, DOWN * A_PIXEL);
  const bare = red(0, 40);
  const gap: number[] = [];
  for (let x = -75; x <= 75; x++) {
    if (Math.max(red(x, -1), red(x, 0), red(x, 1)) - bare < 15) gap.push(x);
    expect(red(x, 8) - bare).toBeLessThan(15);
  }
  expect(gap).toEqual([]);
});

test('ink follows a tributary into its river', { timeout: PATIENCE }, async () => {
  const red = await atLatitude(JUNCTION, 0.07);
  const light = red(-40, -40);
  const dark = (x: number, y: number) => light - red(x, y) > 14;
  const gaps: number[] = [];
  for (let i = -60; i <= 60; i++) {
    const across = Array.from({ length: 9 }, (_, i) => i - 4);
    if (!across.some((y) => dark(i, y))) gaps.push(i);
    if (i >= 0 && !across.some((x) => dark(x, i))) gaps.push(i);
  }
  expect(gaps).toEqual([]);
  expect(dark(30, 30)).toBe(false);
  expect(dark(-30, 30)).toBe(false);
});

test('the folds on a ridge stay visible where opposite slopes cancel, without roughening a plain', {
  timeout: PATIENCE,
}, async () => {
  const contrast = async (latitude: number) => {
    const red = await atLatitude(latitude, 0.05);
    let sum = 0;
    for (let y = -60; y < 60; y++) for (let x = -8; x < 8; x++) sum += Math.abs(red(x, y) - red(x, y + 5));
    return sum / (16 * 120);
  };
  const flat = await contrast(0.28);
  expect(await contrast(RIDGE)).toBeGreaterThan(flat + 3);
});
