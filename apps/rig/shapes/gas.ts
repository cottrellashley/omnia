import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass } from '../../../engine/gpu/passes.ts';
import { makeBrickPool, makeInnerPicture, type Pile } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import eyeCode from './eye.wgsl?raw';
import gasCode from './gas.wgsl?raw';
import { type Eye, type Eyes, FIELD } from './surfaces.ts';

/** A brick has so many pixels along its side. The outermost ones repeat its neighbours, so that reads can blend. */
const BRICK = 32;
/** The cells of the bank of gas: along its two sides, and up. */
const CELLS = [16, 16, 4] as const;
/** The bank, in metres. */
const BANK = { WIDE: FIELD.tilesAcross * FIELD.side, TOP: 220, UNDERSIDE: 90 } as const;
/** For this eye every ray goes through the bank from its top to its underside, and none leaves it at a side. */
export const ALL_GAS: Eye = {
  middle: [0, (BANK.TOP + BANK.UNDERSIDE) / 2],
  reach: [600, 337.5],
  lamp: [0, 0, 1],
};

export interface Gas {
  readonly picture: GPUTexture;
  /** The pass that walks through the gas, under a name of its own. */
  pass(name: string): DrawPass;
}

/** A bank of gas in bricks, with one ray for each pixel of a picture and so many steps for each ray. */
export async function buildGas(
  chip: Chip,
  eyes: Eyes,
  size: { readonly width: number; readonly height: number; readonly steps: number; readonly pile: Pile },
): Promise<Gas> {
  const { device } = chip;
  const { width, height, steps, pile } = size;
  const picture = makeInnerPicture(chip, 'gas', { width, height, format: 'rgba16float' });
  const bricks = makeBrickPool(chip, 'bricks', { pile, side: BRICK, format: 'rgba8unorm' });
  const brick = plainBrick();
  for (let slot = 0; slot < bricks.slots.count; slot += 1) bricks.write(slot, brick);
  const inCells = device.createTexture({
    label: 'bricks in cells',
    dimension: '3d',
    size: [...CELLS],
    format: 'r32uint',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  const [across, down, up] = CELLS;
  // A step that is prime to the number of bricks sends neighbours to bricks that lie far apart.
  const cells = Uint32Array.from({ length: across * down * up }, (_, cell) => {
    return 1 + ((cell * 37) % bricks.slots.count);
  });
  device.queue.writeTexture(
    { texture: inCells },
    cells,
    { bytesPerRow: 4 * across, rowsPerImage: down },
    CELLS,
  );

  const module = await buildShader(chip, 'apps/rig/shapes/gas.wgsl', gasCode + eyeCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'gas',
    layout: 'auto',
    vertex: { module },
    fragment: { module, constants: { STEPS: steps, BRICK, ...BANK }, targets: [{ format: 'rgba16float' }] },
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: eyes.pool.at(0) },
      { binding: 1, resource: inCells.createView() },
      { binding: 2, resource: bricks.texture.createView() },
      { binding: 3, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
    ],
  });
  const view = picture.createView();
  return {
    picture,
    pass: (name) => ({
      name,
      onto: () => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        pass.draw(3);
      },
    }),
  };
}

/** How thick the gas is at each pixel of a brick, and how warm its light. Its sides fit each other. */
function plainBrick(): Uint8Array<ArrayBuffer> {
  const brick = new Uint8Array(4 * BRICK ** 3);
  const turn = (pixel: number) => (2 * Math.PI * (pixel - 0.5)) / (BRICK - 2);
  for (let at = 0; at < BRICK ** 3; at += 1) {
    const [x, y, z] = [
      turn(at % BRICK),
      turn(Math.floor(at / BRICK) % BRICK),
      turn(Math.floor(at / BRICK ** 2)),
    ];
    const billow =
      Math.sin(x + 0.8 * Math.sin(y)) + Math.sin(y + 0.8 * Math.sin(z)) + Math.sin(z + 0.8 * Math.sin(x));
    const wisps = Math.sin(3 * x + y) * Math.sin(3 * y + z) * Math.sin(3 * z + x);
    const thick = Math.min(1, Math.max(0, 0.32 + 0.24 * billow + 0.2 * wisps));
    brick.set([Math.round(255 * thick), Math.round(255 * (0.5 + 0.5 * Math.sin(x + z))), 0, 255], 4 * at);
  }
  return brick;
}
