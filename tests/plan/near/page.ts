import { openChip } from '../../../engine/gpu/chip.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { CUBE, NEAR } from '../../../kit/shaders/pieces.ts';
import { ANSWER, QUESTION } from './asked.ts';
import code from './places.wgsl?raw';

declare global {
  /** Has the shader answer some questions. Both go as words of 4 bytes. */
  var places: (questions: readonly number[]) => Promise<number[]>;
}

const chip = await openChip();
const { device } = chip;
const module = await buildShader(chip, 'tests/plan/near/places.wgsl', code, NEAR, CUBE);
const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module } });

globalThis.places = async (questions) => {
  const count = questions.length / QUESTION;
  const { STORAGE, COPY_DST, COPY_SRC, MAP_READ } = GPUBufferUsage;
  const given = device.createBuffer({ size: 4 * questions.length, usage: STORAGE | COPY_DST });
  device.queue.writeBuffer(given, 0, new Uint32Array(questions));
  const size = 4 * ANSWER * count;
  const answers = device.createBuffer({ size, usage: STORAGE | COPY_SRC });
  const read = device.createBuffer({ size, usage: COPY_DST | MAP_READ });
  const work = device.createCommandEncoder();
  const pass = work.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [given, answers].map((buffer, binding) => ({ binding, resource: { buffer } })),
    }),
  );
  pass.dispatchWorkgroups(Math.ceil(count / 64));
  pass.end();
  work.copyBufferToBuffer(answers, 0, read, 0, size);
  device.queue.submit([work.finish()]);
  await read.mapAsync(GPUMapMode.READ);
  return [...new Uint32Array(read.getMappedRange())];
};
