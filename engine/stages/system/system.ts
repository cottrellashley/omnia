import { EYE } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { type BufferPool, makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import { LINE_ENDS, type Plan, SIGN } from '../../plan/plan.ts';
import ejectaCode from './ejecta.wgsl?raw';
import glareCode from './glare.wgsl?raw';
import marksCode from './marks.wgsl?raw';
import { POINT, RING, SystemNumbers, TRACERS } from './numbers.ts';
import orbitsCode from './orbits.wgsl?raw';
import thinCode from './thin.wgsl?raw';

/*
 * The System stage: what is thin in space. That is the orbits that things go round on, the marks of what is too small to
 * be seen, and the glare of lamps. The balls themselves are drawn by the Surface stage, near and far alike.
 */

export interface SystemStage {
  /** Built once behind the first picture with a spray. Call over again with the current depths. */
  buildEjecta(): Promise<void>;
  /** Takes in the orbits, the marks and the lamps of a plan. They are drawn until the next plan comes. */
  take(plan: Plan, screen: Sight): void;
  /** Reads from now on in this picture how deep everything lies. */
  over(depths: GPUTextureView): void;
  /** Adds the glare to the light, in the pass that works the light out. */
  glare(pass: GPURenderPassEncoder): void;
  /** Lays the lines and the marks over the finished picture, at the size of the screen, in the pass that shows it. */
  lines(pass: GPURenderPassEncoder): void;
}

/** What it is built for: how the inner picture and the screen see, and the formats of the light and of the screen. */
export interface SystemFor {
  readonly below: GPUBufferBinding;
  readonly screen: GPUBufferBinding;
  readonly light: GPUTextureFormat;
  readonly shown: GPUTextureFormat;
}

/** What is laid over a picture covers a share of it, and what shines adds to it. Both follow from one rule. */
const COVERS: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
const LAID_OVER: GPUBlendState = { color: COVERS, alpha: COVERS };

const THIN = { file: 'engine/stages/system/thin.wgsl', code: thinCode };

export async function buildSystem(chip: Chip, { below, screen, light, shown }: SystemFor) {
  const { device } = chip;
  const numbers = new SystemNumbers();
  const pool = (name: string, { bytes }: { readonly bytes: number }) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage: GPUBufferUsage.STORAGE });
  };
  const orbits = pool('orbits', numbers.orbits);
  const marks = pool('marks', numbers.marks);
  const glares = pool('glares', numbers.glares);
  let ejecta: { pipeline: GPURenderPipeline; buffer: BufferPool } | undefined;

  // The fourth number of a pixel is left as it is. In the picture of light it belongs to the ink.
  const writeMask = GPUColorWrite.RED | GPUColorWrite.GREEN | GPUColorWrite.BLUE;
  const build = async (
    label: string,
    [code, ...pieces]: readonly [string, ...(typeof EYE)[]],
    format: GPUTextureFormat,
    constants: Record<string, number>,
  ) => {
    const module = await buildShader(chip, `engine/stages/system/${label}.wgsl`, code, ...pieces);
    return device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, constants },
      fragment: { module, constants, targets: [{ format, blend: LAID_OVER, writeMask }] },
      primitive: { topology: 'triangle-strip' },
    });
  };
  const [drawsOrbits, drawsMarks, drawsGlare] = await Promise.all([
    build('orbits', [orbitsCode, EYE, THIN], shown, { SIGN, LINE_ENDS }),
    build('marks', [marksCode, EYE, THIN], shown, { SIGN, RING, POINT }),
    build('glare', [glareCode, EYE], light, {}),
  ]);
  const reads = (pipeline: GPURenderPipeline, ...all: readonly GPUBindingResource[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  let read: Record<'orbits' | 'marks' | 'glare', GPUBindGroup> & { ejecta?: GPUBindGroup };
  const all = ({ at }: BufferPool) => at(0);
  const stage: SystemStage = {
    async buildEjecta() {
      const pipeline = await build('ejecta', [ejectaCode, EYE], light, { TRACERS });
      ejecta = { pipeline, buffer: pool('ejecta', numbers.ejecta) };
    },
    take(plan, sight) {
      numbers.take(plan, sight);
      orbits.write(0, numbers.orbits.written);
      marks.write(0, numbers.marks.written);
      glares.write(0, numbers.glares.written);
      if (numbers.ejecta.count > 0) ejecta?.buffer.write(0, numbers.ejecta.written);
    },
    over(depths) {
      read = {
        orbits: reads(drawsOrbits, screen, below, depths, all(orbits)),
        marks: reads(drawsMarks, screen, below, depths, all(marks)),
        glare: reads(drawsGlare, below, all(glares), depths),
        ...(ejecta && { ejecta: reads(ejecta.pipeline, below, all(ejecta.buffer), depths) }),
      };
    },
    glare(pass) {
      if (numbers.ejecta.count > 0 && ejecta && read.ejecta) {
        pass.setPipeline(ejecta.pipeline);
        pass.setBindGroup(0, read.ejecta);
        pass.draw(4, numbers.ejecta.count * TRACERS);
      }
      if (numbers.glares.count === 0) return;
      pass.setPipeline(drawsGlare);
      pass.setBindGroup(0, read.glare);
      pass.draw(4, numbers.glares.count);
    },
    lines(pass) {
      if (numbers.orbits.count > 0) {
        pass.setPipeline(drawsOrbits);
        pass.setBindGroup(0, read.orbits);
        for (const [at, pieces] of numbers.pieces.entries()) pass.draw(2 * (pieces + 1), 1, 0, at);
      }
      if (numbers.marks.count > 0) {
        pass.setPipeline(drawsMarks);
        pass.setBindGroup(0, read.marks);
        pass.draw(4, numbers.marks.count);
      }
    },
  };
  return stage;
}
