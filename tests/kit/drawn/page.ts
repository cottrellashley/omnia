import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { DRAWN } from '../../../kit/shaders/pieces.ts';
import code from './ask.wgsl?raw';

/** The functions of the look that a test can ask. The comments of `ask.wgsl` say what each of them is given. */
export type Asked = 'wash' | 'light' | 'edge' | 'fold' | 'things' | 'water' | 'ground';

/** What a test can do with the page, from outside the browser. */
export interface LookPage {
  /** Asks one function many questions, of up to eight numbers each. Each answer has four. */
  ask(asked: Asked, questions: readonly (readonly number[])[]): Promise<number[][]>;
}

declare global {
  var look: LookPage;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));
const module = await buildShader(chip, 'tests/kit/drawn/ask.wgsl', code, DRAWN);

globalThis.look = {
  async ask(asked, questions) {
    const { COPY_DST, COPY_SRC, MAP_READ, STORAGE } = GPUBufferUsage;
    const given = new Float32Array(8 * questions.length);
    for (const [nth, numbers] of questions.entries()) given.set(numbers, 8 * nth);
    const size = given.byteLength / 2;
    const from = device.createBuffer({ size: given.byteLength, usage: STORAGE | COPY_DST });
    const to = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
    const back = device.createBuffer({ size, usage: MAP_READ | COPY_DST });
    device.queue.writeBuffer(from, 0, given);
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint: asked },
    });
    const commands = device.createCommandEncoder();
    const pass = commands.beginComputePass();
    pass.setPipeline(pipeline);
    const entries = [from, to].map((buffer, binding) => ({ binding, resource: { buffer } }));
    pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(questions.length / 64));
    pass.end();
    commands.copyBufferToBuffer(to, back);
    device.queue.submit([commands.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const told = [...new Float32Array(back.getMappedRange())];
    for (const buffer of [from, to, back]) buffer.destroy();
    return questions.map((_, nth) => told.slice(4 * nth, 4 * nth + 4));
  },
};
