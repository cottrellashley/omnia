import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { buildCrowns } from '../../../engine/stages/ground/crowns.ts';
import { countsOf, growthIn } from '../../../kit/looks/plants.ts';
import { CROWDS, CROWNS, FILES, LEAVES, LIVES } from '../../../kit/shaders/pieces.ts';
import { modelsForChip } from '../../../kit/templates/crowd/models.ts';
import code from './ask.wgsl?raw';
import spraysCode from './sprays.wgsl?raw';

/** Somebody who walks: how far it has come, how fast it goes, and how many times as high as its shape it is. */
export interface Walks {
  readonly behind: number;
  readonly speed: number;
  readonly high: number;
  /** The row of the first face of its shape among the models, and how many faces that has. */
  readonly first: number;
  readonly many: number;
}

/** What a test can do with the page, from outside the browser. */
export interface MetPage {
  /** The largest picture of a crown, as text in base 64: four bytes for each pixel, from the top left on. */
  crown(which: number): Promise<string>;
  /** All pieces of its wood, the greatest first, six words for each, as `told_strip` in `leaves.wgsl` lays them down. */
  wood(which: number): Promise<readonly number[]>;
  /** Where the corners of its faces lie, one after the other, in metres. */
  pose(walks: Walks): Promise<readonly (readonly number[])[]>;
  /** The leaves or the stalks of a crown that has them along stalks, 12 numbers for each, as `sprays.wgsl` beside this says. */
  spray(which: number, what: 'leaves' | 'stalks'): Promise<readonly (readonly number[])[]>;
  /** How far inside an outline the middles of 64 times 64 squares lie. */
  outline(which: number): Promise<readonly number[]>;
}

declare global {
  var met: MetPage;
}

const WORDS_A_STRIP = 6;
/** So many numbers `sprays.wgsl` tells of each leaf, and of each stalk. */
const NUMBERS = 12;

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
const asks = await buildShader(chip, 'tests/kit/met/ask.wgsl', code, FILES, CROWDS, LIVES);
const sprays = await buildShader(chip, 'tests/kit/met/sprays.wgsl', spraysCode, LEAVES);
const paint = await buildCrowns(chip);
const { leaves, wood } = await paint(CROWNS.many);
const { rows } = await modelsForChip(async () => {});
const models = device.createBuffer({ size: rows.byteLength, usage: STORAGE | COPY_DST });
device.queue.writeBuffer(models, 0, rows);

/**
 * Has a shader fill so many bytes, and gives them. The list that it fills is the second thing that it is given, or the only
 * one.
 */
async function filled(
  entryPoint: 'crown' | 'wood' | 'pose' | 'leaves' | 'stalks' | 'outline',
  bytes: number,
  given: readonly GPUBindingResource[],
  { groups, constants = {} }: { groups: readonly [number, number]; constants?: Record<string, number> },
): Promise<ArrayBuffer> {
  const module = given.length === 0 ? sprays : asks;
  const into = device.createBuffer({ size: bytes, usage: STORAGE | COPY_SRC });
  const back = device.createBuffer({ size: bytes, usage: COPY_DST | MAP_READ });
  const pipeline = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module, entryPoint, constants },
  });
  const all = [...given.slice(0, 1), { buffer: into }, ...given.slice(1)];
  const entries = all.map((resource, binding) => ({ binding, resource }));
  const work = device.createCommandEncoder();
  const pass = work.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
  pass.dispatchWorkgroups(...groups);
  pass.end();
  work.copyBufferToBuffer(into, 0, back, 0, bytes);
  device.queue.submit([work.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const told = back.getMappedRange().slice(0);
  for (const buffer of [into, back]) buffer.destroy();
  return told;
}

globalThis.met = {
  async crown(which) {
    const groups = [CROWNS.side / 8, CROWNS.side / 8] as const;
    const told = await filled('crown', 4 * CROWNS.side ** 2, [leaves], {
      groups,
      constants: { CROWN: which },
    });
    const bytes = new Uint8Array(told);
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return btoa(text);
  },
  async wood(which) {
    const words = WORDS_A_STRIP * CROWNS.wood;
    const groups = [Math.ceil(words / 64), 1] as const;
    const told = await filled('wood', 4 * words, [wood], { groups, constants: { FIRST: which * words } });
    return [...new Uint32Array(told)];
  },
  async pose({ behind, speed, high, first, many }) {
    const walks = device.createBuffer({ size: 16, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(walks, 0, new Float32Array([behind, speed, high]));
    device.queue.writeBuffer(walks, 12, Uint32Array.of(first));
    const groups = [Math.ceil((4 * many) / 64), 1] as const;
    const told = new Float32Array(
      await filled('pose', 64 * many, [{ buffer: walks }, { buffer: models }], { groups }),
    );
    walks.destroy();
    return Array.from({ length: 4 * many }, (_, at) => [...told.subarray(4 * at, 4 * at + 3)]);
  },
  async spray(which, what) {
    const counts = countsOf(growthIn(which));
    const many = Math.max(counts[what], 1);
    const groups = [Math.ceil(many / 64), 1] as const;
    const bytes = 4 * NUMBERS * many;
    const told = new Float32Array(await filled(what, bytes, [], { groups, constants: { CROWN: which } }));
    return Array.from({ length: many }, (_, at) => [...told.subarray(NUMBERS * at, NUMBERS * (at + 1))]);
  },
  async outline(which) {
    const groups = [8, 8] as const;
    return [
      ...new Float32Array(
        await filled('outline', 4 * 64 * 64, [], { groups, constants: { OUTLINE: which } }),
      ),
    ];
  },
};
