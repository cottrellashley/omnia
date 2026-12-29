import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { LOOKS_OF_GROUNDS } from '../../../kit/looks/cover.ts';
import { GROUNDS } from '../../../kit/looks/grounds.ts';
import { EYE, LAID, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

type Pair = readonly [number, number];

/** A piece of ground, seen from straight above. Lengths are in metres, and `ask.wgsl` says more of each. */
export interface Piece {
  /** The name of its look. */
  readonly look: string;
  readonly corner: Pair;
  readonly begins: Pair;
  readonly pixel: number;
  /** How wide the way is and how long. A patch has 0 there. */
  readonly way: Pair;
  readonly chance: number;
  readonly year: readonly [number, number, number, number];
}

/** What a test can do with the page, from outside the browser. */
export interface GroundsPage {
  /** The colour of each pixel and how much it shines, row by row. */
  ask(piece: Piece, size: Pair): Promise<string>;
}

declare global {
  var grounds: GroundsPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const pieces = [EYE, LAID, NOISE, STRIPES, LOOKS_OF_GROUNDS];
const module = await buildShader(chip, 'tests/kit/grounds/ask.wgsl', code, ...pieces);
const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });
const [hills, , cells] = (await bakeHills(chip)) as [GPUTexture, GPUTexture, GPUTexture];
const again = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
const sampler = device.createSampler({ ...again, ...smooth });
const { MAP_READ, COPY_DST, COPY_SRC, STORAGE, UNIFORM } = GPUBufferUsage;

globalThis.grounds = {
  async ask({ look, corner, begins, pixel, way, chance, year }, [across, down]) {
    const given = new ArrayBuffer(64);
    new Float32Array(given).set([...corner, ...begins, ...year, pixel, ...way, chance]);
    new Uint32Array(given).set([across, GROUNDS.findIndex(({ name }) => name === look)], 12);
    const from = device.createBuffer({ size: given.byteLength, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const size = 16 * across * down;
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    const reads = [
      [0, { buffer: from }],
      [1, { buffer: to }],
      [2, sampler],
      [3, hills.createView()],
      [5, cells.createView()],
    ] as const;
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const entries = reads.map(([binding, resource]) => ({ binding, resource }));
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(across / 8), Math.ceil(down / 8));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = inBase64(new Uint8Array(back.getMappedRange()));
    for (const buffer of [from, to, back]) buffer.destroy();
    return told;
  },
};

function inBase64(bytes: Uint8Array): string {
  let letters = '';
  for (let at = 0; at < bytes.length; at += 32_768) {
    letters += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  }
  return btoa(letters);
}
