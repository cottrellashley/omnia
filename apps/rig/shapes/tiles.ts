import type { Chip } from '../../../engine/gpu/chip.ts';
import type { DrawPass } from '../../../engine/gpu/passes.ts';
import { makeTexturePool } from '../../../engine/gpu/pools.ts';
import { buildShader } from '../../../engine/gpu/shaders.ts';
import { pictureOfHeights } from './heights.ts';
import tilesCode from './tiles.wgsl?raw';

const PIXELS = 256;
const ACROSS = 8;
/** What one tile weighs on the chip, in bytes. */
export const TILE_BYTES = 4 * PIXELS * PIXELS;

export interface Wall {
  readonly pass: DrawPass;
  /** Sends so many tiles to the chip at once, over the ones that came longest ago. */
  send(tiles: number): void;
  /** The same with the call that the browser has for it, to compare with. */
  sendByBrowser(tiles: number): void;
}

/** A pool of tiles, and a pass that shows them side by side. */
export async function buildWall(chip: Chip, format: GPUTextureFormat): Promise<Wall> {
  const { device } = chip;
  const slots = ACROSS * ACROSS;
  const pool = makeTexturePool(chip, 'tiles', { slots, width: PIXELS, height: PIXELS, format: 'rgba8unorm' });
  const heights = pictureOfHeights(PIXELS);
  const tiles = Array.from({ length: 5 }, (_, kind) => {
    const tile = new Uint8Array(TILE_BYTES);
    for (const [at, height] of heights.entries()) {
      tile.set([height, (height * (kind + 3)) >> 3, 255 - height, 255], 4 * at);
    }
    return tile;
  });
  for (let slot = 0; slot < slots; slot += 1)
    pool.write(slot, tiles[slot % tiles.length] ?? new Uint8Array());

  const module = await buildShader(chip, 'apps/rig/shapes/tiles.wgsl', tilesCode);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'tiles',
    layout: 'auto',
    vertex: { module },
    fragment: { module, constants: { ACROSS }, targets: [{ format }] },
  });
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [{ binding: 0, resource: pool.texture.createView({ dimension: '2d-array' }) }],
  });
  let sent = 0;
  const each = (count: number, write: (slot: number, tile: Uint8Array<ArrayBuffer>) => void) => {
    for (const end = sent + count; sent < end; sent += 1) {
      write(sent % slots, tiles[Math.floor(sent / 7) % tiles.length] ?? new Uint8Array());
    }
  };
  return {
    pass: {
      name: 'tiles',
      onto: (view) => ({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] }),
      draw(pass) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        pass.draw(3);
      },
    },
    send(count) {
      each(count, pool.write);
      // The next picture would do this first. It belongs to the sending, so it is timed with it.
      chip.sending.carry();
    },
    sendByBrowser(count) {
      const { texture } = pool;
      each(count, (slot, tile) => {
        const layout = { bytesPerRow: 4 * PIXELS };
        device.queue.writeTexture({ texture, origin: [0, 0, slot] }, tile, layout, [PIXELS, PIXELS]);
      });
    },
  };
}
