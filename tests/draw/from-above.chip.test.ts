import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { ThingSeen, TileSeen } from '../../engine/plan/plan.ts';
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

/** A land that goes slowly from one colour to another on the way round the globe, and that no two sides of it share. */
const coloured: MadeUpGround = ([x, y, z]) => {
  const colour = [130 + 90 * x, 120 + 70 * y, 110 - 80 * z] as const;
  return { colour, shore: 1, river: 1, road: 1, lean: [0, 0] };
};

type Plan = Parameters<DrawnWorld['draw']>[0];
type Recipe = ReturnType<typeof pictureRecipe>;
type Colour = readonly [red: number, green: number, blue: number];
/** The colour of a place in the picture, counted from its middle in metres: to the right, and up. */
type ColourAt = (right: number, up: number) => Colour;

let browser: PinnedBrowser;
let [pictured, bare, stripes, coal, many]: (DrawnWorld | undefined)[] = [];
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  const folder = ownFolder();
  const small = { path: `${folder}/world.yaml`, text: SMALL };
  const map = { of: GLOBE, source: 'block:small/made-up', detail: 1e4 };
  const recipe = pictureRecipe(folder, map, drawSheets(folder, ground, FACES_WHOLE));
  const grounds = { stripes: striped, coal: COAL, many: coloured };
  const [inStripes, inCoal, inMany] = Object.entries(grounds).map(([name, made]) => {
    const sheets = drawSheets(`${folder}/${name}`, made, FACES_WHOLE).map((sheet) => {
      return { ...sheet, colour: `${name}/${sheet.colour}`, ground: `${name}/${sheet.ground}` };
    });
    return pictureRecipe(folder, map, sheets);
  }) as [Recipe, Recipe, Recipe];
  const icy = { ...small, text: SMALL.replace('look: sea', 'look: ice') };
  const window = { width: ACROSS, height: DOWN };
  pictured = await openDrawing(browser, await cooked(worldIn([small, recipe])), window);
  bare = await openDrawing(browser, await cooked(worldIn([small])), window);
  stripes = await openDrawing(browser, await cooked(worldIn([small, inStripes])), window);
  coal = await openDrawing(browser, await cooked(worldIn([icy, inCoal])), window);
  many = await openDrawing(browser, await cooked(worldIn([icy, inMany])), window);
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

/** The same plan as if nothing but the look of the globe were here: no tile of its picture, and no coarse one. */
function withoutCoarse({ things, ...plan }: Plan): Plan {
  const without = ({ ball, ...thing }: ThingSeen): ThingSeen => {
    if (!ball) return thing;
    const { coarse, ...rest } = ball;
    return { ...thing, ball: rest };
  };
  return { ...plan, things: things.map(without) };
}

/** The same plan with its coarse picture come in so far by the date. */
function withCoarse({ things, ...plan }: Plan, come: number): Plan {
  const partly = ({ ball, ...thing }: ThingSeen): ThingSeen => {
    if (!ball?.coarse) return { ...thing, ...(ball && { ball }) };
    return { ...thing, ball: { ...ball, coarse: { ...ball.coarse, come } } };
  };
  return { ...plan, things: things.map(partly) };
}

