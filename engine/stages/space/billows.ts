import type { Chip } from '../../gpu/chip.ts';
import { buildShader } from '../../gpu/shaders.ts';
import billowsCode from './billows.wgsl?raw';
import halvedCode from './halved.wgsl?raw';

/** The cube of billows has so many pixels each way, and is halved until only 4 are left. */
export const BILLOWS = { side: 64, levels: 5 } as const;
/** The shaders work out so many pixels each way together. */
const TOGETHER = 4;

export interface Billows {
  readonly view: GPUTextureView;
  readonly sampler: GPUSampler;
}

/** Works out the cube of billows on the chip. It is done once, before the first picture. */
export async function makeBillows(chip: Chip): Promise<Billows> {
  const { device } = chip;
  const [filling, halving] = await Promise.all(
    [
      ['billows', billowsCode],
      ['halved', halvedCode],
    ].map(async ([name, code]) => {
      const module = await buildShader(chip, `engine/stages/space/${name}.wgsl`, code as string);
      return await device.createComputePipelineAsync({
        label: name as string,
        layout: 'auto',
        compute: { module },
      });
    }),
  );
  const { side, levels } = BILLOWS;
  const cube = device.createTexture({
    label: 'billows',
    dimension: '3d',
    size: [side, side, side],
    mipLevelCount: levels,
    format: 'rgba8unorm',
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
  });
  const views = Array.from({ length: levels }, (_, level) => {
    return cube.createView({ baseMipLevel: level, mipLevelCount: 1 });
  });
  const encoder = device.createCommandEncoder({ label: 'billows' });
  const pass = encoder.beginComputePass({ label: 'billows' });
  for (const [level, view] of views.entries()) {
    const pipeline = (level === 0 ? filling : halving) as GPUComputePipeline;
    const read = level === 0 ? [view] : [views[level - 1] as GPUTextureView, view];
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: read.map((resource, binding) => ({ binding, resource })),
      }),
    );
    const groups = side / 2 ** level / TOGETHER;
    pass.dispatchWorkgroups(groups, groups, groups);
  }
  pass.end();
  device.queue.submit([encoder.finish()]);
  const sampler = device.createSampler({
    label: 'billows',
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    addressModeW: 'repeat',
  });
  return { view: cube.createView(), sampler };
}
