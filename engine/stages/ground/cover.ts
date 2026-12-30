import { STEPS_ACROSS } from '../../../contract/lives.ts';
import { LAYERS_A_LEVEL } from '../../../contract/made.ts';
import type { PageName } from '../../../contract/pages.ts';
import { LOOKS_OF_GROUNDS, looksBuiltLate, WINTER_OF_GROUNDS } from '../../../kit/looks/cover.ts';
import { isStreetLamp, sizeOfCrowd } from '../../../kit/looks/crowds.ts';
import { drawnLikeLate, FROZEN, GROUNDS, hasEdge, isOpenWater, isWet } from '../../../kit/looks/grounds.ts';
import {
  BY_DATE,
  CUBE,
  EYE,
  KEPT,
  LAID,
  LIVES,
  LIVING,
  NOISE,
  STRIPES,
  WINTER,
} from '../../../kit/shaders/pieces.ts';
import { BYTES_A_FACE } from '../../../kit/templates/building/chip.ts';
import { BYTES_A_ROW, type LayerOnPage } from '../../../kit/templates/cover/chip.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass } from '../../gpu/passes.ts';
import {
  type BufferPool,
  clearPicture,
  giveBackPicture,
  makeBufferPool,
  makeInnerPicture,
} from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Box, Sight } from '../../plan/eye.ts';
import { coverOver, coverShown, heldByCover, isAnyRising, showsThrough } from '../../plan/land.ts';
import type { Plan, StaysPageSeen } from '../../plan/plan.ts';
import { type HowWhite, howWhite, winterOf } from '../../plan/winter.ts';
import coverCode from './cover.wgsl?raw';
import type { CrowdsHeld } from './crowds.ts';
import { FACES_A_PIECE, type FacesHeld } from './faces.ts';
import { sitePieces } from './sites.ts';
import { onShelf, type Standing } from './standing.ts';

/*
 * The cover of the ground, close by. Streets, parks, piers and water are told as lines. A pass before all others draws them
 * flat into three pictures, from the lowest layer to the highest, and whoever draws the land reads there what lies on it. So
 * the ground costs the same however many lines it is made of, and its heights never cut a street in two.
 *
 * On the way in the ground rises out of the picture from above. While it does, the cover counts in part, and whoever draws
 * the ball lays its look under the rest. So the one goes over into the other, and nothing comes or goes at once. The same
 * holds along the rim of a piece of ground, at any width.
 */

/** Where the cover of a page that is held stands on the chip. */
export interface CoverHeld {
  cover(page: PageName): CoverOnPage | undefined;
}

export interface CoverOnPage {
  /** How many faces stand before its first row on the pieces of the page. */
  readonly behind: number;
  /** From the lowest to the highest. */
  readonly layers: readonly LayerOnPage[];
}

/** The numbers of the looks that `buildLate` brings, each once it is asked for. One of them may stand for several. */
export const LOOKS_BUILT_LATE: readonly number[] = [
  ...new Set(GROUNDS.flatMap((_, look) => drawnLikeLate(look) ?? [])),
];

/** The patterns that natural ground is made of. */
export interface Printed {
  readonly prints: GPUTexture;
  readonly plates: GPUTexture;
}

/** The size of a picture in pixels. */
interface Size {
  readonly width: number;
  readonly height: number;
}

