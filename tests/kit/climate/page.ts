import { BYTES_A_MAP, CELLS_ACROSS, CELLS_DOWN } from '../../../contract/climate-page.ts';
import { openChip } from '../../../engine/gpu/chip.ts';
import { makeTexturePool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { CLIMATE } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** One question: a place on a ball of radius 1, the two maps that the date lies between, and how far it has gone. */
export interface Asked {
  readonly at: readonly [x: number, y: number, z: number];
  readonly before: number;
  readonly after: number;
  readonly gone: number;
}

/** What a test can do with the page, from outside the browser. */
export interface ClimatePage {
  /** Puts the cells of some maps on the chip, one map after another, and asks a shader many questions about them. */
  ask(cells: readonly number[], questions: readonly Asked[]): Promise<number[][]>;
}

declare global {
  var climate: ClimatePage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const module = await buildShader(chip, 'tests/kit/climate/ask.wgsl', code, CLIMATE);

globalThis.climate = {
  async ask(cells, questions) {
    const { COPY_DST, COPY_SRC, MAP_READ, STORAGE } = GPUBufferUsage;
    const maps = makeTexturePool(chip, 'maps of a climate', {
      slots: cells.length / BYTES_A_MAP,
      width: CELLS_ACROSS,
      height: CELLS_DOWN,
      format: 'rgba8unorm',
    });
    for (let map = 0; map < cells.length / BYTES_A_MAP; map += 1) {
      maps.write(map, new Uint8Array(cells.slice(map * BYTES_A_MAP, (map + 1) * BYTES_A_MAP)));
    }
    const given = new ArrayBuffer(32 * questions.length);
    const [shares, wholes] = [new Float32Array(given), new Uint32Array(given)];
    for (const [nth, { at, before, after, gone }] of questions.entries()) {
      shares.set([...at, gone], 8 * nth);
      wholes.set([before, after], 8 * nth + 4);
    }
    const size = 16 * questions.length;
    const from = device.createBuffer({ size: given.byteLength, usage: STORAGE | COPY_DST });
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });
    const roundAgain = device.createSampler({
      magFilter: 'linear',
      minFilter: 'linear',
      addressModeU: 'repeat',
      addressModeV: 'repeat',
    });
    const entries = [
      { binding: 0, resource: { buffer: from } },
      { binding: 1, resource: { buffer: to } },
      { binding: 2, resource: maps.texture.createView({ dimension: '2d-array' }) },
      { binding: 3, resource: roundAgain },
    ];
    chip.sending.carry();
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(questions.length / 64));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back]) buffer.destroy();
    maps.texture.destroy();
    return questions.map((_, nth) => told.slice(4 * nth, 4 * nth + 3));
  },
};
