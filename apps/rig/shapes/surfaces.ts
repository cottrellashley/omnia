import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass } from '../../../engine/gpu/passes.ts';
import {
  type BufferPool,
  makeBufferPool,
  makeInnerPicture,
  makeTexturePool,
} from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import copiesCode from './copies.wgsl?raw';
import eyeCode from './eye.wgsl?raw';
import groundCode from './ground.wgsl?raw';
import { heightAt, pictureOfHeights } from './heights.ts';

/*
 * Plain shapes that stand for no thing in any world: a field of ground with domes on it. A pass of the engine that
 * draws surfaces will do this kind of work, so the trials time it here, before the engine is built round it.
 */

/** The field is a square of so many tiles, each so long, with hills so high. Lengths are in metres. */
export const FIELD = { tilesAcross: 11, side: 128, tallest: 45 } as const;
/** The picture of heights that each tile brings, in pixels along its side. */
const TILE_PIXELS = 256;
/** The radius of the smallest dome and of the largest, in metres. The widest picture shows them 6 to 14 pixels wide. */
const [SMALLEST, LARGEST] = [4, 10];
/** The triangles of one dome, and the corners they share. */
const SIDES = 20;
export const TRIANGLES_A_COPY = 5 * SIDES;

/** What the eye sees of the field. */
export interface Eye {
  /** The place on the ground in the middle of the picture, in metres. */
  readonly middle: readonly [number, number];
  /** Half of the width and half of the height of the picture, in metres. */
  readonly reach: readonly [number, number];
  /** The way to the lamp. Its length is 1. */
  readonly lamp: readonly [number, number, number];
}

/** The one eye of a picture, where the shaders read it. */
export interface Eyes {
  readonly pool: BufferPool;
  look(eye: Eye): void;
}

export function makeEyes(chip: Chip): Eyes {
  const pool = makeBufferPool(chip, 'eye', { slots: 1, bytes: 32, usage: GPUBufferUsage.UNIFORM });
  const depth = 2 * FIELD.tilesAcross * FIELD.side;
  return {
    pool,
    look: ({ middle, reach, lamp }) => pool.write(0, new Float32Array([...middle, ...reach, ...lamp, depth])),
  };
}

/** What the surfaces are drawn into, before light and ink: a colour, what is there, and how deep it lies. */
export interface Inner {
  readonly colours: GPUTexture;
  readonly identities: GPUTexture;
  onto(): GPURenderPassDescriptor;
}

export function makeInner(chip: Chip, size: { readonly width: number; readonly height: number }): Inner {
  const colours = makeInnerPicture(chip, 'colours', { ...size, format: 'rgba8unorm' });
  const identities = makeInnerPicture(chip, 'identities', { ...size, format: 'r32uint' });
  const depths = makeInnerPicture(chip, 'depths', { ...size, format: 'depth32float' });
  const [colourView, identityView, depthView] = [colours, identities, depths].map((one) => one.createView());
  if (!colourView || !identityView || !depthView) throw new Error('A picture could not be made.');
  const cleared = { loadOp: 'clear', storeOp: 'store' } as const;
  const descriptor: GPURenderPassDescriptor = {
    colorAttachments: [
      { view: colourView, clearValue: [0.02, 0.025, 0.035, 1], ...cleared },
      { view: identityView, clearValue: [0, 0, 0, 0], ...cleared },
    ],
    depthStencilAttachment: {
      view: depthView,
      depthClearValue: 1,
      depthLoadOp: 'clear',
      depthStoreOp: 'store',
    },
  };
  return { colours, identities, onto: () => descriptor };
}

/** How the pipelines of all surfaces draw into the inner picture. */
const INTO_INNER = {
  targets: [{ format: 'rgba8unorm' }, { format: 'r32uint' }],
  depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
} as const satisfies { targets: GPUColorTargetState[]; depthStencil: GPUDepthStencilState };

/** Something that is drawn inside a pass with other things. */
export type Shape = (pass: GPURenderPassEncoder) => void;

export interface Ground {
  readonly shape: Shape;
  /** Sends the heights of so many tiles again, as when tiles arrive. The ground stays as it is. */
  send(tiles: number): void;
}

