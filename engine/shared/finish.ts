import { EDGES } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import finishCode from './finish.wgsl?raw';
import type { SharedPicture } from './picture.ts';

/* The last pass of every picture: from light to what a screen shows, with ink. */

/** What of the look can be changed without a new shader. */
export interface Style {
  /** How strong the outline round each thing is inked, from 0 to 1. */
  readonly ink: number;
  /** How wide it is, in pixels of the screen. */
  readonly line: number;
  /** How much light reaches the eye, against what the picture holds. */
  readonly bright: number;
  /** How many lines of the pen go into the short side of a picture in ink and colour. A pen is never under a pixel wide. */
  readonly pens: number;
}

/** No ink, and light as a camera has it. */
export const NATURAL: Style = { ink: 0, line: 1.5, bright: 1.65, pens: 720 };

export interface FinishPass {
  readonly pass: DrawPass;
  /** `drawn` is how far the picture has gone to ink and colour. */
  take(
    style: Style,
    pixels: readonly [width: number, height: number],
    screen: readonly [width: number, height: number],
    drawn: number,
  ): void;
  /** Reads this picture from now on. */
  over(picture: SharedPicture): void;
}

export async function buildFinish(chip: Chip, format: GPUTextureFormat): Promise<FinishPass> {
  const { device } = chip;
  const numbers = makeBufferPool(chip, 'finish', { slots: 1, bytes: 32, usage: GPUBufferUsage.UNIFORM });
  const module = await buildShader(chip, 'engine/shared/finish.wgsl', finishCode, EDGES);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'finish',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format }] },
  });
  const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let reads: GPUBindGroup;
  return {
    take({ ink, line, bright }, pixels, screen, drawn) {
      numbers.write(0, new Float32Array([...pixels, ...screen, ink, line, bright, drawn]));
    },
    over({ light, things }) {
      const entries = [numbers.at(0), light, things, smooth].map((resource, binding) => ({
        binding,
        resource,
      }));
      reads = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
    },
    pass: {
      name: 'finish',
      onto: (view) => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        pass.draw(3);
      },
    },
  };
}
