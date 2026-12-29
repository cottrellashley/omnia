import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { TileSeen } from '../../engine/plan/plan.ts';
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

/* The ground as it is seen from above, drawn out of a cooked world, beside the same world without that picture. */

const PATIENCE = 120_000;
const [ACROSS, DOWN] = [240, 160] as const;
const GLOBE = 'block:small/globe';
const SMALL = readFileSync(new URL('../cook/small/world.yaml', import.meta.url), 'utf8');
/** The globe is so large, in metres, and red land reaches so far round one place of it, in radians. */
const [RADIUS, REACH] = [1e6, 0.4] as const;
const ground: MadeUpGround = ([x, y, z]) => ({
  colour: [200, 60, 20],
  shore: REACH - Math.atan2(Math.hypot(y, z), x),
  river: 1,
  road: 1,
  lean: [0, 0],
});

/** A land of stripes round the globe, dark and light by turns, each as wide as four pixels of its tile. */
const [DARK, LIGHT] = [20, 220] as const;
const striped: MadeUpGround = ([, y]) => {
  const tone = Math.floor(Math.asin(y) / (4 * angleOfPixel(0))) % 2 === 0 ? LIGHT : DARK;
  return { colour: [tone, tone, tone], shore: 1, river: 1, road: 1, lean: [0, 0] };
};

/** A land as dark as coal, all round the globe. */
const COAL: MadeUpGround = () => ({ colour: [40, 40, 40], shore: 1, river: 1, road: 1, lean: [0, 0] });

type Plan = Parameters<DrawnWorld['draw']>[0];
type Recipe = ReturnType<typeof pictureRecipe>;
type Colour = readonly [red: number, green: number, blue: number];
/** The colour of a place in the picture, counted from its middle in metres: to the right, and up. */
type ColourAt = (right: number, up: number) => Colour;

let browser: PinnedBrowser;
let [pictured, bare, stripes, coal]: (DrawnWorld | undefined)[] = [];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const folder = ownFolder();
  const small = { path: `${folder}/world.yaml`, text: SMALL };
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, ground, FACES_WHOLE));
  const [inStripes, inCoal] = [['stripes', striped] as const, ['coal', COAL] as const].map(([name, made]) => {
    const sheets = drawSheets(`${folder}/${name}`, made, FACES_WHOLE).map((sheet) => {
      return { ...sheet, colour: `${name}/${sheet.colour}`, ground: `${name}/${sheet.ground}` };
    });
    return pictureRecipe(folder, map, sheets);
  }) as [Recipe, Recipe];
  const icy = { ...small, text: SMALL.replace('look: sea', 'look: ice') };
  const window = { width: ACROSS, height: DOWN };
  pictured = await openDrawing(browser, await cooked(worldIn([small, recipe])), window);
  bare = await openDrawing(browser, await cooked(worldIn([small])), window);
  stripes = await openDrawing(browser, await cooked(worldIn([small, inStripes])), window);
  coal = await openDrawing(browser, await cooked(worldIn([icy, inCoal])), window);
}, PATIENCE);
afterAll(() => browser?.close());

/** Draws a place on the equator from straight above. No lamp shines in this world, so from afar it is made brighter. */
async function drawn(
  world: DrawnWorld | undefined,
  width: number,
  east = 0,
  changed = (plan: Plan): Plan => plan,
): Promise<ColourAt> {
  if (!world) throw new Error('The world is not open.');
  const plan = world.planOf({ angles: { stars: [0, 0], ground: [(east * 180) / Math.PI, 0] }, width });
  await world.draw(changed(plan), { style: { bright: plan === changed(plan) ? 12 : 1 } });
  const { data } = PNG.sync.read(await world.page.screenshot());
  expect(world.faults).toEqual([]);
  return (right, up) => {
    const column = Math.floor(ACROSS / 2 + (right / width) * DOWN);
    const row = Math.floor(DOWN / 2 - (up / width) * DOWN);
    const at = 4 * (row * ACROSS + column);
    return [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0];
  };
}

