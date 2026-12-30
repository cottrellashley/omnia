import { type Chip, openChip } from '../../../engine/gpu/chip.ts';
import { type DrawPass, fixPasses } from '../../../engine/gpu/passes.ts';
import { type BufferPool, makeBufferPool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { numbersOf, SIGHT_BYTES, type Sight } from '../../../engine/plan/eye.ts';
import type { Plan } from '../../../engine/plan/plan.ts';
import { TOGETHER } from '../../../engine/plan/space.ts';
import { BILLOWS, makeBillows } from '../../../engine/stages/space/billows.ts';
import { lensOf } from '../../../engine/stages/space/lens.ts';
import type { CataloguesHeld } from '../../../engine/stages/space/listed.ts';
import { buildMembers } from '../../../engine/stages/space/members.ts';
import { POINT_BYTES } from '../../../engine/stages/space/points.ts';
import { buildSpace } from '../../../engine/stages/space/space.ts';
import { buildThreads, THREADS } from '../../../engine/stages/space/threads.ts';
import type { LaidOut, Listed, Pixel, SpaceSeen, Strays } from './told.ts';
import valuesCode from './values.wgsl?raw';
import wallCode from './wall.wgsl?raw';

/** What a test can do with the page, from outside the browser. Bytes come out as text in base 64. */
export interface SpacePage {
  /** Has the chip lay out and count the members that a plan names, and the lights of its catalogue. */
  layOut(seen: SpaceSeen, sight: Sight, listed?: Listed): Promise<LaidOut>;
  /**
   * Has the stage draw into the dark, and gives the light of each pixel, row by row from the top left: red, green, blue,
   * and a fourth number, in 4 bytes each.
   */
  draw(seen: SpaceSeen, sight: Sight, how?: How): Promise<string>;
  /** What each of the four patterns of the billows holds, each time that their cube is halved. */
  billows(): Promise<readonly (readonly Strays[])[]>;
  /**
   * What some pixels of the two cubes hold that say where the threads of a web lie and where its knots do. The cubes are
   * worked out so many `pieces` at a time, and there are none before the last of them is done.
   */
  threads(
    places: readonly (readonly [number, number, number])[],
    pieces: number,
  ): Promise<readonly (readonly [Pixel, Pixel])[]>;
}

/** What a picture is drawn with, where that is not left to the page. */
export interface How {
  /** How deep a wall lies that stands over the left half of the picture. */
  readonly wall?: number;
  readonly listed?: Listed;
  /** Pictures that come before it. Then it follows them, with so many `aSecond`. */
  readonly before?: readonly Before[];
  readonly aSecond?: number;
  /** Whether the stage has to say of all that follow that they took a part of their glow from the picture before. */
  readonly leansBack?: boolean;
  /** Whether the stage is a new one, which has drawn nothing yet. */
  readonly anew?: boolean;
}

/** A picture that comes before the one that is looked at. */
export interface Before {
  readonly seen: SpaceSeen;
  readonly sight: Sight;
  readonly wall?: number;
}

declare global {
  var space: SpacePage;
}

const LIGHT = 'rgba16float';
const DEPTHS = 'depth32float';

const { UNIFORM, STORAGE, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;

/** A chip with whatever is built on it. Each part of the page has its own, and opens it when it is first asked. */
interface On<Built> {
  readonly chip: Chip;
  readonly sights: BufferPool;
  readonly built: Built;
}

function onOneChip<Built>(
  build: (chip: Chip, sight: GPUBufferBinding) => Promise<Built>,
): () => Promise<On<Built>> {
  let opened: Promise<On<Built>> | undefined;
  const open = async () => {
    const chip = await openChip();
    chip.device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
    const sights = makeBufferPool(chip, 'sight', { slots: 1, bytes: SIGHT_BYTES, usage: UNIFORM });
    return { chip, sights, built: await build(chip, sights.at(0)) };
  };
  return () => {
    opened ??= open();
    return opened;
  };
}

const laying = onOneChip(async (chip, sight) => {
  const lens = makeBufferPool(chip, 'lens', { slots: 1, bytes: 16, usage: UNIFORM });
  return { lens, members: await buildMembers(chip, sight, lens.at(0)) };
});
const drawingAnew = () => {
  return onOneChip(async (chip, sight) => ({
    stage: await buildSpace(chip, sight, LIGHT),
    wall: await buildShader(chip, 'tests/gpu/space/wall.wgsl', wallCode),
  }));
};
const drawing = drawingAnew();
const billowing = onOneChip(makeBillows);

globalThis.space = {
  async layOut(seen, sight, listed) {
    const { chip, sights, built } = await laying();
    const { lens, members } = built;
    const eye = numbersOf(sight);
    sights.write(0, eye);
    members.take(seen, holding(listed), lensOf(sight, seen.exposure), eye);
    const { eighths, points, before, squares } = members;
    lens.write(0, new Uint32Array([0, 0, eighths, 0]));
    const work = chip.device.createCommandEncoder();
    const pass = work.beginComputePass();
    if (members.pass.isNeeded?.() !== false) members.pass.work(pass);
    pass.end();
    chip.device.queue.submit([work.finish()]);
    return {
      eighths,
      points: inBase64(await readBuffer(chip, points.buffer, eighths * TOGETHER * POINT_BYTES)),
      before: [...new Uint32Array(await readBuffer(chip, before.buffer, 4 * eighths))],
      squares: [...new Uint32Array(await readBuffer(chip, squares.buffer, 16))],
    };
  },

  async draw(
    seen,
    sight,
    { wall: deep, listed, before = [], aSecond = 60, leansBack = before.length > 0, anew } = {},
  ) {
    const { chip, sights, built } = await (anew ? drawingAnew() : drawing)();
    const { stage, wall } = built;
    const [width, height] = sight.pixels;
    const [light, depths] = [LIGHT, DEPTHS].map((format) => {
      const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      return chip.device.createTexture({ size: [width, height], format: format as GPUTextureFormat, usage });
    }) as [GPUTexture, GPUTexture];
    const picture = { light: light.createView(), depths: depths.createView() };
    stage.over({ room: { width, height }, ...picture });
    const all = [...before, { seen, sight, wall: deep }];
    for (const [at, one] of all.entries()) {
      sights.write(0, numbersOf(one.sight));
      stage.take(one.seen as Plan, holding(listed), one.sight, at > 0 ? aSecond : undefined);
      const behind = await walled(chip, wall, picture, one.sight, one.wall);
      const glow = { name: 'glow', passes: () => stage.passes };
      fixPasses(chip, [behind, glow, stage.pass], () => {})(light);
      if (at > 0 && stage.leansBack !== leansBack) {
        throw new Error(
          `Picture ${at} was ${leansBack ? '' : 'not '}to take its glow over from the one before.`,
        );
      }
    }
    const drawn = await readTexture(chip, 'of_picture', picture.light, [width, height, 1]);
    for (const texture of [light, depths]) texture.destroy();
    return inBase64(drawn);
  },

  async billows() {
    const { chip, built } = await billowing();
    const { view } = built;
    const all: Strays[][] = [];
    for (let level = 0; level < BILLOWS.levels; level += 1) {
      const side = BILLOWS.side / 2 ** level;
      const numbers = new Float32Array(await readTexture(chip, 'of_cube', view, [side, side, side], level));
      all.push([0, 1, 2, 3].map((pattern) => straysOf(numbers.filter((_, at) => at % 4 === pattern))));
    }
    return all;
  },

  async threads(places, pieces) {
    const { chip, built } = await onOneChip(buildThreads)();
    const { side } = THREADS;
    for (let done = 0; done < THREADS.pieces; done += pieces) {
      if (built.cubes) throw new Error(`The cubes were there after ${done} of ${THREADS.pieces} pieces.`);
      built.further(pieces);
    }
    if (!built.cubes) throw new Error('The cubes were not there after the last piece.');
    const cubes: Float32Array[] = [];
    for (const view of built.cubes) {
      cubes.push(new Float32Array(await readTexture(chip, 'of_cube', view, [side, side, side])));
    }
    return places.map(([x, y, z]) => {
      const at = 4 * (x + side * (y + side * z));
      return cubes.map((numbers) => [...numbers.subarray(at, at + 4)]) as unknown as [Pixel, Pixel];
    });
  },
};

/** Holds the lights of one catalogue, under whatever name it goes. */
function holding(listed: Listed = []): CataloguesHeld {
  return { catalogue: () => new Float32Array(listed) };
}

/** Begins a dark picture, with a wall over its left half where there is to be one. */
async function walled(
  { device }: Chip,
  module: GPUShaderModule,
  { light, depths }: { readonly light: GPUTextureView; readonly depths: GPUTextureView },
  { pixels: [width, height] }: Sight,
  deep = 0,
): Promise<DrawPass> {
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, constants: { DEPTH: deep } },
    fragment: { module, targets: [{ format: LIGHT }] },
    depthStencil: { format: DEPTHS, depthWriteEnabled: true, depthCompare: 'always' },
  });
  return {
    name: 'a wall',
    onto: () => ({
      colorAttachments: [{ view: light, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }],
      depthStencilAttachment: {
        view: depths,
        depthLoadOp: 'clear',
        depthClearValue: 0,
        depthStoreOp: 'store',
      },
    }),
    draw(pass) {
      pass.setScissorRect(0, 0, width / 2, height);
      pass.setPipeline(pipeline);
      pass.draw(3);
    },
  };
}