/** So many tiles of ground, each a grid of small squares raised by its own picture of heights. */
export async function buildGround(
  chip: Chip,
  eyes: Eyes,
  { tiles, squares }: { readonly tiles: number; readonly squares: number },
): Promise<Ground> {
  const { device } = chip;
  const heights = makeTexturePool(chip, 'heights', {
    slots: tiles,
    width: TILE_PIXELS,
    height: TILE_PIXELS,
    format: 'r8unorm',
  });
  const picture = pictureOfHeights(TILE_PIXELS);
  for (let slot = 0; slot < tiles; slot += 1) heights.write(slot, picture);

  const row = squares + 1;
  const corners = new Uint16Array(6 * squares * squares);
  for (let square = 0; square < squares * squares; square += 1) {
    const first = Math.floor(square / squares) * row + (square % squares);
    corners.set([first, first + 1, first + row, first + row, first + 1, first + row + 1], 6 * square);
  }
  const indices = makeIndices(chip, 'corners of a tile', corners);
  const code = await buildShader(chip, 'apps/rig/shapes/ground.wgsl', groundCode + eyeCode);
  const constants = {
    TILES_ACROSS: FIELD.tilesAcross,
    SQUARES: squares,
    SIDE: FIELD.side,
    TALLEST: FIELD.tallest,
  };
  const pipeline = await device.createRenderPipelineAsync({
    label: 'ground',
    layout: 'auto',
    vertex: { module: code, constants },
    fragment: { module: code, constants, targets: INTO_INNER.targets },
    depthStencil: INTO_INNER.depthStencil,
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: eyes.pool.at(0) },
      { binding: 1, resource: heights.texture.createView({ dimension: '2d-array' }) },
    ],
  });
  let sent = 0;
  return {
    send(count) {
      for (const end = sent + count; sent < end; sent += 1) heights.write(sent % tiles, picture);
    },
    shape(pass) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      pass.setIndexBuffer(indices, 'uint16');
      pass.drawIndexed(corners.length, tiles);
    },
  };
}

/** So many domes, strewn over the field by a rule. */
export async function buildCopies(chip: Chip, eyes: Eyes, copies: number): Promise<Shape> {
  const { device } = chip;
  const places = makeBufferPool(chip, 'copies', {
    slots: 1,
    bytes: 16 * copies,
    usage: GPUBufferUsage.STORAGE,
  });
  places.write(0, placesOf(copies));
  const triangles = Array.from({ length: SIDES }, (_, side) => {
    const next = (side + 1) % SIDES;
    const band = (ring: number) => {
      const [low, high] = [ring * SIDES, (ring + 1) * SIDES];
      return [low + side, low + next, high + side, high + side, low + next, high + next];
    };
    return [...band(0), ...band(1), 2 * SIDES + side, 2 * SIDES + next, 3 * SIDES];
  });
  const corners = new Uint16Array(triangles.flat());
  const indices = makeIndices(chip, 'corners of a copy', corners);
  const module = await buildShader(chip, 'apps/rig/shapes/copies.wgsl', copiesCode + eyeCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'copies',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: INTO_INNER.targets },
    depthStencil: INTO_INNER.depthStencil,
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: eyes.pool.at(0) },
      { binding: 1, resource: places.at(0) },
    ],
  });
  return (pass) => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, reads);
    pass.setIndexBuffer(indices, 'uint16');
    pass.drawIndexed(corners.length, copies);
  };
}

/** One pass that draws some shapes into the inner picture. */
export function surfacesPass(name: string, inner: Inner, shapes: readonly Shape[]): DrawPass {
  return {
    name,
    onto: inner.onto,
    draw(pass) {
      for (const shape of shapes) shape(pass);
    },
  };
}

/** Where each copy stands and how large it is. Steps by two shares of the golden kind fill the field evenly. */
function placesOf(copies: number): Float32Array<ArrayBuffer> {
  const { tilesAcross, side, tallest } = FIELD;
  const places = new Float32Array(4 * copies);
  for (let copy = 0; copy < copies; copy += 1) {
    const [x, y] = [
      tilesAcross * ((0.5 + copy * 0.7548776662) % 1),
      tilesAcross * ((0.5 + copy * 0.569840291) % 1),
    ];
    const size = SMALLEST + (LARGEST - SMALLEST) * ((copy * 0.6180339887) % 1);
    const middle = tilesAcross / 2;
    places.set(
      [(x - middle) * side, (y - middle) * side, heightAt(x, y) * tallest - 0.2 * size, size],
      4 * copy,
    );
  }
  return places;
}

function makeIndices(chip: Chip, name: string, corners: Uint16Array<ArrayBuffer>): GPUBuffer {
  const pool = makeBufferPool(chip, name, {
    slots: 1,
    bytes: corners.byteLength,
    usage: GPUBufferUsage.INDEX,
  });
  pool.write(0, corners);
  return pool.buffer;
}
