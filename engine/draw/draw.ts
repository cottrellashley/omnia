import type { Chip } from '../gpu/chip.ts';
import { type DrawPass, fixPasses } from '../gpu/passes.ts';
import { type BufferPool, makeBufferPool, type TexturePool } from '../gpu/pools.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { nearestOver, numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import type { HeightsOnChip } from '../plan/land.ts';
import { TABLE_BYTES, type TablesHeld } from '../plan/lives.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { bakeHills } from '../shared/hills.ts';
import { buildInk } from '../shared/ink.ts';
import { buildLight } from '../shared/light.ts';
import { holdPaint } from '../shared/paint.ts';
import { LIGHT_FORMAT, makeSharedPicture, type Size, shownAs } from '../shared/picture.ts';
import { buildRings } from '../shared/rings.ts';
import { buildShade, type Casts } from '../shared/shade.ts';
import { buildFit } from '../shared/shade-fit.ts';
import { SkyMap } from '../shared/sky.ts';
import { holdTheme, seenIn, type Theme } from '../shared/theme.ts';
import { buildGround } from '../stages/ground/buildings.ts';
import { buildCover, type CoverHeld } from '../stages/ground/cover.ts';
import { buildCrowds, type CrowdsHeld } from '../stages/ground/crowds.ts';
import { type BuildingPools, type FacesHeld, makeBuildingPools } from '../stages/ground/faces.ts';
import { buildLand, makeHeightsPool } from '../stages/ground/land.ts';
import { buildSpace } from '../stages/space/space.ts';
import { buildSpecimenStage, type SpecimenStage, type SpecimensHeld } from '../stages/specimen/stage.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';
import { buildSystem } from '../stages/system/system.ts';
import { type Loops, loopsIn } from './loops.ts';

/* A plan goes in, and a picture comes out. */

export interface Drawing {
  readonly pools: Pools;
  /** Draws a plan on a texture, such as the one that a canvas is about to show. */
  draw(plan: Plan, held: Held, screen: GPUTexture, theme?: Theme): void;
  /** Whether all is built that a plan asks for. What is not is missing from its picture. */
  canDraw(plan: Plan): boolean;
  /** How the last picture goes on moving on the beat, or nothing where all of it stands still. */
  readonly loops: Loops | undefined;
  /**
   * Builds what draws samples of matter, where nobody has begun to. That takes longer than all else, and few pictures come
   * to a sample. So the first picture does not wait for it, and it is begun as soon as the page of a sample is held.
   */
  prepareForSamples(): Promise<void>;
  /** Whether the last picture had all that its looks are made of. Until that has come it lacks something, such as clouds. */
  readonly isWhole: boolean;
  /** Whether the same plan would make another picture by now, because more of that is here. */
  readonly hasMore: boolean;
  /** Waits for all that the last picture lacked. The next one has it at once. */
  whole(): Promise<void>;
}

/** Where the pages that plans name are put on the chip. */
export interface Pools extends GridPools, BuildingPools {
  /** The heights of the ground. */
  readonly heights: TexturePool;
  /** The tables of what stands on the ground. A shader is given all of them as one list of stays. */
  readonly stays: BufferPool;
}

/** What a picture is drawn from: which slot of those pools each page stands in, and what goes to the chip with it alone. */
export interface Held
  extends GridsHeld,
    HeightsOnChip,
    TablesHeld,
    FacesHeld,
    CoverHeld,
    CrowdsHeld,
    SpecimensHeld {}

/** What a drawing is built for. */
export interface Built {
  /** For how many there is room in each pool. The faces of a page have the slot that its table has. */
  readonly slots: Readonly<Record<'tiles' | 'looks' | 'pictures' | 'heights' | 'stays', number>>;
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
    heights: makeHeightsPool(chip, slots.heights),
    stays: makeBufferPool(chip, 'what stands on the ground', {
      slots: slots.stays,
      bytes: TABLE_BYTES,
      usage: GPUBufferUsage.STORAGE,
    }),
    ...makeBuildingPools(chip, slots.stays),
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