export interface CoverStage {
  /** Draws the cover, and lays the balls under it that show through. */
  readonly pass: DrawPass;
  /** While something moves, this comes before that pass, and works out those balls with a quarter of the pixels. */
  readonly under: DrawPass;
  /**
   * Takes in the cover of a plan, for a picture that sees like this. It is drawn until the next plan comes.
   *
   * `tall` is how far the lowest and the highest buildings lie over the ground in the middle of the picture, in widths. While
   * any of those come up, they ask for the cover at their feet. They ask for the light there too, as soon as any of the
   * lamps are lit. `isMoving` is for a picture that others follow at once, so nobody looks at it for long. With `isLate` the
   * balls are laid under all of the cover, and not only where it goes over into them.
   */
  take(
    plan: Plan,
    held: FacesHeld & CoverHeld & CrowdsHeld,
    sight: Sight,
    how?: {
      readonly tall?: readonly [low: number, high: number] | undefined;
      readonly isMoving?: boolean;
      readonly isLate?: boolean;
    },
  ): void;
  /** Whether the balls under the cover were worked out with fewer pixels. A view at rest has to be drawn anew then. */
  readonly isCoarse: boolean;
  /** Those of `LOOKS_BUILT_LATE` that the last plan shows something of. */
  readonly lateLooks: ReadonlySet<number>;
  /** Builds what draws one of them, out of its patterns, once they are printed. Until then it is one even colour. */
  buildLate(look: number, patterns: Printed): Promise<void>;
  /** Makes room for a picture of this size. Whoever reads these pictures has to take them anew after that. */
  makeRoomFor(size: Size): void;
  /** The same for a cover that is still to come, one of those pictures at a time. Gives whether one was missing still. */
  makeMoreRoomFor(size: Size): boolean;
  /** Gives those pictures back to the chip. */
  giveBack(): void;
  /** How much of the ground is covered, and with which colour. `cover.wgsl` in the kit reads it. */
  readonly colours: GPUTextureView;
  /** What else is known of that cover. */
  readonly rest: GPUTextureView;
  /** How much of the light of the street lamps falls on it at night. */
  readonly lamps: GPUTextureView;
}

/** What comes later lies over what was there. The colours are kept times how much they cover. */
const OVER = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } as const;
/** What comes later lies under what was there. */
const UNDER = { srcFactor: 'one-minus-dst-alpha', dstFactor: 'one' } as const;
/** What comes is added to what was there. */
const MORE = { srcFactor: 'one', dstFactor: 'one' } as const;
/** All that is there counts as far as the last number of what comes says. */
const AS_FAR = { srcFactor: 'zero', dstFactor: 'src-alpha' } as const;
const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
/** So many rows of cover a piece has room for. */
const ROWS_A_PIECE = (FACES_A_PIECE * BYTES_A_FACE) / BYTES_A_ROW;
const ROWS_A_FACE = BYTES_A_FACE / BYTES_A_ROW;

/** So many numbers `OnPattern` in `cover.wgsl` has for each page. */
const ON_PATTERN = 10;

/** Where that shader is given the winter. */
const WINTER_AT = 15;

/** Some rows of a page that are drawn in one go. */
interface Go {
  readonly pipeline: GPURenderPipeline;
  readonly shelf: number;
  readonly many: number;
  readonly first: number;
}

/** What draws the pieces of a sort: the inside of each, and the soft edge round it. */
type Fills = Readonly<Record<'fill' | 'fillRims', GPURenderPipeline>>;

/** All that is drawn of a layer, in this order: lines round its pieces, the pieces, and the ice on those that are water. */
type GoesOfLayer = Record<'edges' | 'fills' | 'ices', Go[]>;

