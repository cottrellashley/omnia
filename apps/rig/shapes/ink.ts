import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import inkCode from './ink.wgsl?raw';
import type { Inner } from './surfaces.ts';

/** The last pass: colour, ink where two things meet, and the gas in front of them. Its picture may have any size. */
export async function buildInk(
  chip: Chip,
  inner: Pick<Inner, 'colours' | 'identities'>,
  gas: GPUTexture,
  format: GPUTextureFormat,
): Promise<(name: string, onto: (screen: GPUTextureView) => GPUTextureView) => DrawPass> {
  const { device } = chip;
  const module = await buildShader(chip, 'apps/rig/shapes/ink.wgsl', inkCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'ink',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format }] },
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: inner.colours.createView() },
      { binding: 1, resource: inner.identities.createView() },
      { binding: 2, resource: gas.createView() },
      { binding: 3, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
    ],
  });
  return (name, onto) => ({
    name,
    onto: (screen) => ({ colorAttachments: [{ view: onto(screen), loadOp: 'clear', storeOp: 'store' }] }),
    draw(pass) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      pass.draw(3);
    },
  });
}
