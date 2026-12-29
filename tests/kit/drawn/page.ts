import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { inNumbers, PAINT_BYTES, PAINTS } from '../../../kit/looks/themes.ts';
import { BY_DATE, DRAWN, EYE, LAID, LIVING, NOISE, TONE } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** The functions of the look that a test can ask. The comments of `ask.wgsl` say what each of them is given. */
export type Asked =
  | ('wash' | 'light' | 'edge' | 'fold' | 'ink' | 'lamps' | 'things' | 'water' | 'from_space' | 'in_ink')
  | ('stood' | 'covered' | 'leaves' | 'snow_on' | 'floor_of_water' | 'mud_in_water')
  | ('town_lamps' | 'look_of_lamps' | 'tone_of' | 'toned');

/** A theme that has paints. */
export type Painted = keyof typeof PAINTS;

/** What lays washes reads the theme, and nothing else does. */
const READS_THEME: readonly Asked[] = ['wash', 'light', 'ink', 'lamps', 'water'];

/** What a test can do with the page, from outside the browser. */
export interface LookPage {
  /** Asks one function many questions, of up to eight numbers each. Each answer has four. */
  ask(asked: Asked, questions: readonly (readonly number[])[], theme: Painted): Promise<number[][]>;
}

declare global {
  var look: LookPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const pieces = [EYE, DRAWN, LIVING, LAID, NOISE, BY_DATE, TONE];
const module = await buildShader(chip, 'tests/kit/drawn/ask.wgsl', code, ...pieces);

globalThis.look = {
  async ask(asked, questions, theme) {
    const { COPY_DST, COPY_SRC, MAP_READ, STORAGE, UNIFORM } = GPUBufferUsage;
    const given = new Float32Array(8 * questions.length);
    for (const [nth, numbers] of questions.entries()) given.set(numbers, 8 * nth);
    const size = given.byteLength / 2;
    const from = device.createBuffer({ size: given.byteLength, usage: STORAGE | COPY_DST });
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    const paints = device.createBuffer({ size: PAINT_BYTES, usage: UNIFORM | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    device.queue.writeBuffer(paints, 0, inNumbers(PAINTS[theme]));
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: asked },
    });
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const read = READS_THEME.includes(asked) ? [from, to, paints] : [from, to];
    const entries = read.map((buffer, binding) => ({ binding, resource: { buffer } }));
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(questions.length / 64));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back, paints]) buffer.destroy();
    return questions.map((_, nth) => told.slice(4 * nth, 4 * nth + 4));
  },
};