export async function buildCover(
  chip: Chip,
  sight: GPUBufferBinding,
  {
    stays,
    rims,
    winter,
  }: { readonly stays: BufferPool } & Readonly<Record<'rims' | 'winter', GPUBufferBinding>>,
  standing: Standing,
  bricks: readonly GPUTexture[],
  most: number,
  /** Lays the balls that show through the cover into its pictures, under all that is there already. */
  layBalls: (pass: GPURenderPassEncoder) => void,
  elevation: readonly GPUBindGroupEntry[],
): Promise<CoverStage> {
  const { device } = chip;
  const patterns = makeBufferPool(chip, 'patterns of the ground', {
    slots: 1,
    bytes: 4 * ON_PATTERN * most,
    usage: GPUBufferUsage.STORAGE,
  });
  const file = 'engine/stages/ground/cover.wgsl';
  const season = [LIVING, BY_DATE, CUBE, WINTER, WINTER_OF_GROUNDS];
  const pieces = [EYE, LAID, KEPT, ...sitePieces('cover', elevation), LIVES, NOISE, STRIPES, ...season];
  const module = await buildShader(chip, file, coverCode, ...pieces, LOOKS_OF_GROUNDS);

  const [corners, pixels] = [GPUShaderStage.VERTEX, GPUShaderStage.FRAGMENT];
  const list = { visibility: corners, buffer: { type: 'read-only-storage' } } as const;
  const layout = device.createBindGroupLayout({
    entries: [
      ...[
        { visibility: corners | pixels, buffer: { type: 'uniform' } } as const,
        ...[list, list, list, list, list],
        { visibility: pixels, sampler: {} },
        ...bricks.map(() => ({ visibility: pixels, texture: { viewDimension: '3d' } }) as const),
      ].map((entry, binding) => ({ binding, ...entry })),
      { binding: WINTER_AT, visibility: pixels, buffer: { type: 'uniform' } },
    ],
  });
  const pipelineOf = (
    module: GPUShaderModule,
    entryPoint: 'lay' | 'lay_rim',
    draws: 'pieces' | 'edges' | 'ice',
    ...more: readonly GPUBindGroupLayout[]
  ) => {
    const [IS_EDGE, IS_FROZEN] = [draws === 'edges' ? 1 : 0, draws === 'ice' ? 1 : 0];
    const constants = { ROWS_A_PIECE, IS_EDGE, IS_FROZEN };
    const targets = LAID.formats.map((format) => ({ format, blend: { color: OVER, alpha: OVER } }));
    return device.createRenderPipelineAsync({
      label: `cover, ${entryPoint}, ${draws}`,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout, ...more] }),
      vertex: { module, entryPoint, constants },
      fragment: { module, entryPoint: 'paint', constants, targets },
      primitive: { topology: 'triangle-strip' },
    });
  };
  const kept = LAID.formats.map((format) => ({ format, blend: { color: AS_FAR, alpha: AS_FAR } }));
  const [colours, rest, lamps] = LAID.formats;
  // The second picture goes on telling how much of a pixel something else than a ball covers.
  const spread = [
    { format: colours, blend: { color: UNDER, alpha: UNDER } },
    {
      format: rest,
      blend: { color: UNDER, alpha: UNDER },
      writeMask: GPUColorWrite.ALL & ~GPUColorWrite.ALPHA,
    },
    { format: lamps, blend: { color: MORE, alpha: MORE }, writeMask: GPUColorWrite.GREEN },
  ];
  const [fill, fillRims, edge, edgeRims, keep, spreadUnder] = await Promise.all([
    pipelineOf(module, 'lay', 'pieces'),
    pipelineOf(module, 'lay_rim', 'pieces'),
    pipelineOf(module, 'lay', 'edges'),
    pipelineOf(module, 'lay_rim', 'edges'),
    device.createRenderPipelineAsync({
      label: 'cover, as far as it counts',
      layout: 'auto',
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint: 'keep', targets: kept },
    }),
    device.createRenderPipelineAsync({
      label: 'cover, what shows through it',
      layout: 'auto',
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint: 'spread_under', targets: spread },
    }),
  ]);
  const readsToKeep = device.createBindGroup({
    layout: keep.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: sight }, { binding: 10, resource: rims }, ...elevation],
  });
  const looks = [
    patterns.at(0),
    device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }),
    ...bricks.map((brick) => brick.createView()),
  ];
  const reads = standing.onShelves(({ faces, pageOfPiece }) => {
    const lists = [sight, { buffer: stays.buffer }, faces, standing.pages, pageOfPiece, ...looks];
    return device.createBindGroup({
      layout,
      entries: [
        ...lists.map((resource, binding) => ({ binding, resource })),
        { binding: WINTER_AT, resource: winter },
      ],
    });
  });

  const places = new Float32Array(ON_PATTERN * most);
  let goes: readonly Go[] = [];
  let isNeeded = false;
  let isWhole = true;
  let isCoarse = false;
  const flat = { visibility: pixels, texture: { viewDimension: '2d-array' } } as const;
  const printed = device.createBindGroupLayout({ entries: [0, 1].map((binding) => ({ binding, ...flat })) });
  const lateSeen = new Set<number>();
  /** What draws each of `LOOKS_BUILT_LATE`, as far as that is built. */
  const late = new Map<number, Fills>();
  /** What lays ice over water that is frozen, once that is built. Until then the winter of the kit whitens the water alone. */
  let ice: Fills | undefined;
  let readsPrinted: GPUBindGroup | undefined;
  let read: Parameters<GPURenderPassEncoder['setScissorRect']> = [0, 0, 1, 1];
  let view = viewOnCover([1, 1]);
  let room: Size = { width: 0, height: 0 };
  let pictures: GPUTexture[] = [];
  /** First those of the cover, and then the smaller ones of the balls under it. */
  let views: readonly GPUTextureView[] = [];
  let readsUnder: GPUBindGroup | undefined;
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const onto = (from: number): GPURenderPassDescriptor => ({
    colorAttachments: LAID.formats.map((_, at) => ({
      view: viewOf(from + at),
      loadOp: 'clear',
      storeOp: 'store',
    })),
  });
  const viewOf = (which: number) => {
    const view = views[which];
    if (!view) throw new Error('Make room for the pictures of the cover before you read them.');
    return view;
  };

  function giveBack(): void {
    for (const picture of pictures) giveBackPicture(chip, picture);
    [room, pictures, views, readsUnder] = [{ width: 0, height: 0 }, [], [], undefined];
  }
  /** Takes the size of the pictures from that of the whole picture. Those of another size go. */
  function setRoom({ width, height }: Size): void {
    const size = {
      width: Math.ceil(width * LAID.reaches) + 1,
      height: Math.ceil(height * LAID.reaches) + 1,
    };
    if (size.width === room.width && size.height === room.height) return;
    giveBack();
    room = size;
  }
  /** Makes the next picture that is missing, if any is. After the last one all of them can be read. */
  function makeOne(): GPUTexture | undefined {
    const { formats } = LAID;
    const [isUnder, at] = [pictures.length >= formats.length, pictures.length % formats.length];
    const format = formats[at];
    if (pictures.length === 2 * formats.length || !format) return undefined;
    const size = isUnder ? { width: Math.ceil(room.width / 2), height: Math.ceil(room.height / 2) } : room;
    const names = ['colours of the cover', 'what else the cover is', 'street lamps over the cover'];
    const name = `${names[at]}${isUnder ? ', of what shows through it' : ''}`;
    const made = makeInnerPicture(chip, name, { ...size, format });
    pictures.push(made);
    if (pictures.length === 2 * formats.length) readPictures();
    return made;
  }
  function readPictures(): void {
    views = pictures.map((picture) => picture.createView());
    const under = LAID.formats.map((_, at) => viewOf(LAID.formats.length + at));
    readsUnder = device.createBindGroup({
      layout: spreadUnder.getBindGroupLayout(0),
      entries: [sight, ...under, between].map((resource, at) => ({
        binding: at === 0 ? 0 : 10 + at,
        resource,
      })),
    });
  }

  /** All that is drawn of one layer on one page. */
  function goesOf(place: number, cover: CoverOnPage, layer: LayerOnPage, frozen: HowWhite): GoesOfLayer {
    const { shelf, first } = rowsFrom(place, cover, layer);
    const { triangles, stretches } = layer;
    const ways = { shelf, many: stretches, first: first + triangles };
    const sides = { shelf, many: 3 * triangles, first: 3 * first };
    const edges = [
      { pipeline: edgeRims, ...sides },
      { pipeline: edge, ...ways },
    ];
    const isThere = ({ many }: Go) => many > 0;
    const filledBy = ({ fill, fillRims }: Fills) => {
      const all = { pipeline: fill, shelf, many: triangles + stretches, first };
      return [{ pipeline: fillRims, ...sides }, all].filter(isThere);
    };
    const own = late.get(drawnLikeLate(layer.look) ?? -1) ?? { fill, fillRims };
    const ices = ice && frozen !== 'none' && isOpenWater(layer.look) ? filledBy(ice) : [];
    return {
      edges: hasEdge(layer.look) ? edges.filter(isThere) : [],
      // Under ice that lies everywhere nobody sees any water.
      fills: ices.length > 0 && frozen === 'all' ? [] : filledBy(own),
      ices,
    };
  }

  return {
    take(plan, held, sight, { tall, isMoving = false, isLate = false } = {}) {
      isNeeded = plan.lands.length > 0 || plan.stays.length > 0;
      const { reach, pixels, lit = 0 } = sight;
      isWhole = !isLate && !isBallInCover(plan, sight);
      isCoarse = isMoving && isNeeded && !isWhole;
      const areAskedAtFeet = isAnyRising(plan) || lit > 0;
      read = readIn(coverShown(plan, reach, areAskedAtFeet ? tall : undefined), sight);
      view = viewOnCover(pixels);
      lateSeen.clear();
      const winter = winterOf(plan);
      const frozen = winter ? howWhite('ice', winter) : 'none';
      const layers = new Map<number, GoesOfLayer>();
      for (const { of, metre, pages, lit: litThen = 1 } of plan.stays) {
        const ball = plan.things.find(({ thing }) => thing === of);
        if (!ball) continue;
        // The flat ground lies as high as the middle of the picture does, wherever that is.
        const [radius, high] = [ball.radius / metre, Math.hypot(...ball.at)];
        for (const seen of pages) {
          const row = standing.rowOf(seen.page);
          const [faces, cover] = [held.faces(seen.page), held.cover(seen.page)];
          if (row === undefined || !faces || !cover) continue;
          const lamps = lampsOut(held.crowds(seen.page)?.blocks, metre / seen.comesOut);
          const { at, close, far } = onPatterns(seen, radius);
          const own = [high - seen.radius, lamps, endOfLowest(faces.first, cover), litThen];
          places.set([...at, ...close, ...far, ...own], ON_PATTERN * row);
          for (const layer of cover.layers) {
            const builtLate = drawnLikeLate(layer.look);
            if (builtLate !== undefined) lateSeen.add(builtLate);
            if (frozen !== 'none' && isOpenWater(layer.look)) lateSeen.add(FROZEN);
            const { edges, fills, ices } = goesOf(faces.first, cover, layer, frozen);
            const order = seen.isBeneath ? beneath(layer.order) : layer.order;
            const all = layers.get(order) ?? { edges: [], fills: [], ices: [] };
            all.edges.push(...edges);
            all.fills.push(...fills);
            all.ices.push(...ices);
            layers.set(order, all);
          }
        }
      }
      goes = [...layers]
        .sort(([one], [other]) => one - other)
        .flatMap(([, { edges, fills, ices }]) => [...edges, ...fills, ...ices]);
      reads();
      if (goes.length > 0) patterns.write(0, places);
    },
    makeRoomFor(size) {
      setRoom(size);
      while (makeOne());
    },
    makeMoreRoomFor(size) {
      setRoom(size);
      const made = makeOne();
      if (made) clearPicture(chip, made);
      return made !== undefined;
    },
    giveBack,
    get isCoarse() {
      return isCoarse;
    },
    lateLooks: lateSeen,
    async buildLate(look, { prints, plates }) {
      const module = await buildShader(chip, file, coverCode, ...pieces, looksBuiltLate(look));
      const build = async (draws: 'pieces' | 'ice'): Promise<Fills> => {
        const [fill, fillRims] = await Promise.all([
          pipelineOf(module, 'lay', draws, printed),
          pipelineOf(module, 'lay_rim', draws, printed),
        ]);
        return { fill, fillRims };
      };
      const [own, onWater] = await Promise.all([build('pieces'), look === FROZEN && build('ice')]);
      readsPrinted ??= device.createBindGroup({
        layout: printed,
        entries: [prints, plates].map((one, binding) => ({
          binding,
          resource: one.createView({ dimension: '2d-array' }),
        })),
      });
      late.set(look, own);
      if (onWater) ice = onWater;
    },
    get colours() {
      return viewOf(0);
    },
    get rest() {
      return viewOf(1);
    },
    get lamps() {
      return viewOf(2);
    },
    pass: {
      name: 'cover',
      isNeeded: () => isNeeded,
      onto: () => onto(0),
      draw(pass) {
        pass.setViewport(...view);
        pass.setScissorRect(...read);
        drawCover(pass);
        if (!isCoarse) layBalls(pass);
        else if (readsUnder) {
          pass.setPipeline(spreadUnder);
          pass.setBindGroup(0, readsUnder);
          pass.draw(3);
        }
      },
    },
    under: {
      name: 'cover',
      isNeeded: () => isNeeded && isCoarse,
      onto: () => onto(LAID.formats.length),
      draw(pass) {
        const [x, y, width, height] = view;
        pass.setViewport(x / 2, y / 2, width / 2, height / 2, 0, 1);
        // What is read between two pixels asks for the one beside the last as well.
        const [left, top] = [Math.floor(read[0] / 2), Math.floor(read[1] / 2)];
        const side = (from: number, to: number, most: number) => Math.min(most, Math.ceil(to / 2) + 1) - from;
        pass.setScissorRect(
          left,
          top,
          side(left, read[0] + read[2], Math.ceil(room.width / 2)),
          side(top, read[1] + read[3], Math.ceil(room.height / 2)),
        );
        layBalls(pass);
      },
    },
  };

  function drawCover(pass: GPURenderPassEncoder): void {
    if (goes.length === 0) return;
    const groups = reads();
    if (readsPrinted) pass.setBindGroup(1, readsPrinted);
    let now: Pick<Go, 'pipeline' | 'shelf'> | undefined;
    for (const go of goes) {
      const { pipeline, shelf, many, first } = go;
      if (pipeline !== now?.pipeline) pass.setPipeline(pipeline);
      if (shelf !== now?.shelf) pass.setBindGroup(0, groups[shelf] as GPUBindGroup);
      now = go;
      pass.draw(4, many, 0, first);
    }
    if (isWhole) return;
    pass.setPipeline(keep);
    pass.setBindGroup(0, readsToKeep);
    pass.draw(3);
  }
}

