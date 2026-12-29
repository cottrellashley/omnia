import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { LOOKS_OF_GROUNDS } from '../../../kit/looks/cover.ts';
import { EYE, LAID, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** A spot of a street: all lengths are in metres. */
export interface OnStreet {
  readonly wide: number;
  readonly long: number;
  readonly along: number;
  /** How far to the left of its middle. */
  readonly left: number;
  readonly pixel: number;
  /** How far the lamps have come out that throw a light of their own, from 0 to 1. */
  readonly out: number;
}

/** What a test can do with the page, from outside the browser. */
export interface LampsPage {
  /** How much light the rule of the street lamps gives to each spot. */
  ask(spots: readonly OnStreet[]): Promise<number[]>;
}

declare global {
  var lamps: LampsPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const pieces = [EYE, LAID, NOISE, STRIPES, LOOKS_OF_GROUNDS];
const module = await buildShader(chip, 'tests/kit/lamps/ask.wgsl', code, ...pieces);
const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });

globalThis.lamps = {
  async ask(spots) {
    const { COPY_DST, COPY_SRC, MAP_READ, STORAGE } = GPUBufferUsage;
    const given = new Float32Array(
      spots.flatMap(({ wide, long, along, left, pixel, out }) => [wide, along, left, pixel, out, long, 0, 0]),
    );
    const size = 4 * spots.length;
    const from = device.createBuffer({ size: given.byteLength, usage: STORAGE | COPY_DST });
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const entries = [from, to].map((buffer, binding) => ({ binding, resource: { buffer } }));
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(spots.length / 64));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back]) buffer.destroy();
    return told;
  },
};
