import { openChip } from '../../../engine/gpu/chip.ts';
import { fixPasses } from '../../../engine/gpu/passes.ts';
import { makeInnerPicture } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import toneCode from '../../../engine/gpu/tone.wgsl?raw';
import { makeBillows } from '../../../engine/stages/space/billows.ts';
import type { Size } from '../../../engine/stages/space/lens.ts';
import { buildSpace } from '../../../engine/stages/space/space.ts';
import type { SpaceSeen } from '../../../engine/stages/space/write.ts';
import { pixelsOf } from '../../photographs/pixels.ts';

declare global {
  var measureBillows: () => Promise<{ mean: number; stray: number }[][]>;
  var drawSpace: (seen: SpaceSeen, size: Size) => Promise<{ pixels: string; ms: number }>;
}

globalThis.drawSpace = async (seen, size) => {
  const chip = await openChip();
  const { device } = chip;
  const { across: width, down: height } = size;
  const light = makeInnerPicture(chip, 'light', { width, height, format: 'rgba16float' });
  const view = light.createView();
  const space = await buildSpace(chip, size, view, 'rgba16float');
  const toneShader = await buildShader(chip, 'engine/gpu/tone.wgsl', toneCode);
  const format = 'rgba8unorm';
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module: toneShader },
    fragment: { module: toneShader, targets: [{ format }] },
  });
  const reads = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: view }] });
  const screen = device.createTexture({
    size: [width, height],
    format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  const draw = fixPasses(
    chip,
    [
      { name: 'behind', onto: () => ({ colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] }), draw() {} },
      ...space.passes,
      {
        name: 'tone',
        onto: (onto) => ({ colorAttachments: [{ view: onto, loadOp: 'clear', storeOp: 'store' }] }),
        draw(pass) {
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, reads);
          pass.draw(3);
        },
      },
    ],
    () => {},
  );
  space.show(seen);
  const start = performance.now();
  draw(screen);
  const { pixels } = await pixelsOf(device, screen);
  const ms = performance.now() - start;
  let text = '';
  for (let at = 0; at < pixels.length; at += 32768) text += String.fromCharCode(...pixels.subarray(at, at + 32768));
  device.destroy();
  return { pixels: btoa(text), ms };
};

/** What the cube of billows holds on the whole, and how far it strays from that, squared: for each of its halvings. */
globalThis.measureBillows = async () => {
  const chip = await openChip();
  const { device } = chip;
  const { view } = await makeBillows(chip);
  const code = `
    @group(0) @binding(0) var cube: texture_3d<f32>;
    @group(0) @binding(1) var<storage, read_write> values: array<u32>;
    override level = 0;
    @compute @workgroup_size(4, 4, 4)
    fn copy(@builtin(global_invocation_id) at: vec3u) {
      let side = textureDimensions(cube, level).x;
      values[at.x + side * (at.y + side * at.z)] = pack4x8unorm(textureLoad(cube, at, level));
    }`;
  const module = await buildShader(chip, 'tests/gpu/space/copy.wgsl', code);
  const found: { mean: number; stray: number }[][] = [];
  for (let level = 0; level < 6; level += 1) {
    const side = 128 / 2 ** level;
    const size = side ** 3 * 4;
    const values = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    const read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, constants: { level } },
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: view },
          { binding: 1, resource: { buffer: values } },
        ],
      }),
    );
    pass.dispatchWorkgroups(side / 4, side / 4, side / 4);
    pass.end();
    encoder.copyBufferToBuffer(values, 0, read, 0, size);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(read.getMappedRange());
    found.push(
      [0, 1, 2, 3].map((channel) => {
        let [sum, squares] = [0, 0];
        for (let at = channel; at < bytes.length; at += 4) {
          const value = (bytes[at] as number) / 255;
          sum += value;
          squares += value * value;
        }
        const count = bytes.length / 4;
        return { mean: sum / count, stray: squares / count - (sum / count) ** 2 };
      }),
    );
  }
  device.destroy();
  return found;
};