/** How a picture sees, and with that where the pictures of the cover lie over it. */
export function withCover(plan: Pick<Plan, 'lands' | 'things'>, sight: Sight): Sight {
  const { reaches } = LAID;
  return { ...sight, cover: coverOver(plan, sight, { reaches, beside: lookedBeside(sight) }) };
}

/** Whether anything of a ball shows through what covers its ground, in the pictures of the cover. */
export function isBallInCover(plan: Pick<Plan, 'lands' | 'stays' | 'things'>, sight: Sight): boolean {
  return showsThrough(plan, heldByCover(sight, LAID.reaches));
}

/**
 * How many pixels beside its own place somebody may read the pictures of the cover. The line along a shore looks for water
 * aside, and what lies between two pixels is read from both.
 */
function lookedBeside({ pixels }: Pick<Sight, 'pixels'>): number {
  return LAID.looksAside * Math.max(1, Math.min(...pixels) / 720) + 2;
}

/**
 * Where a layer of a ground that is made by rules comes in the order of all, if it lies right beneath those of its own level
 * of tiles: over all layers of the next coarser level, and among its own as before.
 */
function beneath(order: number): number {
  const own = order % LAYERS_A_LEVEL;
  return order - own - (1 - own / LAYERS_A_LEVEL) / 2;
}

