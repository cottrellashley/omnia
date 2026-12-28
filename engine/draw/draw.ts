import type { Chip } from '../gpu/chip.ts';
import { fixPasses } from '../gpu/passes.ts';
import { makeBufferPool, makeInnerPicture } from '../gpu/pools.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { bakeHills } from '../shared/hills.ts';
import { buildLight } from '../shared/light.ts';
import { makeSharedPicture, type Size } from '../shared/picture.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';

/* A plan goes in, and a picture comes out. */

/** For so many grids of tiles, and so many coarse looks, there is room. */
const GRIDS = { tiles: 1024, looks: 4096 } as const;

export interface Drawing {
  /** Where the grids that plans name are put. */
  readonly grids: GridPools;
  /** Draws a plan on a texture, such as the one that a canvas is about to show. */
  draw(plan: Plan, held: GridsHeld, screen: GPUTexture): void;
}

/** Builds all that draws, once, for pictures of up to this size. */
export async function buildDrawing(
  chip: Chip,
  largest: Size,
  format: GPUTextureFormat,
  { perspective, style }: { readonly perspective: number; readonly style: Style } = {
    perspective: 0,
    style: NATURAL,
  },
  tell: (times: PictureTimes) => void = () => {},
): Promise<Drawing> {
  const grids = makeGridPools(chip, GRIDS);
  const sights = makeBufferPool(chip, 'sight', {
    slots: 1,
    bytes: SIGHT_BYTES,
    usage: GPUBufferUsage.UNIFORM,
  });
  const picture = makeSharedPicture(chip, largest);
  const light = makeInnerPicture(chip, 'light', { ...largest, format: 'rgba16float' });
  const view = light.createView();
  let drawn: readonly [number, number] = [largest.width, largest.height];

  const [surface, lit, finish] = await Promise.all([
    bakeHills(chip).then((bricks) => buildSurface(chip, sights.at(0), grids, bricks)),
    buildLight(chip, sights.at(0), picture, { view, format: light.format }, () => drawn),
    buildFinish(chip, picture, view, format),
  ]);
  const drawPicture = fixPasses(
    chip,
    [
      {
        name: 'surfaces',
        onto: () => picture.onto,
        draw(pass) {
          pass.setViewport(0, 0, ...drawn, 0, 1);
          surface.draw(pass);
        },
      },
      lit.pass,
      finish.pass,
    ],
    tell,
  );
  return {
    grids,
    draw(plan, held, screen) {
      const { across, down } = plan.window.quality;
      drawn = [Math.min(across, largest.width), Math.min(down, largest.height)];
      const sight = sightOf(plan, drawn, perspective);
      sights.write(0, numbersOf(sight));
      surface.take(plan, sight, held);
      lit.take(plan, (2 * sight.reach[1]) / drawn[1]);
      finish.take(style, drawn, [screen.width, screen.height]);
      drawPicture(screen);
    },
  };
}
