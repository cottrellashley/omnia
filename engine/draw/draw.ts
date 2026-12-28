import type { Chip } from '../gpu/chip.ts';
import { fixPasses } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { bakeHills } from '../shared/hills.ts';
import { buildLight } from '../shared/light.ts';
import { LIGHT_FORMAT, makeSharedPicture, type Size } from '../shared/picture.ts';
import { buildSpace } from '../stages/space/space.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';

/* A plan goes in, and a picture comes out. */

export interface Drawing {
  /** Where the grids that plans name are put. */
  readonly grids: GridPools;
  /** Draws a plan on a texture, such as the one that a canvas is about to show. */
  draw(plan: Plan, held: GridsHeld, screen: GPUTexture): void;
}

/** What a drawing is built for. */
export interface Built {
  /** For how many grids there is room: those of tiles, and coarse looks. */
  readonly grids: { readonly tiles: number; readonly looks: number };
  /** The format of the textures that it draws on. */
  readonly format: GPUTextureFormat;
  /** The size that the first picture will have. For one of another size the inner pictures are made anew. */
  readonly first: Size;
  /** How much smaller things get with their distance. The brain counts on 0 until change 0014. */
  readonly perspective?: number;
  readonly style?: Style;
  /** Told how long each pass took on the chip, where that can be timed. */
  readonly tell?: (times: PictureTimes) => void;
}

/** Builds all that draws, once for each chip. */
export async function buildDrawing(chip: Chip, built: Built): Promise<Drawing> {
  const { format, first, perspective = 0, style = NATURAL, tell = () => {} } = built;
  const grids = makeGridPools(chip, built.grids);
  const sights = makeBufferPool(chip, 'sight', {
    slots: 1,
    bytes: SIGHT_BYTES,
    usage: GPUBufferUsage.UNIFORM,
  });
  let picture = makeSharedPicture(chip, roomFor(first));
  let drawn: readonly [number, number] = [first.width, first.height];

  const [surface, light, space, finish] = await Promise.all([
    bakeHills(chip).then((bricks) => buildSurface(chip, sights.at(0), grids, bricks)),
    buildLight(chip, sights.at(0), () => drawn),
    buildSpace(chip, sights.at(0), LIGHT_FORMAT),
    buildFinish(chip, format),
  ]);
  const later = [light, space, finish];
  for (const pass of later) pass.over(picture);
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
      light.pass,
      ...space.passes,
      finish.pass,
    ],
    tell,
  );

  /** Makes the inner pictures anew where one of this size does not fit into them, or leaves most of them empty. */
  function makeRoomFor(size: Size): void {
    const [room, has] = [roomFor(size), picture.room];
    const fits = room.width <= has.width && room.height <= has.height;
    if (fits && has.width * has.height <= 2 * room.width * room.height) return;
    picture.giveBack();
    picture = makeSharedPicture(chip, room);
    for (const pass of later) pass.over(picture);
  }

  return {
    grids,
    draw(plan, held, screen) {
      const { across, down } = plan.window.quality;
      makeRoomFor({ width: across, height: down });
      drawn = [across, down];
      const sight = sightOf(plan, drawn, perspective);
      sights.write(0, numbersOf(sight));
      surface.take(plan, sight, held);
      light.take(plan, (2 * sight.reach[1]) / down);
      space.take(plan, sight);
      finish.take(style, drawn, [screen.width, screen.height]);
      drawPicture(screen);
    },
  };
}

/** Room is made in steps of so many pixels, so that a window whose edge is dragged needs no new pictures all the time. */
const STEP = 64;

function roomFor({ width, height }: Size): Size {
  return { width: Math.ceil(width / STEP) * STEP, height: Math.ceil(height / STEP) * STEP };
}