/** On which shelf the cover of a page stands, and the first row of a layer there. */
function rowsFrom(place: number, { behind }: CoverOnPage, layer: LayerOnPage) {
  const { shelf, row } = onShelf(place, ROWS_A_PIECE);
  return { shelf, first: row + behind * ROWS_A_FACE + layer.first };
}

/** Before which row of its shelf the lowest layer of the ground ends on a page, or 0 where the page holds none of that. */
function endOfLowest(place: number, cover: CoverOnPage): number {
  const [lowest] = cover.layers;
  if (lowest?.order !== 0) return 0;
  return rowsFrom(place, cover, lowest).first + lowest.triangles + lowest.stretches;
}

/**
 * How far the street lamps of a page have come out, from 0 to 1. A metre there is so many times as long as something is as
 * it begins to. From then on each lamp throws its own light, and a page that tells of no lamps is lit by a rule.
 */
function lampsOut(blocks: readonly { readonly look: number }[] | undefined, metre: number): number {
  const lamp = blocks?.find(({ look }) => isStreetLamp(look));
  return lamp ? Math.min(1, Math.max(0, sizeOfCrowd(lamp.look) * metre - 1)) : 0;
}

/** The part of the pictures of the cover that a picture of so many pixels fills. */
export function viewOnCover([across, down]: readonly [width: number, height: number]): Parameters<
  GPURenderPassEncoder['setViewport']
