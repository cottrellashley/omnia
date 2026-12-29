import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { acrossGrid, distanceOf, GUTTER } from '../../contract/grids.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { pairOf } from '../../contract/plane.ts';
import { type Direction, FACES, TILE_PIXELS } from '../../contract/tiles.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import { isNear } from '../../engine/plan/near.ts';
import type { AxesSeen, Globe, Plan, Spot, TiledLayer } from '../../engine/plan/plan.ts';
import type { PinnedBrowser } from '../../tools/browser/browser.ts';
import { chances } from '../brain/views.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { opened } from '../cook/loader.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { lampAt } from './by-hand.ts';
import { type DrawnWorld, openDrawing } from './drawn.ts';
import { startBrowser } from './kept.ts';

/*
 * The ground of a globe as an eye close to it sees it. The places of its outlines are worked out here in numbers of 64
 * bits, straight from the direction of each pixel. Those are exact enough at every width that is asked here.
 */

const REPOSITORY = resolve(import.meta.dirname, '../..');
const WINDOW = { width: 256, height: 180 };
const PATIENCE = 60_000;
/** A date with land, sea and ice on the globe. */
const DATE = { day: 9860, nanoseconds: 32_400_000_000_000 };
const LAND = 'land';

let browser: PinnedBrowser;
let whole: Cooked;
let globe: DrawnWorld;
beforeAll(async () => {
  // Tiles down to this level are enough, because close in every pixel of a tile is stretched over many of the picture.
  const cooking = cooked(coarser(tinyWorld('one'), 4));
  browser = await startBrowser(REPOSITORY);
  whole = await cooking;
  globe = await openDrawing(browser, whole, WINDOW);
}, PATIENCE);
afterAll(() => browser?.close());

function planAt(ground: Pair, radii: number): Plan {
  const { radius } = globe.planOf({ width: 1 }).globes[0] ?? { radius: 0 };
  return globe.planOf({ angles: { stars: [0, 0], ground }, width: radius / radii, date: DATE });
}

/** The one globe of a plan. */
function globeOf({ globes }: Plan): Globe {
  const [only, ...others] = globes;
  if (!only || others.length > 0) throw new Error('This picture should show one globe.');
  return only;
}

/** The same picture with one sheet of one layer alone, drawn on a sea. */
function withOnly(plan: Plan, sheet: TiledLayer, look = 'ice'): Plan {
  const { of, ...rest } = globeOf(plan);
  const things = plan.things.flatMap(({ ball, ...seen }) => {
    if (seen.thing !== of || !ball) return [];
    const { from: _, ...body } = ball;
    return [{ ...seen, ball: { ...body, look: 'sea', layers: [] } }];
  });
  const layers = [{ ...sheet, look }];
  const lamps = [lampAt('sun', [0, 0, 1000 * rest.radius], rest.radius)];
  return { ...plan, things, globes: [{ of, ...rest, layers }], lamps, shadows: [], orbits: [], stays: [] };
}

const sheetsOf = (plan: Plan) => globeOf(plan).layers.filter(({ layer }) => layer === LAND);

type Grids = ReadonlyMap<PageName, Uint8Array>;

async function gridsOf({ tiles }: TiledLayer): Promise<Grids> {
  const grids = new Map<PageName, Uint8Array>();
  for (const { shown } of tiles) {
    for (const grid of [shown?.now, shown?.next?.grid]) {
      if (!grid || typeof grid === 'string' || grids.has(grid.page)) continue;
      const page = await opened(whole.shelf, grid.page);
      if ('grid' in page) grids.set(grid.page, page.grid);
    }
  }
  return grids;
}

const dot = (a: Spot | Direction, b: Spot | Direction) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The direction of what a pixel shows, from the middle of the globe, along these axes. */
function wayUnder([right, up]: Pair, { at, radius }: Globe, axes: AxesSeen): Direction {
  const [x, y] = [right - at[0], up - at[1]];
  const way: Spot = [x / radius, y / radius, Math.sqrt(radius * radius - x * x - y * y) / radius];
  return [dot(way, axes[0]), dot(way, axes[1]), dot(way, axes[2])];
}

/**
 * How far inside the outlines of a sheet a direction lies, in pixels of its tiles. Where the sheet has no tile there is
 * nothing of it.
 */
function farInside({ level, tiles }: TiledLayer, grids: Grids, way: Direction): number {
  const face = FACES.reduce((most, { middle }, at) => {
    return dot(way, middle) > dot(way, FACES[most]?.middle as Direction) ? at : most;
  }, 0);
  const { middle, right, up } = FACES[face] as (typeof FACES)[number];
  const place = [right, up].map((axis) => {
    return (0.5 + (2 / Math.PI) * Math.atan2(dot(way, axis), dot(way, middle))) * 2 ** level;
  }) as [number, number];
  const [x, y] = place.map(Math.floor);
  const seen = tiles.find(({ tile }) => tile.face === face && tile.x === x && tile.y === y);
  if (!seen) return Number.NEGATIVE_INFINITY;
  const { shown, over } = seen;
  if (!shown || over || shown.next) throw new Error('This test reads tiles that show one grid of their own.');
  if (typeof shown.now === 'string') return shown.now === 'whole' ? Infinity : Number.NEGATIVE_INFINITY;
  const grid = grids.get(shown.now.page) as Uint8Array;
  const across = GUTTER + (place[0] % 1) * TILE_PIXELS - 0.5;
  const down = GUTTER + (1 - (place[1] % 1)) * TILE_PIXELS - 0.5;
  const [column, row] = [Math.floor(across), Math.floor(down)];
  const at = (row: number, column: number) => distanceOf(grid[row * acrossGrid(TILE_PIXELS) + column] ?? 0);
  const inRow = (row: number) =>
    at(row, column) + (at(row, column + 1) - at(row, column)) * (across - column);
  return inRow(row) + (inRow(row + 1) - inRow(row)) * (down - row);
}