describe('a globe with a picture of its ground', { timeout: PATIENCE }, () => {
  test('shows the picture on its land, and beyond the shore what the body shows without it', async () => {
    const width = 1.6e6;
    const [own, without] = [await drawn(pictured, width), await drawn(bare, width)];
    const turns = Array.from({ length: 24 }, (_, at) => (at * Math.PI) / 12);
    const round = (far: number) => turns.map((turn) => [far * Math.cos(turn), far * Math.sin(turn)] as const);
    const isRed = ([red, green, blue]: Colour) => red > 1.5 * green && green > blue;
    // Some of it lies under clouds.
    const land = round(0.3 * RADIUS);
    expect(land.filter((place) => isRed(own(...place))).length).toBeGreaterThan(0.6 * land.length);
    expect(land.filter((place) => isRed(without(...place)))).toEqual([]);
    for (const place of round(0.6 * RADIUS)) expect(own(...place)).toEqual(without(...place));
  });

  test('shows what lies under the picture as long as no tile of that is here', async () => {
    if (!pictured) throw new Error('The world is not open.');
    const { page, planOf, draw } = pictured;
    const plan = planOf({ angles: { stars: [0, 0], ground: [0, 0] }, width: 1.6e6 });
    /** The same plan with other tiles of the picture, or without a picture. Every layer lies under it. */
    const drawnWith = async (tilesOf: ((tiles: readonly TileSeen[]) => readonly TileSeen[]) | undefined) => {
      const globes = plan.globes.map(({ picture, ...globe }) => ({
        ...globe,
        ...(picture && tilesOf && { picture: { ...picture, tiles: tilesOf(picture.tiles) } }),
        layers: globe.layers.map((layer) => ({ ...layer, isBeneath: true as const })),
      }));
      await draw({ ...plan, globes }, { style: { bright: 12 } });
      return page.screenshot();
    };
    const [whole, late, none] = [
      await drawnWith((tiles) => tiles),
      await drawnWith(() => []),
      await drawnWith(undefined),
    ];
    expect(plan.globes[0]?.layers.length).toBeGreaterThan(0);
    expect(late.equals(none)).toBe(true);
    expect(late.equals(whole)).toBe(false);
  });

  test('draws the shore in ink between land and water, close by', async () => {
    const width = 1e4;
    const own = await drawn(pictured, width, REACH);
    const [land, water] = [own(-0.3 * width, 0), own(0.3 * width, 0)];
    expect(land[0]).toBeGreaterThan(2 * land[2]);
    expect(water[2]).toBeGreaterThan(water[0]);
    const across = Array.from({ length: 81 }, (_, at) => own((width * (at - 40)) / 160, 0));
    const darkest = Math.min(...across.map((colour) => Math.max(...colour)));
    expect(darkest).toBeLessThan(0.6 * Math.min(Math.max(...land), Math.max(...water)));
  });

  test('comes out over ice by even steps, and the shine of the ice goes softly', async () => {
    const width = 2 * RADIUS;
    const sun = lampAt('sun', [300, 200, 900], 5);
    const places = Array.from({ length: 81 }, (_, at) => {
      const [right, up] = [(at % 9) - 4, Math.floor(at / 9) - 4];
      return [(right / 16) * RADIUS, (up / 16) * RADIUS] as const;
    });
    const steps = [27, 28, 29, 30].map((step) => step / 30);
    const tones: number[] = [];
    for (const out of steps) {
      const own = await drawn(coal, width, 0, (plan) => ({
        ...plan,
        lamps: [sun],
        globes: plan.globes.map((globe) => ({ ...globe, pictured: out })),
      }));
      tones.push(places.reduce((sum, place) => sum + own(...place)[2], 0) / places.length);
    }
    const changes = tones.slice(1).map((tone, at) => Math.abs(tone - (tones[at] ?? 0)));
    // As long as anything of the ice is left, it shone in full, and then not at all.
    expect(Math.max(...changes)).toBeLessThan(1.25 * Math.min(...changes) + 1);
  });

  test('shows from afar what its pixels come to, so that a small globe does not glitter', async () => {
    // The disc has a radius of 16 pixels here, and one of them sees ten pixels of the tile in its middle.
    const width = 10 * RADIUS;
    const own = await drawn(stripes, width);
    const column = Array.from({ length: 17 }, (_, at) => own(0, ((at - 8) * width) / DOWN)[1]);
    const steps = column.slice(1).map((tone, at) => Math.abs(tone - (column[at] ?? 0)));
    const middling = column.reduce((sum, tone) => sum + tone, 0) / column.length;
    expect(Math.max(...steps)).toBeLessThan(0.15 * middling);
    expect(middling).toBeGreaterThan(30);
  });
});