> {
  return [beginsAt(across), beginsAt(down), across * LAID.reaches, down * LAID.reaches, 0, 1];
}

/**
 * Where the pictures of the cover begin, for one that is so many pixels across: a part of a pixel further in, so that its
 * own first pixel is one of theirs. `cover_begins` in the kit says which.
 */
function beginsAt(across: number): number {
  const beside = ((LAID.reaches - 1) / 2) * across;
  return Math.ceil(beside) - beside;
}

/**
 * Which pixels of the pictures of the cover anybody reads, for a picture that shows such a part of the cover: from the left
 * and the top, and how many across and down. No others are drawn.
 */
function readIn(
  [left, bottom, right, top]: Box,
  sight: Sight,
): [x: number, y: number, width: number, height: number] {
  const { pixels, cover = { up: 0, fine: 1 } } = sight;
  const [across, down] = pixels;
  const [short, beside] = [Math.min(across, down), lookedBeside(sight)];
  const along = (pixels: number, from: number, to: number) => {
    const middle = Math.ceil(((LAID.reaches - 1) / 2) * pixels) + pixels / 2;
    const most = Math.ceil(LAID.reaches * pixels);
    const first = Math.min(most - 1, Math.max(0, Math.floor(middle + from * short - beside)));
    const last = Math.min(most, Math.max(first + 1, Math.ceil(middle + to * short + beside)));
    return [first, last - first] as const;
  };
  const fromTheirs = (up: number) => (up - cover.up) * cover.fine;
  const [[x, width], [y, height]] = [
    along(across, left, right),
    along(down, -fromTheirs(top), -fromTheirs(bottom)),
  ];
  return [x, y, width, height];
}

