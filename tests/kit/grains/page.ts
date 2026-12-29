import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { numberOfLook, piecesOfLooks } from '../../../kit/looks/looks.ts';
import { CLIMATE, NOISE } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** What a test can do with the page, from outside the browser. */
export interface GrainsPage {
  /**
   * How the ground of a body with a look goes on below the pixels of a map that are so large, in a picture whose pixels are
   * so large, both in radii. Where `mapped` is 0 it is asked for the capes of a ragged coast instead. Each spot has four numbers: how the ground leans, and how much brighter it is than the map says.
   */
  ask(look: string, mapped: number, pixel: number): Promise<number[]>;
}

declare global {
  var grains: GrainsPage;
}

/** So many spots lie side by side, and as many over each other. */
const SIDE = 64;

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const module = await buildShader(chip, 'tests/kit/grains/ask.wgsl', code, NOISE, CLIMATE, ...piecesOfLooks());
const [hills, , cells] = (await bakeHills(chip)) as [GPUTexture, GPUTexture, GPUTexture];
const again = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
const sampler = device.createSampler({ ...again, ...smooth });
const pipeline = await device.createComputePipelineAsync({
  label: 'the ground below a map',
  layout: 'auto',
  compute: { module, entryPoint: 'ask', constants: { SIDE } },
});

const { MAP_READ, COPY_DST, COPY_SRC, STORAGE, UNIFORM } = GPUBufferUsage;

globalThis.grains = {
  async ask(look, mapped, pixel) {
    const given = new ArrayBuffer(16);
    new Uint32Array(given).set([numberOfLook(look)]);
    new Float32Array(given).set([mapped, pixel], 1);
    const from = device.createBuffer({ size: given.byteLength, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const size = 16 * SIDE * SIDE;
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    const entries = [
      { binding: 0, resource: { buffer: from } },
      { binding: 1, resource: { buffer: to } },
      { binding: 2, resource: sampler },
      { binding: 3, resource: hills.createView() },
      { binding: 5, resource: cells.createView() },
    ];
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(SIDE / 8, SIDE / 8);
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back]) buffer.destroy();
    return told;
  },
};