/** How bright each pixel of the last picture is, from 0 to 255, and where its middle lies in widths of the picture. */
async function brightness(plan: Plan): Promise<(readonly [place: Pair, bright: number])[]> {
  await globe.draw(plan);
  const { data } = PNG.sync.read(await globe.page.screenshot());
  const { width, height } = WINDOW;
  return Array.from({ length: width * height }, (_, pixel) => {
    const [x, y] = [pixel % width, Math.floor(pixel / width)];
    const place: Pair = [(x + 0.5 - width / 2) / height, (height / 2 - y - 0.5) / height];
    return [place, ((data[4 * pixel] ?? 0) + (data[4 * pixel + 1] ?? 0) + (data[4 * pixel + 2] ?? 0)) / 3];
  });
}

/** Places on a coast: right on the ground of the globe, and where a plate carries the land. */
async function coasts(count: number): Promise<Pair[]> {
  const lot = chances(5n);
  const found: Pair[] = [];
  while (found.length < count) {
    const plan = planAt([lot.between(-180, 180), Math.asin(lot.between(-1, 1)) * (180 / Math.PI)], 20);
    for (const sheet of sheetsOf(plan)) {
      const grids = await gridsOf(sheet);
      const { axes, ...seen } = globeOf(plan);
      const isIn = (right: number) => {
        return farInside(sheet, grids, wayUnder([right, 0], { ...seen, axes }, sheet.axes)) > 0;
      };
      let [from, to] = [-0.5, 0.5];
      if (isIn(from) === isIn(to)) continue;
      for (let step = 0; step < 45; step += 1) {
        const between = (from + to) / 2;
        if (isIn(between) === isIn(from)) from = between;
        else to = between;
      }
      found.push(pairOf(wayUnder([from, 0], { ...seen, axes }, axes)));
      break;
    }
  }
  return found;
}

describe('close to the ground each pixel shows the land that lies under it', { timeout: PATIENCE }, () => {
  test.for([20, 1e3, 1e5, 1e7])('from a radius of %d widths', async (radii) => {
    let [inside, outside] = [0, 0];
    for (const place of await coasts(4)) {
      const plan = planAt(place, radii);
      expect(isNear(globeOf(plan), sightOf(plan, [WINDOW.width, WINDOW.height]))).toBe(true);
      for (const sheet of sheetsOf(plan)) {
        const grids = await gridsOf(sheet);
        // One pixel of a tile is so many pixels of the picture.
        const wide = ((radii * Math.PI) / 2 / TILE_PIXELS / 2 ** sheet.level) * WINDOW.height;
        const pixels = await brightness(withOnly(plan, sheet));
        const far = pixels.map(
          ([at]) => wide * farInside(sheet, grids, wayUnder(at, globeOf(plan), sheet.axes)),
        );
        const [least, most] = [Math.min(...far), Math.max(...far)];
        if (least > -10 || most < 10) continue;
        const wrong = pixels.filter(([, bright], at) => {
          const off = far[at] as number;
          if (Math.abs(off) < 1) return false;
          if (off > 0) inside += 1;
          else outside += 1;
          return bright > 175 !== off > 0;
        });
        expect(wrong, `at ${place}`).toEqual([]);
      }
    }
    expect(Math.min(inside, outside)).toBeGreaterThan(10_000);
    expect(globe.faults).toEqual([]);
  });
});

test('nothing moves as the eye comes near enough for places to be counted from the middle of the picture', {
  timeout: PATIENCE,
}, async () => {
  for (const place of await coasts(6)) {
    const near = (radii: number) => {
      const plan = planAt(place, radii);
      return isNear(globeOf(plan), sightOf(plan, [WINDOW.width, WINDOW.height]));
    };
    let [far, close] = [1, 20];
    expect([near(far), near(close)]).toEqual([false, true]);
    for (let step = 0; step < 40; step += 1) {
      const between = (far + close) / 2;
      if (near(between)) close = between;
      else far = between;
    }
    const [before, after] = [await brightness(planAt(place, far)), await brightness(planAt(place, close))];
    const steps = before.map(([, bright], at) => Math.abs(bright - (after[at]?.[1] ?? 0)));
    expect(Math.max(...steps), `at ${place}`).toBeLessThan(5);
  }
  expect(globe.faults).toEqual([]);
});

test('a boundary marks the edge alone and fades when the map has no finer grid', {
  timeout: PATIENCE,
}, async () => {
  const [place] = await coasts(1);
  if (!place) throw new Error('No coast found.');
  for (const radii of [20, 1000]) {
    const plan = planAt(place, radii);
    let marked = 0;
    for (const sheet of sheetsOf(plan)) {
      const grids = await gridsOf(sheet);
      const wide = ((radii * Math.PI) / 2 / TILE_PIXELS / 2 ** sheet.level) * WINDOW.height;
      const line = withOnly(plan, sheet, 'boundary');
      const sea = await brightness({ ...line, globes: [{ ...globeOf(line), layers: [] }] });
      const pixels = await brightness(line);
      for (const [i, [at, bright]] of pixels.entries()) {
        if (Math.abs(bright - (sea[i]?.[1] ?? 0)) < 2) continue;
        const off = wide * farInside(sheet, grids, wayUnder(at, globeOf(plan), sheet.axes));
        expect(Math.abs(off)).toBeLessThan(3);
        marked++;
      }
    }
    if (radii === 20) expect(marked).toBeGreaterThan(50);
    else expect(marked).toBe(0);
  }
  expect(globe.faults).toEqual([]);
});
