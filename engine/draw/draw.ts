import type { Chip } from '../gpu/chip.ts';
import { type DrawPass, fixPasses, type Pass } from '../gpu/passes.ts';
import { type BufferPool, makeBufferPool, type TexturePool } from '../gpu/pools.ts';
import { keptWhileNeeded } from '../gpu/spare.ts';
import type { PictureTimes } from '../gpu/timers.ts';
import { nearestOver, numbersOf, SIGHT_BYTES, sightOf } from '../plan/eye.ts';
import { type HeightsOnChip, isCoverLate, RimNumbers, tonedIn } from '../plan/land.ts';
import { TABLE_BYTES, type TablesHeld } from '../plan/lives.ts';
import type { Plan } from '../plan/plan.ts';
import { buildFinish, NATURAL, type Style } from '../shared/finish.ts';
import { makeHills } from '../shared/hills.ts';
import { buildInk, type InkPass } from '../shared/ink.ts';
import { buildLight } from '../shared/light.ts';
import { holdPaint } from '../shared/paint.ts';
import { LIGHT_FORMAT, makeSharedPicture, type Size, shownAs } from '../shared/picture.ts';
import { makePrints, type Prints } from '../shared/prints.ts';
import { buildRings, type RingsDrawn } from '../shared/rings.ts';
import { buildShade, type Casts } from '../shared/shade.ts';
import { buildFit, type FitPass } from '../shared/shade-fit.ts';
import { SkyMap } from '../shared/sky.ts';
import { holdTheme, type Painted, seenIn } from '../shared/theme.ts';
import { holdWinter } from '../shared/winter.ts';
import { buildGround, type GroundStage } from '../stages/ground/buildings.ts';
import {
  buildCover,
  type CoverHeld,
  type CoverStage,
  LOOKS_BUILT_LATE,
  withCover,
} from '../stages/ground/cover.ts';
import { buildCrowds, type CrowdsHeld, type CrowdsStage } from '../stages/ground/crowds.ts';
import { type BuildingPools, type FacesHeld, makeBuildingPools } from '../stages/ground/faces.ts';
import { buildLand, type LandStage, makeHeightsPool } from '../stages/ground/land.ts';
import { makeStanding } from '../stages/ground/standing.ts';
import { buildTone, type ToneStage } from '../stages/ground/tone.ts';
import type { CataloguesHeld } from '../stages/space/listed.ts';
import { buildSpace, type SpaceStage } from '../stages/space/space.ts';
import { buildSpecimenStage, type SpecimenStage, type SpecimensHeld } from '../stages/specimen/stage.ts';
import { type ElevationSource, makeElevation } from '../stages/surface/elevation.ts';
import { type GridPools, type GridsHeld, makeGridPools } from '../stages/surface/grids.ts';
import { buildSurface } from '../stages/surface/surface.ts';
import { buildSystem } from '../stages/system/system.ts';
import {
  asksForAllLooks,
  asksForCrowds,
  asksForEjecta,
  asksForGround,
  asksForNear,
  asksForPaint,
  asksForRings,
  asksForSpace,
  asksForThrough,
  asksForWalls,
} from './asks.ts';
import { Behind, type Part } from './behind.ts';
import { type Loops, loopsIn } from './loops.ts';

/* A plan goes in, and a picture comes out. */