/** Whether any page of a plan that is held has water on it. */
export function showsWater({ stays }: Pick<Plan, 'stays'>, held: CoverHeld): boolean {
  return stays.some(({ pages }) =>
    pages.some(({ page }) => held.cover(page)?.layers.some(({ look }) => isWet(look))),
  );
}

/**
 * The patterns of the ground come again after so many metres. That is a whole number of every pattern in it. What is
 * smaller than a hand has a pattern of its own, because the chip tells no place finely that is so far from the first.
 * What is wider than a few miles has one too.
 */
const COMES_AGAIN = { at: 6 * 1024, close: 96, far: 96 * 1024 } as const;

type OnPattern = readonly [across: number, up: number];

/**
 * Where the near place of a page lies on the patterns of its ground, in metres along the two ways of its face of the cube.
 * These numbers grow large, so they are worked out here and not on the chip. A ball has one radius for all its pages, so
 * where two of them meet, the pattern goes on.
 */
export function onPatterns(
  { tile, near }: Pick<StaysPageSeen, 'tile' | 'near'>,
  radius: number,
): Readonly<Record<keyof typeof COMES_AGAIN, OnPattern>> {
  const metres = (place: number, steps: number) => {
    return ((place + steps / STEPS_ACROSS) / 2 ** tile.level - 0.5) * (Math.PI / 2) * radius;
  };
  const [across, up] = [metres(tile.x, near.across), metres(tile.y, near.up)];
  const within = (far: number): OnPattern => [
    across - far * Math.floor(across / far),
    up - far * Math.floor(up / far),
  ];
  return { at: within(COMES_AGAIN.at), close: within(COMES_AGAIN.close), far: within(COMES_AGAIN.far) };
}