/** Every number of a texture: four of 4 bytes for each pixel. */
function readTexture(
  chip: Chip,
  entryPoint: 'of_picture' | 'of_cube',
  view: GPUTextureView,
  [across, down, deep]: readonly [number, number, number],
  level = 0,
): Promise<ArrayBuffer> {
  const groups = [Math.ceil(across / 4), Math.ceil(down / 4), Math.ceil(deep / 4)] as const;
  return read(chip, entryPoint, view, 16 * across * down * deep, groups, level);
}

/** The first bytes of a buffer that shaders are given. */
function readBuffer(chip: Chip, buffer: GPUBuffer, bytes: number): Promise<ArrayBuffer> {
  return read(chip, 'of_buffer', { buffer }, bytes, [Math.ceil(bytes / 16 / 64), 1, 1]);
}

async function read(
  chip: Chip,
  entryPoint: string,
  resource: GPUBindingResource,
  size: number,
  groups: readonly [number, number, number],
  level?: number,
): Promise<ArrayBuffer> {
  const { device } = chip;
  const module = await buildShader(chip, 'tests/gpu/space/values.wgsl', valuesCode);
  const constants: Record<string, number> = level === undefined ? {} : { LEVEL: level };
  const pipeline = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module, entryPoint, constants },
  });
  const whole = Math.ceil(size / 16) * 16;
  const found = device.createBuffer({ size: whole, usage: STORAGE | COPY_SRC });
  const copy = device.createBuffer({ size: whole, usage: COPY_DST | MAP_READ });
  const work = device.createCommandEncoder();
  const pass = work.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [resource, { buffer: found }].map((resource, binding) => ({ binding, resource })),
    }),
  );
  pass.dispatchWorkgroups(...groups);
  pass.end();
  work.copyBufferToBuffer(found, 0, copy, 0, whole);
  device.queue.submit([work.finish()]);
  await copy.mapAsync(GPUMapMode.READ);
  const bytes = copy.getMappedRange().slice(0, size);
  for (const buffer of [found, copy]) buffer.destroy();
  return bytes;
}

function straysOf(numbers: Float32Array): Strays {
  const mean = numbers.reduce((sum, one) => sum + one, 0) / numbers.length;
  return { mean, strays: numbers.reduce((sum, one) => sum + (one - mean) ** 2, 0) / numbers.length };
}

function inBase64(read: ArrayBuffer): string {
  const bytes = new Uint8Array(read);
  let letters = '';
  for (let at = 0; at < bytes.length; at += 32_768) {
    letters += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  }
  return btoa(letters);
}
