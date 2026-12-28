import { FILLED_FORMATS } from '../../../kit/shaders/pieces.ts';
import plain from './plain.wgsl?raw';

/** The side of the brick that the pass reads, and how many copies it has, each half as large as the one before. */
const [SIDE, COPIES] = [64, 4];

/** Builds a pass of a fixed weight. What it gives back draws it once, and tells how long that took in milliseconds. */
export async function buildPlain(device: GPUDevice, { width, height }: { width: number; height: number }) {
  const module = device.createShaderModule({ label: 'plain.wgsl', code: plain });
  const pipeline = await device.createRenderPipelineAsync({
    label: 'plain',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: FILLED_FORMATS.map((format) => ({ format })) },
  });
  const views = FILLED_FORMATS.map((format) => {
    const usage = GPUTextureUsage.RENDER_ATTACHMENT;
    return device.createTexture({ label: 'plain', size: [width, height], format, usage }).createView();
  });
  const again = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
  const softly = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: brickOf(device).createView() },
      { binding: 1, resource: device.createSampler({ ...again, ...softly }) },
    ],
  });
  return async () => {
    const from = performance.now();
    const encoder = device.createCommandEncoder({ label: 'plain' });
    const pass = encoder.beginRenderPass({
      colorAttachments: views.map((view) => ({ view, loadOp: 'clear', storeOp: 'store' })),
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    return performance.now() - from;
  };
}

/** A brick of numbers without a pattern, the same on every machine. */
function brickOf(device: GPUDevice): GPUTexture {
  const brick = device.createTexture({
    label: 'a brick without a pattern',
    size: [SIDE, SIDE, SIDE],
    dimension: '3d',
    format: 'rgba8snorm',
    mipLevelCount: COPIES,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  for (let copy = 0; copy < COPIES; copy += 1) {
    const side = SIDE >> copy;
    const numbers = Int8Array.from({ length: 4 * side ** 3 }, (_, at) => ((at * 7919) % 255) - 127);
    const rows = { bytesPerRow: 4 * side, rowsPerImage: side };
    device.queue.writeTexture({ texture: brick, mipLevel: copy }, numbers, rows, [side, side, side]);
  }
  return brick;
}
