import { COVER, DEPTH_FORMAT, EYE, FILLED, FILLED_FORMATS } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Plan } from '../../plan/plan.ts';
import type { CoverStage } from './cover.ts';
import code from './flat.wgsl?raw';
/* SCRATCH: see flat.wgsl. */
export async function buildFlat(chip: Chip, sight: GPUBufferBinding, cover: () => CoverStage) {
  const { device } = chip;
  const told = makeBufferPool(chip, 'flat', { slots: 1, bytes: 16, usage: GPUBufferUsage.UNIFORM });
  const module = await buildShader(chip, 'engine/stages/ground/flat.wgsl', code, EYE, FILLED, COVER);
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: FILLED_FORMATS.map((format) => ({ format })) },
    depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
  });
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let is = false;
  let group: GPUBindGroup;
  return {
    take(plan: Plan) {
      const one = plan.stays[0];
      is = one !== undefined;
      if (!one) return;
      const ball = plan.things.findIndex(({ thing }) => thing === one.of);
      const at = plan.things[ball]!.at;
      const far = Math.hypot(...at);
      const numbers = new Float32Array(4);
      numbers.set([-at[0] / far, -at[1] / far, -at[2] / far]);
      new Uint32Array(numbers.buffer)[3] = ball + 1;
      told.write(0, numbers);
      const { colours, rest } = cover();
      group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [sight, told.at(0), colours, rest, between].map((resource, binding) => ({ binding, resource })) });
    },
    draw(pass: GPURenderPassEncoder) {
      if (!is) return;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
    },
  };
}
