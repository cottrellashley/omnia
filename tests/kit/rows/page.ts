import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { piecesOfBuildings } from '../../../kit/looks/buildings.ts';
import { DRAWN, FILLED, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

type Pair = readonly [number, number];
type Three = readonly [number, number, number];

/** A block seen from above. Lengths are in metres, and `ask.wgsl` says more of each. */
export interface Block {
  readonly begins: Pair;
  readonly behind: Pair;
  readonly right: Pair;
  readonly below: Pair;
  readonly lamp: Three;
  readonly high: number;
  readonly roof: Three;
  readonly pixel: number;
  readonly walls: Three;
  readonly large: number;
  readonly seed: number;
  readonly pen: number;
  readonly inked: number;
}

/** What the chip can be asked. The comments of `ask.wgsl` say what each of them answers. */
export type Asked = 'roofs' | 'lots' | 'met';

/** What a test can do with the page, from outside the browser. */
export interface RowsPage {
  /** What each pixel is like, row by row from above. Each has twelve numbers, in the order of `Painted` in the kit. */
  ask(asked: Asked, block: Block, size: Pair): Promise<string>;
}

declare global {
  var rows: RowsPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const kit = [FILLED, DRAWN, STRIPES, NOISE, ...piecesOfBuildings()];
const module = await buildShader(chip, 'tests/kit/rows/ask.wgsl', code, ...kit);
const [hills] = (await bakeHills(chip)) as [GPUTexture];
const again = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const sampler = device.createSampler({
  ...again,
  magFilter: 'linear',
  minFilter: 'linear',
  mipmapFilter: 'linear',
});
const pipelineOf = (entryPoint: string) => {
  const constants = { CLOSE: 0 };
  return device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint, constants } });
};
const pipelines = {
  roofs: await pipelineOf('roofs'),
  lots: await pipelineOf('lots'),
  met: await pipelineOf('met'),
};
const { MAP_READ, COPY_DST, COPY_SRC, STORAGE, UNIFORM } = GPUBufferUsage;
const NUMBERS = 12;

globalThis.rows = {
  async ask(asked, block, [across, down]) {
    const given = numbersOf(block, across);
    const from = device.createBuffer({ size: given.byteLength, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const size = 4 * NUMBERS * across * down;
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    const buffers = [from, to].map((buffer) => ({ buffer }));
    const reads = asked === 'roofs' ? [...buffers, sampler, hills.createView()] : buffers;
    const pipeline = pipelines[asked];
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const entries = reads.map((resource, binding) => ({ binding, resource }));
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

/** The block in the order of `Asked` in the shader. */
function numbersOf(block: Block, across: number): ArrayBuffer {
  const { begins, behind, right, below, lamp, high, roof, pixel, walls, large, seed, pen, inked } = block;
  const buffer = new ArrayBuffer(96);
  new Float32Array(buffer).set([
    ...[...begins, ...behind, ...right, ...below],
    ...[...lamp, high, ...roof, pixel, ...walls, large],
  ]);
  new Uint32Array(buffer).set([across, seed], 20);
  new Float32Array(buffer).set([pen, inked], 22);
  return buffer;
}

function inBase64(bytes: Uint8Array): string {
  let letters = '';
  for (let at = 0; at < bytes.length; at += 32_768) {
    letters += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  }
  return btoa(letters);
}