export interface Drawing {
  readonly pools: Pools;
  /**
   * Draws a plan on a texture, such as the one that a canvas is about to show. A picture that `follows` another one, while
   * something moves, may take from there what is soft and changes slowly.
   */
  draw(plan: Plan, held: Held, screen: GPUTexture, painted?: Painted, follows?: boolean): void;
  /** Whether the last picture did so. Drawn anew by itself, the same plan has all of it at its sharpest. */
  readonly leansBack: boolean;
  /** Whether all is built that a plan asks for. What is not is missing from its picture. */
  canDraw(plan: Plan): boolean;
  /** Whether all is built that the themes of the last picture ask for. Until then their own colours are missing. */
  readonly canPaint: boolean;
  /** How the last picture goes on moving on the beat, or nothing where all of it stands still. */
  readonly loops: Loops | undefined;
  /**
   * Builds what draws this sample of matter, where nobody has begun to. Few pictures come to a sample. So the first one does
   * not wait for that, and it is begun as soon as the page of the sample is held.
   */
  prepareForSample(...sample: Parameters<SpecimenStage['prepare']>): Promise<void>;
  /** Told that a ground close by may soon be seen. The large pictures for it are then made one by one, before it comes. */
  prepareForGround(): void;
  /** Whether the last picture had all that its looks are made of. Until that has come it lacks something, such as clouds. */
  readonly isWhole: boolean;
  /** Some terrain is falling back to coarser data between attempts to load it. */
  readonly terrainDegraded?: boolean;
  /** Whether the same plan would make another picture by now, because more of that is here. */
  readonly hasMore: boolean;
  /**
   * Waits until all is built but what draws samples or is rare, and for all that the last picture lacked. The next one has it
   * at once.
   */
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
    CataloguesHeld,
    SpecimensHeld {}

/** What a drawing is built for. */
export interface Built {
  readonly terrain?: ElevationSource;
  /** For how many there is room in each pool. */
  readonly slots: Readonly<Record<'tiles' | 'looks' | 'pictures' | 'climates' | 'heights' | 'stays', number>>;
  /** The format of the textures that it draws on. They have to allow a view of `shownAs` this format. */
  readonly format: GPUTextureFormat;
  /** The size that the first picture will have. For one of another size the inner pictures are made anew. */
  readonly first: Size;
  readonly style?: Style;
  /** The names of the looks that the ground can have. Every other one shows as the plain one. Without this, all are there. */
  readonly looks?: readonly string[];
  /** Told how long each pass took on the chip, where that can be timed. */
  readonly tell?: (times: PictureTimes) => void;
  /** Given each piece of work that goes on behind the pictures, to hear of a fault in it. */
  readonly watch?: (work: Promise<void>) => void;
}

/**
 * Builds what draws a globe and its light, once for each chip. A machine that has never seen the shaders takes some seconds
 * for all of them. So all others are built behind the pictures: first what a picture lacks, and then the rest.
 */
export async function buildDrawing(chip: Chip, built: Built): Promise<Drawing> {
  const { slots, format, first, style = NATURAL, looks, tell = () => {}, watch = () => {} } = built;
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
  const elevation = makeElevation(chip, built.terrain);
  const needsUnder = (plan: Plan) =>
    asksForThrough(plan) ||
    (!!built.terrain && plan.lands.some((l) => l.on === built.terrain?.thing && l.of === l.on));
  const sky = new SkyMap(chip);
  let picture = makeSharedPicture(chip, roomFor(first));
  let drawn: readonly [number, number] = [first.width, first.height];

  const { bricks, baked } = makeHills(chip);
  const [hills] = bricks;
  if (!hills) throw new Error('The brick of soft hills is missing.');
  // Whatever throws shadows joins this list once it is built.
  const casts: Casts[] = [];
  const shade = buildShade(chip, casts);
  const standing = makeStanding(chip, pools.faces, slots.stays);
  const grounds = new RimNumbers();
  const { bytes } = grounds.rows;
  // As they are, and as if the cover of each were late, so that its ball lies under all of it.
  const rims = makeBufferPool(chip, 'pieces of ground', { slots: 2, bytes, usage: GPUBufferUsage.STORAGE });
  const [themes, paint, winter] = [holdTheme(chip), holdPaint(chip), holdWinter(chip)];
  const [surface, light, system, finish] = await Promise.all([
    buildSurface(
      chip,
      sights.at(0),
      pools,
      { bricks, sky: sky.map, rims: rims.at(0), rimsUnderAll: rims.at(1) },
      elevation.entries,
      looks,
      { survey: !!built.terrain?.survey, ages: !!built.terrain?.ages },
    ),
    buildLight(chip, sights.at(0), shade, { theme: themes, paint, winter, brick: hills }, () => drawn),
    buildSystem(chip, {
      below: sights.at(0),
      screen: sights.at(1),
      light: LIGHT_FORMAT,
      shown: shownAs(format),
    }),
    buildFinish(chip, shownAs(format)),
    baked,
  ]);
  let space: SpaceStage | undefined;
  let overSpace: readonly Pass[] = [];
  let rings: RingsDrawn | undefined;
  /** All that a ground close by is drawn with. */
  let close:
    | {
        readonly cover: CoverStage;
        readonly tone: ToneStage;
        readonly land: LandStage;
        readonly ground: GroundStage;
        readonly fit: FitPass;
        readonly ink: InkPass;
      }
    | undefined;
  /** Whether a ball can be drawn that shows through what covers its ground. */
  let canShowThrough = false;
  let canPaintAll = false;
  let crowds: CrowdsStage | undefined;
  let samples: SpecimenStage | undefined;
  let forSamples: Promise<SpecimenStage> | undefined;
  let loops: Loops | undefined;
  /** Tells everything that reads the inner pictures which ones those are. */
  function readFrom(): void {
    for (const pass of [light, space, rings, finish, samples]) pass?.over(picture);
    system.over(picture.depths);
    if (isCoverHere) layOver();
  }
  function layOver(): void {
    if (!close) return;
    const { cover, tone, land, ground, fit, ink } = close;
    cover.makeRoomFor(picture.room);
    const { colours, rest, lamps } = cover;
    for (const stage of [land, ground]) stage.over({ colours, rest, lamps, tone: tone.tone });
    for (const stage of [tone, crowds]) stage?.over(cover);
    for (const pass of [fit, ink]) pass.over(picture);
  }
  /** The pictures of the cover are large, and only a ground close by needs them. */
  const isCoverKept = keptWhileNeeded();
  let isCoverHere = false;
  /** Whether a ground close by may soon be seen, though this picture has none. */
  let isGroundNear = false;
  function keepCover({ lands, stays }: Plan): void {
    const isNeeded = lands.length + stays.length > 0;
    if (!isCoverKept(isNeeded || isGroundNear)) {
      close?.cover.giveBack();
      isCoverHere = false;
    } else if (!isCoverHere && (isNeeded || close?.cover.makeMoreRoomFor(picture.room) === false)) {
      isCoverHere = true;
      layOver();
    }
  }
  readFrom();
  /** Builds what a ground close by is drawn with. Whoever asks a second time waits for the same. */
  let groundOnItsWay: Promise<void> | undefined;
  function bringGround(): Promise<void> {
    groundOnItsWay ??= buildForGround();
    return groundOnItsWay;
  }
  async function buildForGround(): Promise<void> {
    const covering = { stays: pools.stays, rims: rims.at(0), winter: winter.numbers };
    const [cover, tone, land, ground, fit, ink] = await Promise.all([
      buildCover(chip, sights.at(0), covering, standing, bricks, slots.stays, surface.lay, elevation.entries),
      buildTone(chip, sights.at(0), rims.at(0), surface.layWhole),
      buildLand(chip, sights.at(0), pools.heights),
      buildGround(chip, sights.at(0), pools, standing, shade.numbers, bricks, style.pens, elevation.entries),
      buildFit(chip, sights.at(0), shade),
      buildInk(chip, sights.at(0)),
      surface.more.under(),
      light.more.built(),
    ]);
    casts.push(ground);
    close = { cover, tone, land, ground, fit, ink };
  }
  /** What natural ground is made of. It is laid down once the first such ground comes near. */
  let patterns: Promise<Prints> | undefined;
  const behind = new Behind(
    [
      { isIn: asksForNear, build: surface.more.close },
      {
        isIn: asksForSpace,
        async build() {
          const stage = await buildSpace(chip, sights.at(0), LIGHT_FORMAT);
          stage.over(picture);
          space = stage;
          overSpace = [...stage.passes, withMore(stage.pass, overLight)];
        },
      },
      {
        isIn: asksForRings,
        async build() {
          const stage = await buildRings(chip, sights.at(0));
          stage.over(picture);
          rings = stage;
        },
      },
      {
        isIn: asksForEjecta,
        isRare: true,
        async build() {
          await system.buildEjecta();
          // A resize can have replaced the depth texture while the pipeline was being prepared.
          system.over(picture.depths);
        },
      },
      { isIn: asksForGround, build: bringGround },
      {
        isIn: (plan) => needsUnder(plan) || tonedIn(plan) > 0,
        async build() {
          await surface.more.laid();
          canShowThrough = true;
        },
      },
      {
        isIn: asksForCrowds,
        async build() {
          const stage = await buildCrowds(
            chip,
            sights.at(0),
            pools,
            standing,
            shade.numbers,
            elevation.entries,
          );
          if (isCoverHere && close) stage.over(close.cover);
          casts.push(stage);
          crowds = stage;
        },
      },
      {
        isIn: asksForWalls,
        async build() {
          await bringGround();
          await close?.ground.walls();
        },
      },
      {
        isIn: (plan) => themes.asksForMore && asksForPaint(plan),
        async build() {
          await Promise.all([light.more.themed(), finish.soft()]);
          canPaintAll = true;
        },
      },
      {
        // Only the pages say which plants stand on a ground, and not the plan. So the stage tells it of what it was last given.
        isIn: () => crowds?.lacksCrowns === true,
        isRare: true,
        build: async () => crowds?.paintAll(),
      },
      ...LOOKS_BUILT_LATE.map((look): Part => {
        return {
          // Only the pages say what lies on a ground, and not the plan. So the stage tells it of what it was last given.
          isIn: () => close?.cover.lateLooks.has(look) === true,
          isRare: true,
          async build() {
            patterns ??= makePrints(chip);
            await close?.cover.buildLate(look, await patterns);
          },
        };
      }),
      { isIn: asksForAllLooks, build: surface.more.whole },
      { isIn: () => false, build: light.more.quicker },
      { isIn: () => false, build: surface.more.quicker },
      // Few pictures come to a sample of matter. But whoever comes to one is on the way, and would see the pictures stand. A
      // software chip takes half a minute for it, in which it draws hardly anything else. There a sample has to come first.
      ...(chip.about.isSoftware
        ? []
        : [{ isIn: () => false, build: async () => void (await stageOfSamples()) }]),
    ],
    watch,
  );
  /** Rings lie before the stars, and the glare of a lamp lies over both. So they come with the last pass that adds light. */
  function overLight(pass: GPURenderPassEncoder): void {
    rings?.draw(pass);
    system.glare(pass);
  }
  const drawPicture = fixPasses(
    chip,
    [
      {
        name: 'cover',
        passes: () => (close ? [close.cover.under, close.cover.pass, ...close.tone.passes] : []),
      },
      { name: 'who is there', passes: () => (crowds && close ? crowds.before : []) },
      {
        name: 'surfaces',
        onto: () => picture.onto,
        draw(pass) {
          pass.setViewport(0, 0, ...drawn, 0, 1);
          close?.ground.draw(pass);
          crowds?.draw(pass);
          close?.land.draw(pass);
          surface.draw(pass);
        },
      },
      // The lamp gets its picture after the eye, because its pixels are laid over what the eye sees.
      { name: 'room for the shadows', passes: () => (close ? [close.fit.pass] : []) },
      shade.pass,
      withMore(light.pass, (pass) => {
        if (!space?.pass.isNeeded?.()) overLight(pass);
      }),
      ...SPACE.map((name) => ({ name, passes: () => overSpace.filter((pass) => pass.name === name) })),
      { name: 'ink', passes: () => (close ? [close.ink.pass] : []) },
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

  /** What samples are drawn with. Whoever asks a second time waits for the same. */
  function stageOfSamples(): Promise<SpecimenStage> {
    forSamples ??= buildForSamples();
    return forSamples;
  }
  async function buildForSamples(): Promise<SpecimenStage> {
    const stage = await buildSpecimenStage(chip, bricks, LIGHT_FORMAT);
    stage.over(picture);
    samples = stage;
    return stage;
  }

  return {
    pools,
    canDraw: (plan) => behind.has(plan) && (!plan.samples || samples?.canDraw(plan.samples) === true),
    async prepareForSample(...sample) {
      await (await stageOfSamples()).prepare(...sample);
    },
    prepareForGround() {
      isGroundNear = true;
    },
    get canPaint() {
      return canPaintAll || !themes.asksForMore;
    },
    get loops() {
      return loops;
    },
    get leansBack() {
      return space?.leansBack === true || close?.cover.isCoarse === true;
    },
    get terrainDegraded() {
      return elevation.degraded;
    },
    get isWhole() {
      return sky.isWhole && !elevation.waiting && !elevation.hasMore;
    },
    get hasMore() {
      return sky.hasMore || elevation.hasMore;
    },
    async whole() {
      await Promise.all([behind.all(), sky.whole()]);
    },
    draw(asked, held, screen, painted = 'ink', follows = false) {
      // Until a ground close by can be drawn, the ball shows in its place.
      const isCovered = close !== undefined && (canShowThrough || !needsUnder(asked));
      const plan = isCovered ? asked : { ...asked, lands: [], stays: [] };
      // A cover that is late has the look of its ball laid under it. Until there is a shader for that, the ball itself shows
      // wherever the cover is missing.
      const reliefUnder = elevation.take(plan, canShowThrough);
      const isLate = canShowThrough && (isCoverLate(plan) || reliefUnder);
      const { across, down } = plan.window.quality;
      makeRoomFor({ width: across, height: down });
      drawn = [across, down];
      const paints = themes.take(painted);
      const sight = withCover(plan, seenIn(painted, sightOf(plan, drawn), plan));
      const onScreen = seenIn(painted, sightOf(plan, [screen.width, screen.height]), plan);
      loops = loopsIn(plan, held, sight);
      if (close) {
        keepCover(plan);
        standing.take(plan, held);
        for (const [slot, isUnderAll] of [isLate, true].entries()) {
          grounds.take(plan, isUnderAll);
          rims.write(slot, grounds.rows.written);
        }
      }
      close?.ground.take(plan, held, drawn);
      crowds?.take(plan, held, { pixels: drawn, lit: sight.lit ?? 0 });
      const highest = Math.max(close?.ground.between?.[1] ?? 0, crowds?.between?.[1] ?? 0);
      const nearest = nearestOver(plan, sight, highest);
      const eye = numbersOf(sight, nearest);
      sights.write(0, eye);
      sights.write(1, numbersOf(onScreen, nearest));
      if (surface.take(plan, sight, held, sky.next(follows), reliefUnder)) sky.want();
      const how = { tall: close?.ground.between, isMoving: follows, isLate };
      close?.cover.take(plan, held, sight, how);
      close?.tone.take(plan);
      close?.land.take(plan, held, isLate);
      if (shade.take(plan, sight, isGroundNear && isCoverHere)) light.over(picture);
      isGroundNear = false;
      close?.fit.take(sight);
      paint.take(plan, sight);
      winter.take(plan);
      light.take(plan, sight.drawn > 0);
      space?.take(plan, held, sight, follows ? plan.window.quality.pictures : undefined, eye);
      rings?.take(plan, sight);
      close?.ink.take(plan, sight, style, paints);
      system.take(plan, onScreen);
      samples?.take(plan, held, { width: across, height: down });
      finish.take(style, sight, onScreen.pixels, paints.focus);
      drawPicture(screen);
      behind.wants(asked);
    },
  };
}

/** The passes of deep space, which are there once that is built. */
const SPACE = ['members laid out', 'glow', 'halos', 'space'] as const;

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
