import type { Chip } from '../gpu/chip.ts';
import { type DrawPass, fixPasses } from '../gpu/passes.ts';
import { type BufferPool, makeBufferPool } from '../gpu/pools.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import { TABLE_BYTES, type TablesHeld } from '../plan/lives.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { bakeHills } from '../shared/hills.ts';
import { buildLight } from '../shared/light.ts';
import { LIGHT_FORMAT, makeSharedPicture, type Size, shownAs } from '../shared/picture.ts';
import { SkyMap } from '../shared/sky.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';
import { buildSystem } from '../stages/system/system.ts';

/* A plan goes in, and a picture comes out. */

export interface Drawing {
  readonly pools: Pools;
  /** Draws a plan on a texture, such as the one that a canvas is about to show. */
  draw(plan: Plan, held: Held, screen: GPUTexture): void;
  /** Whether the last picture had all that its looks are made of. Until that has come it lacks something, such as clouds. */
  readonly isWhole: boolean;
  /** Whether the same plan would make another picture by now, because more of that is here. */
  readonly hasMore: boolean;
  /** Waits for all that the last picture lacked. The next one has it at once. */
  whole(): Promise<void>;
}

/** Where the pages that plans name are put on the chip. */
export interface Pools extends GridPools {
  /** The tables of what stands on the ground. A shader is given all of them as one list of stays. */
  readonly stays: BufferPool;
}

/** Which slot of those pools each of them stands in. */
export interface Held extends GridsHeld, TablesHeld {}

/** What a drawing is built for. */
export interface Built {
  /** For how many there is room in each pool. */
  readonly slots: Readonly<Record<keyof Pools, number>>;
  /** The format of the textures that it draws on. They have to allow a view of `shownAs` this format. */
  readonly format: GPUTextureFormat;
  /** The size that the first picture will have. For one of another size the inner pictures are made anew. */
  readonly first: Size;
  readonly style?: Style;
  /** The names of the looks that the ground can have. Every other one shows as the plain one. Without this, all are there. */
  readonly looks?: readonly string[];
  /** Told how long each pass took on the chip, where that can be timed. */
  readonly tell?: (times: PictureTimes) => void;
}

/** Builds all that draws, once for each chip. */
export async function buildDrawing(chip: Chip, built: Built): Promise<Drawing> {
  const { slots, format, first, style = NATURAL, looks, tell = () => {} } = built;
  const pools: Pools = {
    ...makeGridPools(chip, slots),
    stays: makeBufferPool(chip, 'what stands on the ground', {
      slots: slots.stays,
      bytes: TABLE_BYTES,
      usage: GPUBufferUsage.STORAGE,
    }),
  };
  // How the inner picture sees, and how the screen does, which may have more pixels.
  const sights = makeBufferPool(chip, 'sight', {
    slots: 2,
    bytes: SIGHT_BYTES,
    usage: GPUBufferUsage.UNIFORM,
  });
  const sky = new SkyMap(chip);
  let picture = makeSharedPicture(chip, roomFor(first));
  let drawn: readonly [number, number] = [first.width, first.height];

  const [surface, light, system, finish] = await Promise.all([
    bakeHills(chip).then((bricks) =>
      buildSurface(chip, sights.at(0), pools, { bricks, sky: sky.map }, looks),
    ),
    buildLight(chip, sights.at(0), () => drawn),
    buildSystem(chip, {
      below: sights.at(0),
      screen: sights.at(1),
      light: LIGHT_FORMAT,
      shown: shownAs(format),
    }),
    buildFinish(chip, shownAs(format)),
  ]);
  /** Tells everything that reads the inner pictures which ones those are. */
  function readFrom(): void {
    for (const pass of [light, finish]) pass.over(picture);
    system.over(picture.depths);
  }
  readFrom();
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
      withMore(light.pass, system.glare),
      withMore(finish.pass, system.lines),
    ],
    tell,
    shownAs(format),
  );

  /** Makes the inner pictures anew where one of this size does not fit into them, or leaves most of them empty. */
  function makeRoomFor(size: Size): void {
    const [room, has] = [roomFor(size), picture.room];
    const fits = room.width <= has.width && room.height <= has.height;
    if (fits && has.width * has.height <= 2 * room.width * room.height) return;
    picture.giveBack();
    picture = makeSharedPicture(chip, room);
    readFrom();
  }

  return {
    pools,
    get isWhole() {
      return sky.isWhole;
    },
    get hasMore() {
      return sky.hasMore;
    },
    whole: () => sky.whole(),
    draw(plan, held, screen) {
      const { across, down } = plan.window.quality;
      makeRoomFor({ width: across, height: down });
      drawn = [across, down];
      const sight = sightOf(plan, drawn);
      const onScreen = sightOf(plan, [screen.width, screen.height]);
      sights.write(0, numbersOf(sight));
      sights.write(1, numbersOf(onScreen));
      if (surface.take(plan, sight, held, sky.next())) sky.want();
      light.take(plan);
      system.take(plan, onScreen);
      finish.take(style, drawn, [screen.width, screen.height], sight.drawn);
      drawPicture(screen);
    },
  };
}

/** A pass that draws something more on the same picture. That takes less than a pass of its own. */
function withMore(pass: DrawPass, more: DrawPass['draw']): DrawPass {
  return {
    ...pass,
    draw(encoder) {
      pass.draw(encoder);
      more(encoder);
    },
  };
}

/** Room is made in steps of so many pixels, so that a window whose edge is dragged needs no new pictures all the time. */
const STEP = 64;

function roomFor({ width, height }: Size): Size {
  return { width: Math.ceil(width / STEP) * STEP, height: Math.ceil(height / STEP) * STEP };
}
