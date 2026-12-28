import { inkAt, type Paints } from '../../kit/looks/themes.ts';
import { DRAWN, EDGES, EYE, FILLED } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import type { Sight } from '../plan/eye.ts';
import type { Plan } from '../plan/plan.ts';
import type { Style } from './finish.ts';
import inkCode from './ink.wgsl?raw';
import { riseInTheMiddle } from './light.ts';
import { LIGHT_FORMAT, type SharedPicture } from './picture.ts';

/* The pass that lays lines of ink over the light, on what stands on the ground. */

/** How wide the pen is, in pixels, where so many of its lines go into the short side of the picture. */
export function penFor([across, down]: Sight['pixels'], pens: number): number {
  return Math.min(WIDEST, Math.max(1, Math.min(across, down) / pens));
}
/** The faces tell of their edges a little further than this. */
const WIDEST = 3.4;

/**
 * How strong the ink is in a picture that is so many metres long. A thing that is only a few pixels wide is not drawn
 * round, or its lines would run together. It is told by its washes alone.
 */
export function strengthAt(long: number): number {
  const part = Math.log(long / WHOLE) / Math.log(FAINT / WHOLE);
  const share = Math.min(1, Math.max(0, part));
  return 1 - 0.8 * share * share * (3 - 2 * share);
}
const [WHOLE, FAINT] = [3000, 40_000];

export interface InkPass {
  readonly pass: DrawPass;
  /** The paints are those of the theme. They give the colour of the ink, and the sight says how strong it is. */
  take(plan: Plan, sight: Sight, style: Style, paints: Paints): void;
  /** Reads this picture from now on, and draws on its light. */
  over(picture: SharedPicture): void;
}

export async function buildInk(chip: Chip, sight: GPUBufferBinding): Promise<InkPass> {
  const { device } = chip;
  const numbers = makeBufferPool(chip, 'ink', { slots: 1, bytes: 16, usage: GPUBufferUsage.UNIFORM });
  const module = await buildShader(chip, 'engine/shared/ink.wgsl', inkCode, EYE, FILLED, DRAWN, EDGES);
  // The colour of the ink is set once for the whole pass. So the fourth number of a pixel is free to say how an edge
  // cuts it.
  const over = { srcFactor: 'constant', dstFactor: 'one-minus-src' } as const;
  const told = { srcFactor: 'one', dstFactor: 'zero' } as const;
  const pipeline = await device.createRenderPipelineAsync({
    label: 'ink',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format: LIGHT_FORMAT, blend: { color: over, alpha: told } }] },
  });
  let onto: GPURenderPassDescriptor;
  let reads: GPUBindGroup;
  let drawn: Sight['pixels'] = [0, 0];
  let isNeeded = false;
  let colour: GPUColor = [0, 0, 0, 1];
  return {
    take(plan, { pixels, inked }, { pens }, paints) {
      [drawn, colour] = [pixels, [...inkAt(riseInTheMiddle(plan), paints), 1]];
      const [{ metre, risen } = { metre: undefined, risen: 0 }] = plan.stays;
      isNeeded = metre !== undefined && inked * risen > 0;
      if (metre === undefined) return;
      const long = Math.max(...pixels) / Math.min(...pixels) / metre;
      const strong = inked * risen * strengthAt(long);
      numbers.write(0, new Float32Array([penFor(pixels, pens), metre, strong, risen]));
    },
    over({ things, rest, depths, light }) {
      const entries = [sight, numbers.at(0), things, rest, depths].map((resource, binding) => ({
        binding,
        resource,
      }));
      onto = { colorAttachments: [{ view: light, loadOp: 'load', storeOp: 'store' }] };
      reads = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
    },
    pass: {
      name: 'ink',
      isNeeded: () => isNeeded,
      onto: () => onto,
      draw(pass) {
        pass.setViewport(0, 0, ...drawn, 0, 1);
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        pass.setBlendConstant(colour);
        pass.draw(3);
      },
    },
  };
}
