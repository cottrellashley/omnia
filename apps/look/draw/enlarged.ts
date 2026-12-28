import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass, Pass } from '../../../engine/gpu/passes.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import enlargedCode from './enlarged.wgsl?raw';
import type { Size } from './eye.ts';

/** Has some passes draw on a small picture in place of the screen, and adds a last one that lays it over the screen. */
export async function enlarge(
  chip: Chip,
  format: GPUTextureFormat,
  { width, height }: Size,
  passes: readonly Pass[],
): Promise<readonly Pass[]> {
  const { device } = chip;
  chip.held.set('small picture', 4 * width * height);
  const small = device
    .createTexture({
      ...{ label: 'small picture', size: [width, height], format },
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    })
    .createView();
  const module = await buildShader(chip, 'apps/look/draw/enlarged.wgsl', enlargedCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'enlarged',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format }] },
  });
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: small },
      { binding: 1, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
    ],
  });
  const enlarged: DrawPass = {
    name: 'enlarged',
    onto: (view) => ({
      colorAttachments: [{ view, clearValue: [0, 0, 0, 1], loadOp: 'clear', storeOp: 'store' }],
    }),
    draw(pass) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
    },
  };
  return [
    ...passes.map((pass) => ('draw' in pass ? { ...pass, onto: () => pass.onto(small) } : pass)),
    enlarged,
  ];
}
