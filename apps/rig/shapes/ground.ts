import type { Chip } from '../../../engine/gpu/chip.ts';
import { makeBufferPool, makeTexturePool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import eyeCode from './eye.wgsl?raw';
import groundCode from './ground.wgsl?raw';
import { heightAt } from './heights.ts';
import { type Eyes, FIELD, INTO_INNER, makeIndices, type Shape } from './surfaces.ts';

/*
 * The plain ground. It gives the chip what the numbers for real ground ask of it: heights in whole steps, which history
 * each pixel has, and at half the size how much of the sky is open. Every slope is worked out from the heights.
 */

/** The pictures of a tile are so many pixels across. */
const PIXELS = 256;
const STEPS_A_METRE = 128;
/** A tile has so many histories, each of them so many patches of its ground. */
const HISTORIES = 64;

/** Some tiles of ground on the chip, and what a shader has to be given to read them. */
export interface GroundTiles {
  readonly count: number;
  readonly layout: GPUBindGroupLayout;
  readonly reads: GPUBindGroup;
  /** Sends so many tiles again, as when tiles arrive. The ground stays as it is. */
  send(tiles: number): void;
}

export function makeGroundTiles(chip: Chip, eyes: Eyes, count: number): GroundTiles {
  const { device } = chip;
  const poolOf = (name: string, format: 'r16sint' | 'r8uint' | 'r8unorm', across: number) => {
    return makeTexturePool(chip, name, { slots: count, width: across, height: across, format });
  };
  const parts = [
    { pool: poolOf('heights', 'r16sint', PIXELS), holds: pictureOf(Int16Array, PIXELS, heightInSteps) },
    { pool: poolOf('histories', 'r8uint', PIXELS), holds: pictureOf(Uint8Array, PIXELS, historyAt) },
    { pool: poolOf('sky', 'r8unorm', PIXELS / 2), holds: pictureOf(Uint8Array, PIXELS / 2, skyAt) },
  ] as const;
  const write = (slot: number) => {
    for (const { pool, holds } of parts) pool.write(slot, holds);
  };
  for (let slot = 0; slot < count; slot += 1) write(slot);
  const shown = makeBufferPool(chip, 'what the histories show', {
    slots: 1,
    bytes: 16 * HISTORIES * count,
    usage: GPUBufferUsage.STORAGE,
  });
  shown.write(0, paintsOf(count));

  const visibility = GPUShaderStage.FRAGMENT;
  const viewDimension = '2d-array';
  // It is written out, because a sampler that reads whole numbers has to be of a sort that does not blend.
  const layout = device.createBindGroupLayout({
    label: 'ground',
    entries: [
      { binding: 0, visibility: visibility | GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
      {
        binding: 1,
        visibility: visibility | GPUShaderStage.VERTEX,
        texture: { sampleType: 'sint', viewDimension },
      },
      { binding: 2, visibility, sampler: { type: 'non-filtering' } },
      { binding: 3, visibility, texture: { sampleType: 'uint', viewDimension } },
      { binding: 4, visibility, buffer: { type: 'read-only-storage' } },
      { binding: 5, visibility, texture: { sampleType: 'float', viewDimension } },
      { binding: 6, visibility, sampler: { type: 'filtering' } },
    ],
  });
  // The tiles fit each other and themselves, so a pixel beyond the edge is the first of the other side.
  const round = { addressModeU: 'repeat', addressModeV: 'repeat' } as const;
  const [heights, histories, sky] = parts.map(({ pool }) => {
    return pool.texture.createView({ dimension: viewDimension });
  }) as [GPUTextureView, GPUTextureView, GPUTextureView];
  const reads = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: eyes.pool.at(0) },
      { binding: 1, resource: heights },
      { binding: 2, resource: device.createSampler(round) },
      { binding: 3, resource: histories },
      { binding: 4, resource: shown.at(0) },
      { binding: 5, resource: sky },
      { binding: 6, resource: device.createSampler({ ...round, magFilter: 'linear', minFilter: 'linear' }) },
    ],
  });
  let sent = 0;
  return {
    count,
    layout,
    reads,
    send(tiles) {
      for (const end = sent + tiles; sent < end; sent += 1) write(sent % count);
    },
  };
}

/** The ground of some tiles, each a grid of so many small squares along its side. */
export async function buildGround(
  chip: Chip,
  { count, layout, reads }: GroundTiles,
  { squares, isPlain = false }: { readonly squares: number; readonly isPlain?: boolean },
): Promise<Shape> {
  const { device } = chip;
  const row = squares + 1;
  const corners = new Uint16Array(6 * squares * squares);
  for (let square = 0; square < squares * squares; square += 1) {
    const first = Math.floor(square / squares) * row + (square % squares);
    corners.set([first, first + 1, first + row, first + row, first + 1, first + row + 1], 6 * square);
  }
  const name = `ground in ${squares} squares${isPlain ? ', plain' : ''}`;
  const indices = makeIndices(chip, `corners of ${name}`, corners);
  const module = await buildShader(chip, 'apps/rig/shapes/ground.wgsl', groundCode + eyeCode);
  const constants = {
    TILES_ACROSS: FIELD.tilesAcross,
    SQUARES: squares,
    SIDE: FIELD.side,
    TALLEST: FIELD.tallest,
    STEPS_A_METRE,
    HISTORIES,
  };
  const pipeline = await device.createRenderPipelineAsync({
    label: name,
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
    vertex: { module, constants },
    fragment: { module, constants, entryPoint: isPlain ? 'plain' : 'lit', targets: INTO_INNER.targets },
    depthStencil: INTO_INNER.depthStencil,
  });
  return (pass) => {
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, reads);
    pass.setIndexBuffer(indices, 'uint16');
    pass.drawIndexed(corners.length, count);
  };
}

/** A picture of so many pixels a side, row by row. Its places are counted in tiles. */
function pictureOf<Picture extends Int16Array<ArrayBuffer> | Uint8Array<ArrayBuffer>>(
  Kind: new (length: number) => Picture,
  pixels: number,
  at: (across: number, down: number) => number,
): Picture {
  const picture = new Kind(pixels * pixels);
  for (let pixel = 0; pixel < picture.length; pixel += 1) {
    picture[pixel] = at((pixel % pixels) / pixels, Math.floor(pixel / pixels) / pixels);
  }
  return picture;
}

function heightInSteps(across: number, down: number): number {
  return Math.round(STEPS_A_METRE * FIELD.tallest * heightAt(across, down));
}

/** Patches that follow the ground, some of them cut by the lines of a grid. */
function historyAt(across: number, down: number): number {
  const band = Math.floor(12 * heightAt(across, down));
  return (5 * band + Math.floor(4 * across) + 4 * Math.floor(4 * down)) % HISTORIES;
}

function skyAt(across: number, down: number): number {
  return Math.round(255 * (0.7 + 0.3 * heightAt(across, down)));
}

/** What each history of each tile shows. */
function paintsOf(tiles: number): Float32Array<ArrayBuffer> {
  const paints = new Float32Array(4 * HISTORIES * tiles);
  for (let at = 0; at < HISTORIES * tiles; at += 1) {
    const [warm, bright] = [(at * 0.6180339887) % 1, (at * 0.7548776662) % 1];
    paints.set([0.3 + 0.35 * warm, 0.34 + 0.2 * bright, 0.24 + 0.2 * warm * bright, 1], 4 * at);
  }
  return paints;
}
