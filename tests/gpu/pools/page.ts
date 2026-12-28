import { openChip } from '../../../engine/gpu/chip.ts';
import { fixPasses } from '../../../engine/gpu/passes.ts';
import { makeBrickPool, makeBufferPool, makeTexturePool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import {
  ACROSS,
  BRICKS,
  colourInBrick,
  colourInSheet,
  colourOf,
  PICTURE,
  PILE,
  SHEETS,
  SIDE,
  SLOTS,
} from './slots.ts';
import code from './slots.wgsl?raw';

declare global {
  var pools: {
    /** What the pools hold on the chip, in bytes. */
    readonly held: Readonly<Record<string, number>>;
    /** What was said to each thing that is not allowed. */
    readonly refused: Readonly<Record<string, string>>;
  };
}

const canvas = document.querySelector('canvas') as HTMLCanvasElement;
canvas.width = SLOTS * PICTURE.width;
canvas.height = 1 + PICTURE.height + BRICKS + SHEETS;
const chip = await openChip();
const { device } = chip;
const context = canvas.getContext('webgpu') as GPUCanvasContext;
const format = navigator.gpu.getPreferredCanvasFormat();
context.configure({ device, format });

const numbers = makeBufferPool(chip, 'numbers', {
  slots: SLOTS,
  bytes: 16,
  usage: GPUBufferUsage.UNIFORM,
});
const pictures = makeTexturePool(chip, 'pictures', { slots: SLOTS, ...PICTURE, format: 'rgba8unorm' });
// More is sent than the open buffers take, all of it to one slot. What is written to it after that has to stay.
const old = new Uint8Array(4 * PICTURE.width * PICTURE.height);
for (let sent = 0; sent < chip.sending.bytes; sent += 512) pictures.write(0, old);
// The slots are filled from the last to the first, so that one written over another would show.
for (let slot = SLOTS - 1; slot >= 0; slot -= 1) {
  numbers.write(slot, new Float32Array([...colourOf(slot, 'numbers').map((part) => part / 255), 1]));
  const pixels = Array.from({ length: PICTURE.width * PICTURE.height }, (_, at) => [
    ...colourOf(slot, at),
    255,
  ]);
  pictures.write(slot, new Uint8Array(pixels.flat()));
}
const bricks = makeBrickPool(chip, 'bricks', { pile: PILE, side: SIDE, format: 'rgba8unorm' });
for (let slot = bricks.slots.count - 1; slot >= 0; slot -= 1) {
  const pixels = Array.from({ length: SIDE ** 3 }, (_, at) => [...colourInBrick(slot, at), 255]);
  bricks.write(slot, new Uint8Array(pixels.flat()));
}
const sheets = makeTexturePool(chip, 'sheets', {
  slots: SHEETS,
  across: ACROSS,
  ...PICTURE,
  format: 'rgba8unorm',
});
for (let slot = SHEETS - 1; slot >= 0; slot -= 1) {
  const pixels = Array.from({ length: PICTURE.width * PICTURE.height }, (_, at) => [
    ...colourInSheet(slot, at),
    255,
  ]);
  sheets.write(slot, new Uint8Array(pixels.flat()));
}

const module = await buildShader(chip, 'tests/gpu/pools/slots.wgsl', code);
const draw = (entryPoint: string, constants: Record<string, number> = {}) =>
  device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module },
    fragment: { module, entryPoint, constants, targets: [{ format }] },
  });
const [showNumbers, showPicture, showBrick, showSheet] = await Promise.all([
  draw('numbers'),
  draw('picture'),
  draw('brick', { FIRST_BRICK: 1 + PICTURE.height, SIDE }),
  draw('sheet', { FIRST_SHEET: 1 + PICTURE.height + BRICKS, ACROSS }),
]);
const each = Array.from({ length: SLOTS }, (_, slot) =>
  device.createBindGroup({
    layout: showNumbers.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: numbers.at(slot) }],
  }),
);
const all = device.createBindGroup({
  layout: showPicture.getBindGroupLayout(1),
  entries: [{ binding: 0, resource: pictures.texture.createView({ dimension: '2d-array' }) }],
});
const piled = device.createBindGroup({
  layout: showBrick.getBindGroupLayout(2),
  entries: [{ binding: 0, resource: bricks.texture.createView() }],
});
const laid = device.createBindGroup({
  layout: showSheet.getBindGroupLayout(3),
  entries: [{ binding: 0, resource: sheets.texture.createView({ dimension: '2d-array' }) }],
});
const drawPicture = fixPasses(
  chip,
  [
    {
      name: 'slots',
      onto: (view) => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(showNumbers);
        for (const [slot, group] of each.entries()) {
          pass.setViewport(slot * PICTURE.width, 0, PICTURE.width, 1, 0, 1);
          pass.setBindGroup(0, group);
          pass.draw(3);
        }
        pass.setViewport(0, 0, canvas.width, canvas.height, 0, 1);
        pass.setScissorRect(0, 1, canvas.width, PICTURE.height);
        pass.setPipeline(showPicture);
        pass.setBindGroup(1, all);
        pass.draw(3);
        pass.setScissorRect(0, 1 + PICTURE.height, canvas.width, BRICKS);
        pass.setPipeline(showBrick);
        pass.setBindGroup(2, piled);
        pass.draw(3);
        pass.setScissorRect(0, 1 + PICTURE.height + BRICKS, canvas.width, SHEETS);
        pass.setPipeline(showSheet);
        pass.setBindGroup(3, laid);
        pass.draw(3);
      },
    },
  ],
  () => {},
);
drawPicture(context.getCurrentTexture());

const late = { name: 'late', work: () => void device.createSampler() };
globalThis.pools = {
  held: Object.fromEntries(chip.held),
  refused: {
    madeWhileDrawing: refusal(() => fixPasses(chip, [late], () => {})(context.getCurrentTexture())),
    tooLongForASlot: refusal(() => numbers.write(0, new Uint8Array(17))),
    notAWholePicture: refusal(() => pictures.write(0, new Uint8Array(23))),
    notAWholeBrick: refusal(() => bricks.write(0, new Uint8Array(31))),
    tooManyLayers: refusal(() =>
      makeTexturePool(chip, 'wall', { slots: 257, ...PICTURE, format: 'r8unorm' }),
    ),
    nameTaken: refusal(() => makeBufferPool(chip, 'numbers', { slots: 1, bytes: 4, usage: 0 })),
    passesOfOneName: refusal(() => fixPasses(chip, [late, late], () => {})),
  },
};

function refusal(attempt: () => void): string {
  try {
    attempt();
    return 'It was allowed.';
  } catch (error) {
    return (error as Error).message;
  }
}
