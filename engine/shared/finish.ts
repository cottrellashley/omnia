import { DRAWN, EDGES } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import type { Sight } from '../plan/eye.ts';
import finishCode from './finish.wgsl?raw';
import type { SharedPicture } from './picture.ts';
import type { ThemeOnChip } from './theme.ts';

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
  /** `focus` is that of the theme, for a picture that is drawn and not seen by a camera. */
  take(
    style: Style,
    sight: Pick<Sight, 'pixels' | 'drawn'>,
    screen: readonly [width: number, height: number],
    focus?: number,
  ): void;
  /** Reads this picture from now on. */
  over(picture: SharedPicture): void;
}

export async function buildFinish(
  chip: Chip,
  format: GPUTextureFormat,
  theme: ThemeOnChip,
): Promise<FinishPass> {
  const { device } = chip;
  const numbers = makeBufferPool(chip, 'finish', { slots: 1, bytes: 48, usage: GPUBufferUsage.UNIFORM });
  const module = await buildShader(chip, 'engine/shared/finish.wgsl', finishCode, EDGES, DRAWN);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'finish',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format }] },
  });
  const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let reads: GPUBindGroup;
  return {
    take({ ink, line, bright }, { pixels, drawn }, screen, focus = 0) {
      const more = [ink, line, bright, drawn, drawn * focus * Math.min(...pixels), 0, 0, 0];
      numbers.write(0, new Float32Array([...pixels, ...screen, ...more]));
    },
    over({ light, things }) {
      const entries = [numbers.at(0), light, things, smooth, theme.numbers].map((resource, binding) => ({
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
