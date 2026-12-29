import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { makePrints } from '../../../engine/shared/prints.ts';
import { PRINTED } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** A place on a ground, and how a print lies there. */
export interface OnPrint {
  readonly at: readonly [across: number, up: number];
  /** After how many metres the ground begins again. */
  readonly round: number;
  readonly pixel: number;
  readonly turn: readonly [along: number, across: number];
}

/** What a test can do with the page, from outside the browser. */
export interface PrintsPage {
  /** 40 numbers for each place, in the order of `Told` in the shader. */
  ask(places: readonly OnPrint[]): Promise<number[]>;
}

declare global {
  var prints: PrintsPage;
}

const WORDS_ASKED = 6;
const WORDS_TOLD = 40;

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const { prints, plates } = await makePrints(chip);
const module = await buildShader(chip, 'tests/kit/prints/ask.wgsl', code, PRINTED);
const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });
const roundAgain = device.createSampler({
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
});

globalThis.prints = {
  async ask(places) {
    const { COPY_DST, COPY_SRC, MAP_READ, STORAGE } = GPUBufferUsage;
    const given = new Float32Array(
      places.flatMap(({ at, round, pixel, turn }) => [...at, round, pixel, ...turn]),
    );
    if (given.length !== WORDS_ASKED * places.length) throw new Error('A place has six numbers.');
    const size = 4 * WORDS_TOLD * places.length;
    const from = device.createBuffer({ size: given.byteLength, usage: STORAGE | COPY_DST });
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const views = [prints, plates].map((one) => one.createView({ dimension: '2d-array' }));
    const reads = [roundAgain, ...views, { buffer: from }, { buffer: to }];
    const entries = reads.map((resource, binding) => ({ binding, resource }));
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(places.length / 16));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back]) buffer.destroy();
    return told;
  },
};
