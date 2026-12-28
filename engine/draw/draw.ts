import type { Chip } from '../gpu/chip.ts';
import { fixPasses } from '../gpu/passes.ts';
import { type BufferPool, makeBufferPool, type TexturePool } from '../gpu/pools.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import type { HeightsOnChip } from '../plan/land.ts';
import { TABLE_BYTES, type TablesHeld } from '../plan/lives.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { bakeHills } from '../shared/hills.ts';
import { buildInk } from '../shared/ink.ts';
import { buildLight } from '../shared/light.ts';
import { makeSharedPicture, type Size } from '../shared/picture.ts';
import { buildShade, type Casts } from '../shared/shade.ts';
import { buildGround } from '../stages/ground/buildings.ts';
import { buildCover, type CoverHeld } from '../stages/ground/cover.ts';
import { type BuildingPools, type FacesHeld, makeBuildingPools } from '../stages/ground/faces.ts';
import { buildLand, makeHeightsPool } from '../stages/ground/land.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';

/* A plan goes in, and a picture comes out. */

export interface Drawing {
  readonly pools: Pools;
  /** Draws a plan on a texture, such as the one that a canvas is about to show. */
  draw(plan: Plan, held: Held, screen: GPUTexture): void;
}

/** Where the pages that plans name are put on the chip. */
export interface Pools extends GridPools, BuildingPools {
  /** The heights of the ground. */
  readonly heights: TexturePool;
  /** The tables of what stands on the ground. A shader is given all of them as one list of stays. */
  readonly stays: BufferPool;
}

/** Which slot of those pools each of them stands in. */
export interface Held extends GridsHeld, HeightsOnChip, TablesHeld, FacesHeld, CoverHeld {}

/** What a drawing is built for. */
export interface Built {
  /** For how many there is room in each pool. The faces of a page have the slot that its table has. */
  readonly slots: Readonly<Record<'tiles' | 'looks' | 'heights' | 'stays', number>>;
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
  const { slots, format, first, perspective = 0, style = NATURAL, tell = () => {} } = built;
  const pools: Pools = {
    ...makeGridPools(chip, slots),
    heights: makeHeightsPool(chip, slots.heights),
    stays: makeBufferPool(chip, 'what stands on the ground', {
      slots: slots.stays,
      bytes: TABLE_BYTES,
      usage: GPUBufferUsage.STORAGE,
    }),
    ...makeBuildingPools(chip, slots.stays),
  };
  const sights = makeBufferPool(chip, 'sight', {
    slots: 1,
    bytes: SIGHT_BYTES,
    usage: GPUBufferUsage.UNIFORM,
  });
  let picture = makeSharedPicture(chip, roomFor(first));
  let drawn: readonly [number, number] = [first.width, first.height];

  const bricks = bakeHills(chip);
  // Whatever throws shadows joins this list once it is built.
  const casts: Casts[] = [];
  const shade = buildShade(chip, casts, drawn);
  const [surface, cover, land, ground, light, ink, finish] = await Promise.all([
    bricks.then((made) => buildSurface(chip, sights.at(0), pools, made)),
    bricks.then((made) => buildCover(chip, sights.at(0), pools, made, slots.stays)),
    buildLand(chip, sights.at(0), pools.heights),
    bricks.then((made) => buildGround(chip, sights.at(0), pools, slots.stays, shade.numbers, made)),
    buildLight(chip, sights.at(0), shade, () => drawn),
    buildInk(chip, sights.at(0)),
    buildFinish(chip, format),
  ]);
  casts.push(ground);
  const later = [light, ink, finish];
  for (const pass of later) pass.over(picture);
  cover.makeRoomFor(picture.room);
  land.over(cover);
  const drawPicture = fixPasses(
    chip,
    [
      cover.pass,
      shade.pass,
      {
        name: 'surfaces',
        onto: () => picture.onto,
        draw(pass) {
          pass.setViewport(0, 0, ...drawn, 0, 1);
          ground.draw(pass);
          land.draw(pass);
          surface.draw(pass);
        },
      },
      light.pass,
      ink.pass,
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
    cover.makeRoomFor(room);
    land.over(cover);
  }

  return {
    pools,
    draw(plan, held, screen) {
      const { across, down } = plan.window.quality;
      makeRoomFor({ width: across, height: down });
      drawn = [across, down];
      const sight = sightOf(plan, drawn, perspective);
      sights.write(0, numbersOf(sight));
      surface.take(plan, sight, held);
      cover.take(plan, held, drawn);
      land.take(plan, held);
      ground.take(plan, held);
      if (shade.take(plan, sight)) light.over(picture);
      light.take(plan, (2 * sight.reach[1]) / down);
      ink.take(plan, sight);
      finish.take(style, drawn, [screen.width, screen.height], sight.drawn);
      drawPicture(screen);
    },
  };
}

/** Room is made in steps of so many pixels, so that a window whose edge is dragged needs no new pictures all the time. */
const STEP = 64;

function roomFor({ width, height }: Size): Size {
  return { width: Math.ceil(width / STEP) * STEP, height: Math.ceil(height / STEP) * STEP };
}