  const bricks = bakeHills(chip);
  // Whatever throws shadows joins this list once it is built.
  const casts: Casts[] = [];
  const shade = buildShade(chip, casts, drawn);
  const [themes, paint] = [holdTheme(chip), holdPaint(chip)];
  const [surface, cover, land, ground, crowds, fit, light, space, rings, ink, system, finish] =
    await Promise.all([
      bricks.then((made) => buildSurface(chip, sights.at(0), pools, { bricks: made, sky: sky.map }, looks)),
      bricks.then((made) => buildCover(chip, sights.at(0), pools, made, slots.stays)),
      buildLand(chip, sights.at(0), pools.heights),
      bricks.then((made) =>
        buildGround(chip, sights.at(0), pools, slots.stays, shade.numbers, made, style.pens),
      ),
      buildCrowds(chip, sights.at(0), pools, slots.stays, shade.numbers),
      buildFit(chip, sights.at(0), shade),
      bricks.then(([brick]) => {
        if (!brick) throw new Error('The brick of soft hills is missing.');
        return buildLight(chip, sights.at(0), shade, { theme: themes, paint, brick }, () => drawn);
      }),
      buildSpace(chip, sights.at(0), LIGHT_FORMAT),
      buildRings(chip, sights.at(0)),
      buildInk(chip, sights.at(0)),
      buildSystem(chip, {
        below: sights.at(0),
        screen: sights.at(1),
        light: LIGHT_FORMAT,
        shown: shownAs(format),
      }),
      buildFinish(chip, shownAs(format)),
    ]);
  casts.push(ground, crowds);
  let samples: SpecimenStage | undefined;
  let prepared: Promise<void> | undefined;
  let loops: Loops | undefined;
  /** Tells everything that reads the inner pictures which ones those are. */
  function readFrom(): void {
    for (const pass of [fit, light, space, rings, ink, finish]) pass.over(picture);
    system.over(picture.depths);
    cover.makeRoomFor(picture.room);
    for (const stage of [land, ground]) stage.over(cover);
    samples?.over(picture);
  }
  readFrom();
  /** Rings lie before the stars, and the glare of a lamp lies over both. So they come with the last pass that adds light. */
  function overLight(pass: GPURenderPassEncoder): void {
    rings.draw(pass);
    system.glare(pass);
  }
  const drawPicture = fixPasses(
    chip,
    [
      withMore(cover.pass, surface.lay),
      {
        name: 'surfaces',
        onto: () => picture.onto,
        draw(pass) {
          pass.setViewport(0, 0, ...drawn, 0, 1);
          ground.draw(pass);
          crowds.draw(pass);
          land.draw(pass);
          surface.draw(pass);
        },
      },
      // The lamp gets its picture after the eye, because its pixels are laid over what the eye sees.
      fit.pass,
      shade.pass,
      withMore(light.pass, (pass) => {
        if (!space.pass.isNeeded?.()) overLight(pass);
      }),
      ...space.passes,
      withMore(space.pass, overLight),
      ink.pass,
      { name: 'samples of matter', passes: () => samples?.passes ?? [] },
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

  async function buildForSamples(): Promise<void> {
    const stage = await buildSpecimenStage(chip, await bricks, LIGHT_FORMAT);
    stage.over(picture);
    samples = stage;
  }

  return {
    pools,
    canDraw: (plan) => plan.samples === undefined || samples !== undefined,
    prepareForSamples() {
      prepared ??= buildForSamples();
      return prepared;
    },
    get loops() {
      return loops;
    },
    get isWhole() {
      return sky.isWhole;
    },
    get hasMore() {
      return sky.hasMore;
    },
    whole: () => sky.whole(),
    draw(plan, held, screen, theme = 'ink') {
      const { across, down } = plan.window.quality;
      makeRoomFor({ width: across, height: down });
      drawn = [across, down];
      const paints = themes.take(theme);
      const sight = seenIn(theme, sightOf(plan, drawn));
      const onScreen = seenIn(theme, sightOf(plan, [screen.width, screen.height]));
      loops = loopsIn(plan, held, sight);
      ground.take(plan, held, drawn);
      crowds.take(plan, held);
      const highest = Math.max(ground.between?.[1] ?? 0, crowds.between?.[1] ?? 0);
      const nearest = nearestOver(plan, sight, highest);
      sights.write(0, numbersOf(sight, nearest));
      sights.write(1, numbersOf(onScreen, nearest));
      if (surface.take(plan, sight, held, sky.next())) sky.want();
      cover.take(plan, held, drawn);
      land.take(plan, held);
      if (shade.take(plan, sight)) light.over(picture);
      fit.take(sight);
      paint.take(plan, sight);
      light.take(plan, sight.drawn > 0);
      space.take(plan, sight);
      rings.take(plan, sight);
      ink.take(plan, sight, style, paints.ink);
      system.take(plan, onScreen);
      samples?.take(plan, held, { width: across, height: down });
      finish.take(style, sight, onScreen.pixels, paints.focus);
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
