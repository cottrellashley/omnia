import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { bakeHills } from '../../../engine/shared/hills.ts';
import { piecesOfBuildings } from '../../../kit/looks/buildings.ts';
import { numberOfRoofing } from '../../../kit/looks/roofs.ts';
import { numberOfWalls } from '../../../kit/looks/walls.ts';
import { DRAWN, FILLED, NOISE, STRIPES } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** What the chip can be asked. The comments of `ask.wgsl` say what each of them answers. */
export type Asked = 'wall' | 'roof' | 'rim' | 'block' | 'opening' | 'blind' | 'bricks' | 'told';

type Pair = readonly [number, number];
type Three = readonly [number, number, number];

/** A stretch of a wall, seen by somebody and lit by a lamp. Lengths are in metres, and `ask.wgsl` says more of each. */
export interface Stretch {
  readonly begins: Pair;
  readonly pixel: Pair;
  readonly behind: Pair;
  readonly walls: Pair;
  readonly lamp: Three;
  readonly edge: number;
  readonly colour: Three;
  readonly floorHigh: number;
  readonly thing: { readonly middle: Pair; readonly half: Pair; readonly deep: number };
  readonly bays: number;
  readonly pen: number;
  readonly inked: number;
  readonly seed: number;
  readonly sort: string;
  readonly rim?: number;
  /** Whether what stands out of a wall is drawn by itself. */
  readonly isClose: boolean;
}

/** What a test can do with the page, from outside the browser. */
export interface WallsPage {
  /**
   * What each pixel of a picture is like, row by row from below. Each has twelve numbers: its colour and how much of it is
   * glass, the light that it gives and how much of its sky is left, how much of the lamp is, and three that say nothing.
   */
  ask(asked: Asked, stretch: Stretch, size: Pair): Promise<string>;
}

declare global {
  var walls: WallsPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const kit = [FILLED, DRAWN, STRIPES, NOISE, ...piecesOfBuildings()];
const module = await buildShader(chip, 'tests/kit/walls/ask.wgsl', code, ...kit);
const [hills, , cells] = (await bakeHills(chip)) as [GPUTexture, GPUTexture, GPUTexture];
const again = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
const sampler = device.createSampler({ ...again, ...smooth });

const { MAP_READ, COPY_DST, COPY_SRC, STORAGE, UNIFORM } = GPUBufferUsage;
const NUMBERS = 12;

/** To build one takes seconds, so each is built once. */
const built = new Map<string, Promise<GPUComputePipeline>>();
function pipelineFor(asked: Asked, isClose: boolean): Promise<GPUComputePipeline> {
  const name = `${asked} ${isClose}`;
  const pipeline =
    built.get(name) ??
    device.createComputePipelineAsync({
      label: name,
      layout: 'auto',
      compute: { module, entryPoint: asked, constants: { CLOSE: isClose ? 1 : 0 } },
    });
  built.set(name, pipeline);
  return pipeline;
}

globalThis.walls = {
  async ask(asked, stretch, [across, down]) {
    const isWhole = asked === 'wall' || asked === 'roof';
    const sort = asked === 'roof' ? numberOfRoofing(stretch.sort, true) : numberOfWalls(stretch.sort);
    const given = numbersOf(stretch, across, sort);
    const from = device.createBuffer({ size: given.byteLength, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const size = 4 * NUMBERS * across * down;
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    // Only a whole wall or roof has patterns on it.
    const buffers = [from, to].map((buffer) => ({ buffer }));
    const reads = isWhole ? [...buffers, sampler, hills.createView()] : buffers;
    const pipeline = await pipelineFor(asked, stretch.isClose);
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    // The stones of a roof are cells.
    const stones = asked === 'roof' ? [{ binding: 5, resource: cells.createView() }] : [];
    const entries = [...reads.map((resource, binding) => ({ binding, resource })), ...stones];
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

/** The stretch in the order of `Asked` in the shader. */
function numbersOf(stretch: Stretch, across: number, sort: number): ArrayBuffer {
  const { begins, pixel, behind, walls, lamp, edge, colour, floorHigh, thing, bays, pen, inked } = stretch;
  const { middle, half, deep } = thing;
  const buffer = new ArrayBuffer(112);
  new Float32Array(buffer).set([
    ...[...begins, ...pixel, ...behind, ...walls, ...lamp, edge, ...colour, floorHigh],
    ...[...middle, ...half, deep, bays, pen, inked],
  ]);
  new Uint32Array(buffer).set([across, stretch.seed, sort], 24);
  new Float32Array(buffer).set([stretch.rim ?? 0], 27);
  return buffer;
}

function inBase64(bytes: Uint8Array): string {
  let letters = '';
  for (let at = 0; at < bytes.length; at += 32_768) {
    letters += String.fromCharCode(...bytes.subarray(at, at + 32_768));
  }
  return btoa(letters);
}
