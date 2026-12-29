import { openChip } from '../../../engine/gpu/chip.ts';
import { makeBufferPool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { buildCrowns } from '../../../engine/stages/ground/crowns.ts';
import { CROWNS } from '../../../kit/shaders/pieces.ts';
import code from './tell.wgsl?raw';

/** A leaf that is drawn by itself: how far it lies to the right and up in the picture, in halves of the crown's width. */
export type Kept = readonly [right: number, up: number];

declare global {
  /** Has the chip paint the crowns, and tells which leaves of each it keeps. */
  var keptLeaves: () => Promise<readonly (readonly Kept[])[]>;
  /**
   * Paints the crowns of the trees of towns and then those of all plants, gives the first ones back, and tells how much the
   * chip has held for them after each of the three.
   */
  var heldForCrowns: () => Promise<readonly number[]>;
}

const chip = await openChip();
const { device } = chip;
device.addEventListener('uncapturederror', ({ error }) => console.error(error.message));

globalThis.keptLeaves = async () => {
  const paint = await buildCrowns(chip);
  const { shown, giveBack } = await paint(CROWNS.many);
  const bytes = CROWNS.many * CROWNS.shown * 16;
  const { STORAGE, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
  const told = makeBufferPool(chip, 'told', { slots: 1, bytes, usage: STORAGE | COPY_SRC });
  const back = device.createBuffer({ size: bytes, usage: COPY_DST | MAP_READ });
  const telling = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module: await buildShader(chip, 'tests/draw/crowns/tell.wgsl', code) },
  });
  const entries = [shown, told.at(0)].map((resource, binding) => ({ binding, resource }));
  const work = device.createCommandEncoder();
  const pass = work.beginComputePass();
  pass.setPipeline(telling);
  pass.setBindGroup(0, device.createBindGroup({ layout: telling.getBindGroupLayout(0), entries }));
  pass.dispatchWorkgroups(Math.ceil(bytes / 16 / 64));
  pass.end();
  work.copyBufferToBuffer(told.buffer, 0, back, 0, bytes);
  device.queue.submit([work.finish()]);
  giveBack();
  await back.mapAsync(GPUMapMode.READ);
  const all = new DataView(back.getMappedRange());
  return Array.from({ length: CROWNS.many }, (_, crown) => {
    return Array.from({ length: CROWNS.shown }, (_, at) => 16 * (crown * CROWNS.shown + at))
      .filter((at) => all.getUint32(at + 12, true) !== 0)
      .map((at): Kept => [all.getInt16(at, true) / 16384, all.getInt16(at + 2, true) / 16384]);
  });
};

globalThis.heldForCrowns = async () => {
  const paint = await buildCrowns(chip);
  const before = heldNow();
  const first = await paint(CROWNS.first);
  const held = [heldNow() - before];
  const all = await paint(CROWNS.many, () => device.queue.onSubmittedWorkDone());
  held.push(heldNow() - before);
  first.giveBack();
  held.push(heldNow() - before);
  all.giveBack();
  return held;
};

function heldNow(): number {
  return [...chip.held.values()].reduce((sum, bytes) => sum + bytes, 0);
}
