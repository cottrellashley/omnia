import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import looksCode from './looks.wgsl?raw';

/** How many looks the shader knows. */
const KINDS = 8;

/**
 * So many shaders that this chip has never seen, all built at once, and the pass that draws a square with each. The
 * browser and the driver keep what they have built. So a random number goes into the code of each.
 */
export async function buildLooks(chip: Chip, format: GPUTextureFormat, count: number): Promise<DrawPass> {
  const { device } = chip;
  const across = Math.ceil(Math.sqrt(count));
  const constants = { ACROSS: across, DOWN: Math.ceil(count / across) };
  const pipelines = await Promise.all(
    Array.from({ length: count }, async (_, at) => {
      const code = `${looksCode}\nconst LOOK = ${at % KINDS}; const SALT = ${Math.random().toFixed(12)};`;
      const module = await buildShader(chip, `apps/rig/shapes/looks.wgsl, look ${at % KINDS}`, code);
      return device.createRenderPipelineAsync({
        label: `look ${at}`,
        layout: 'auto',
        vertex: { module, constants },
        fragment: { module, targets: [{ format }] },
        primitive: { topology: 'triangle-strip' },
      });
    }),
  );
  return {
    name: 'looks',
    onto: (view) => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
    draw(pass) {
      for (const [at, pipeline] of pipelines.entries()) {
        pass.setPipeline(pipeline);
        pass.draw(4, 1, 0, at);
      }
    },
  };
}
