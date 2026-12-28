import type { Chip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { BLOTS, makeBlots } from '../draw/blots.ts';
import dawnCode from '../draw/dawn.wgsl?raw';
import type { Size } from '../draw/eye.ts';
import { OVER } from '../draw/ink.ts';
import { add, cross, type Place, times } from '../draw/places.ts';
import sheetCode from './sheet.wgsl?raw';
import skyCode from './sky.wgsl?raw';

/** A body in the picture: where it is, in pixels from the middle, how near, and its radius in pixels. */
export type Body = readonly [number, number, number, number];

/** What the shaders of space know of one picture. Lengths are in units, of which `width` fit into its short side. */
export interface Sky {
  readonly right: Place;
  readonly up: Place;
  readonly toward: Place;
  readonly width: number;
  /** Where the Sun stands in the picture, in pixels from its middle. */
  readonly sun: readonly [number, number];
  readonly turn: number;
  readonly drawnOut: number;
  readonly fall: number;
  readonly gather: number;
  readonly clear: number;
  readonly light: number;
  readonly burns: number;
  readonly beat: number;
  readonly stars: number;
  readonly bodies: readonly Body[];
  /** The mark for a happening that has just passed. Nothing is marked where this is left out. */
  readonly passed?: Passed;
}

/**
 * Where a happening was, in pixels from the middle, how far round it nothing is drawn, and how much of its mark is
 * over.
 */
export type Passed = readonly [number, number, number, number];

const BYTES = 272;
const STARS = 900;

/** What everything in space is drawn on: the dark sheet with its stars, which the Sun can turn to paper. */
export interface Space {
  readonly group: GPUBindGroup;
  pipeline(
    label: string,
    module: GPUShaderModule,
    vertex: string,
    fragment: string,
    constants?: Readonly<Record<string, number>>,
  ): Promise<GPURenderPipeline>;
  drawSheet(pass: GPURenderPassEncoder): void;
  look(sky: Sky): void;
}

/** The text that stands in front of every shader of space. */
export const HEAD = skyCode + dawnCode;

export async function buildSpace(chip: Chip, format: GPUTextureFormat, screen: Size): Promise<Space> {
  const { device } = chip;
  chip.held.set('sky', BYTES);
  const buffer = device.createBuffer({
    ...{ label: 'sky', size: BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
  });
  const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: both, buffer: { type: 'uniform' } },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
    ],
  });
  const group = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer } },
      { binding: 1, resource: blotsOn(chip).createView() },
      { binding: 2, resource: smoothOn(device) },
    ],
  });
  const pipelineLayout = device.createPipelineLayout({ bindGroupLayouts: [layout] });
  const pipeline: Space['pipeline'] = (label, module, vertex, fragment, constants = {}) => {
    return device.createRenderPipelineAsync({
      ...{ label, layout: pipelineLayout, primitive: { topology: 'triangle-strip' } },
      vertex: { module, entryPoint: vertex, constants },
      fragment: { module, entryPoint: fragment, targets: [{ format, blend: OVER }] },
    });
  };
  const sheet = await buildShader(chip, 'apps/look/cloud/sheet.wgsl', HEAD + sheetCode);
  const [pagePipeline, starPipeline] = await Promise.all([
    pipeline('sheet', sheet, 'everywhere', 'shown'),
    pipeline('stars', sheet, 'starred', 'sparkled'),
  ]);
  return {
    group,
    pipeline,
    drawSheet(pass) {
      pass.setBindGroup(0, group);
      pass.setPipeline(pagePipeline);
      pass.draw(3);
      pass.setPipeline(starPipeline);
      pass.draw(4, STARS);
    },
    look: (sky) => device.queue.writeBuffer(buffer, 0, numbersOf(sky, screen)),
  };
}

function numbersOf(sky: Sky, { width, height }: Size): Float32Array<ArrayBuffer> {
  const short = Math.min(width, height);
  const numbers = new Float32Array(BYTES / 4);
  numbers.set([
    ...[...sky.right, short / sky.width, ...sky.up, short / 1600, ...sky.toward, sky.turn],
    ...[width / 2, height / 2, ...sky.sun],
    ...[sky.drawnOut, sky.fall, sky.gather, sky.clear, sky.light, sky.burns, sky.beat, sky.stars],
    ...sky.bodies.flat(),
  ]);
  if (sky.passed) numbers.set(sky.passed, BYTES / 4 - 4);
  return numbers;
}

/** The small picture of blots that every wash is laid with. */
export function blotsOn({ device, held }: Chip): GPUTexture {
  held.set('blots', 4 * BLOTS * BLOTS);
  const blots = device.createTexture({
    label: 'blots',
    size: [BLOTS, BLOTS],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture: blots }, makeBlots(), { bytesPerRow: 4 * BLOTS }, [BLOTS, BLOTS]);
  return blots;
}

export function smoothOn(device: GPUDevice): GPUSampler {
  return device.createSampler({
    ...{ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' },
  });
}

/** The axes of a picture for the two angles that a person turns, and how the picture is rolled, all in degrees. */
export function axesFor(round: number, high: number, roll: number): Pick<Sky, 'right' | 'up' | 'toward'> {
  const [a, b, c] = [round, high, roll].map((degrees) => (degrees * Math.PI) / 180) as [
    number,
    number,
    number,
  ];
  const toward: Place = [Math.cos(b) * Math.sin(a), -Math.cos(b) * Math.cos(a), Math.sin(b)];
  const level: Place = [Math.cos(a), Math.sin(a), 0];
  const steep = cross(toward, level);
  return {
    toward,
    right: add(times(level, Math.cos(c)), times(steep, Math.sin(c))),
    up: add(times(steep, Math.cos(c)), times(level, -Math.sin(c))),
  };
}