/** The same plan while no tile of the picture is here. */
function withoutTiles({ globes, ...plan }: Plan): Plan {
  const late = globes.map(({ picture, ...globe }) => {
    return { ...globe, ...(picture && { picture: { ...picture, tiles: [] } }) };
  });
  return { ...plan, globes: late };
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

  test('shows what lies under the picture where neither a tile of that nor a coarse one is here', async () => {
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
      await draw(withoutCoarse({ ...plan, globes }), { style: { bright: 12 } });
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
        ...withoutCoarse(plan),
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

describe('a globe whose parent holds a coarse picture of it', { timeout: PATIENCE }, () => {
  const sun = lampAt('sun', [300, 200, 900], 5);

  /** All the pixels of a plan of a globe, four numbers for each. */
  async function pixelsOf(
    changes: Parameters<DrawnWorld['planOf']>[0],
    changed: (plan: Plan) => Plan,
    world = many,
  ) {
    if (!world) throw new Error('The world is not open.');
    await world.draw({ ...changed(world.planOf(changes)), lamps: [sun] });
    const { data } = PNG.sync.read(await world.page.screenshot());
    expect(world.faults).toEqual([]);
    return data;
  }

  /** How many of the pixels lie more than so many steps outside of what lies between two other pictures. */
  function astray(middle: Buffer, [one, other]: readonly [Buffer, Buffer], steps: number): number {
    return middle.filter((tone, at) => {
      const ends = [one[at] ?? 0, other[at] ?? 0];
      return tone < Math.min(...ends) - steps || tone > Math.max(...ends) + steps;
    }).length;
  }

  test('regional fields and neighbourhoods change only on land and rewind without a trace', async () => {
    const changes = { angles: { stars: [0, 0], ground: [0, 0] }, width: 24_000 } as const;
    const colour =
      (on: boolean, farmed: number) =>
      (plan: Plan): Plan => ({
        ...plan,
        globes: plan.globes.map((globe) => ({
          ...globe,
          countryside: {
            radius: RADIUS,
            strength: 1,
            across: 360,
            row: 82,
            column: 172,
            cells: new Float32Array(512).fill(farmed),
            gone: 0.5,
          },
          ...(on && {
            settlements: {
              east: [0, 1, 0] as const,
              north: [0, 0, 1] as const,
              span: 120_000,
              radius: RADIUS,
              towns: [{ up: [1, 0, 0] as const, reach: 8000, chance: 0.43, weight: 1 }],
            },
          }),
        })),
      });
    // The red earth of pictured is classified as desert. Use neutral soil here.
    const wild = await pixelsOf(changes, colour(false, 0), stripes);
    const farm = await pixelsOf(changes, colour(false, 1), stripes);
    const town = await pixelsOf(changes, colour(true, 1), stripes);
    expect(astray(town, [farm, farm], 8)).toBeGreaterThan(500);
    // A circular survey interrupts the wash inside its boundary. Outside,
    // there must be an appreciable transition, even on a settled frame.
    const around = await pixelsOf(
      changes,
      (p) => {
        const plan = colour(true, 1)(p);
        return {
          ...plan,
          globes: plan.globes.map((g) =>
            g.settlements
              ? {
                  ...g,
                  settlements: { ...g.settlements, reserves: [{ up: [1, 0, 0] as const, halfWidth: 3200 }] },
                }
              : g,
          ),
        };
      },
      stripes,
    );
    let acrossRim = 0;
    for (let i = 0; i < around.length; i++) {
      const a = farm[i] as number,
        b = town[i] as number,
        c = around[i] as number;
      if (Math.min(a, b) + 2 < c && c < Math.max(a, b) - 2) acrossRim++;
    }
    expect(acrossRim).toBeGreaterThan(100);
    const centre = ((DOWN / 2) * ACROSS + ACROSS / 2) * 4;
    expect(around.subarray(centre - 16, centre + 16)).toEqual(farm.subarray(centre - 16, centre + 16));
    expect(astray(farm, [wild, wild], 4)).toBeGreaterThan(500);
    expect((await pixelsOf(changes, colour(false, 0), stripes)).equals(wild)).toBe(true);
    const water = { ...changes, angles: { stars: [0, 0], ground: [65, 0] } } as const;
    // Place both overlays over the water as well. No offset can tint the sea.
    const atSea = (plan: Plan) => {
      const a = (65 * Math.PI) / 180;
      const up = [Math.cos(a), Math.sin(a), 0] as const;
      const east = [-up[1], up[0], 0] as const;
      const changed = colour(true, 1)(plan);
      return {
        ...plan,
        globes: changed.globes.map((g) =>
          g.settlements && g.countryside
            ? {
                ...g,
                countryside: { ...g.countryside, column: 237 },
                settlements: {
                  ...g.settlements,
                  east,
                  towns: g.settlements.towns.map((t) => ({ ...t, up })),
                },
              }
            : g,
        ),
      };
    };
    const open = await pixelsOf(water, (p) => p, pictured);
    expect((await pixelsOf(water, atSea, pictured)).equals(open)).toBe(true);
  });

  test('has nearly the same colours from every side before any tile is here', async () => {
    const sides = [
      [0, 0],
      [90, 0],
      [180, 0],
      [-90, 0],
      [0, 90],
      [0, -90],
      [40, 35],
    ] as const;
    for (const ground of sides) {
      const view = { angles: { stars: [0, 0], ground }, width: 3 * RADIUS } as const;
      const [late, whole] = [await pixelsOf(view, withoutTiles), await pixelsOf(view, (plan) => plan)];
      expect(astray(late, [whole, whole], 6), `${ground}`).toBe(0);
      // Without it the globe is a ball of ice.
      const icy = await pixelsOf(view, (plan) => withoutCoarse(withoutTiles(plan)));
      expect(astray(icy, [whole, whole], 40), `${ground}`).toBeGreaterThan(5000);
    }
  });

  test('has its land and its water where they are before any tile is here', async () => {
    for (const ground of [
      [0, 0],
      [25, -15],
    ] as const) {
      const view = { angles: { stars: [0, 0], ground }, width: 3 * RADIUS } as const;
      const [late, whole] = [
        await pixelsOf(view, withoutTiles, pictured),
        await pixelsOf(view, (plan) => plan, pictured),
      ];
      // The shore is told to a few hundredths of the radius, which is a pixel or two.
      expect(astray(late, [whole, whole], 12), `${ground}`).toBeLessThan(120);
      const wet = await pixelsOf(view, (plan) => withoutCoarse(withoutTiles(plan)), pictured);
      expect(astray(wet, [whole, whole], 40), `${ground}`).toBeGreaterThan(1000);
    }
  });

  test('has no trace of its land on the other side, however small it is', async () => {
    const seen = async (from: readonly [number, number]) => {
      const view = { angles: { stars: from, ground: from }, width: 60 * RADIUS };
      const late = await pixelsOf(view, withoutTiles, pictured);
      const wet = await pixelsOf(view, (plan) => withoutCoarse(withoutTiles(plan)), pictured);
      return astray(late, [wet, wet], 2);
    };
    expect(await seen([180, 0])).toBe(0);
    // On this side it shows, though the whole globe is five pixels across.
    expect(await seen([0, 0])).toBeGreaterThan(5);
  });

  test('changes where it is as its tiles come out, and nothing on it slides', async () => {
    // So close by, the ice has cracks finer than either picture. They begin at another size on each.
    const view = { angles: { stars: [0, 0], ground: [0, 0] }, width: 0.4 * RADIUS } as const;
    const out = (pictured: number) => {
      return pixelsOf(view, (plan) => ({
        ...plan,
        globes: plan.globes.map((globe) => ({ ...globe, pictured })),
      }));
    };
    const [first, half, last] = [await out(0), await out(0.5), await out(1)];
    expect(astray(first, [last, last], 4)).toBeGreaterThan(5000);
    expect(astray(half, [first, last], 2)).toBeLessThan(200);
  });

  test('comes in over the look of the globe as far as its date says', async () => {
    const view = { angles: { stars: [0, 0], ground: [0, 0] }, width: 3 * RADIUS } as const;
    const come = (share: number) => pixelsOf(view, (plan) => withCoarse(withoutTiles(plan), share));
    const icy = await pixelsOf(view, (plan) => withoutCoarse(withoutTiles(plan)));
    const [first, half, last] = [await come(0.001), await come(0.5), await come(1)];
    expect(astray(first, [icy, icy], 3)).toBeLessThan(20);
    expect(astray(half, [icy, last], 4)).toBeLessThan(300);
    expect(Math.min(astray(half, [icy, icy], 10), astray(half, [last, last], 10))).toBeGreaterThan(5000);
  });
});
