import { ACROSS_HEIGHTS, ROUND_IT, SQUARES } from '../../../contract/heights.ts';
import { COVER, DEPTH_FORMAT, EYE, FILLED, FILLED_FORMATS, LIVES } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool, makeTexturePool, type TexturePool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import { type HeightsOnChip, LandNumbers, MOST_LANDS } from '../../plan/land.ts';
import type { Plan } from '../../plan/plan.ts';
import landCode from './land.wgsl?raw';

/*
 * The Ground stage: the land itself, raised by its heights. It fills the shared picture, where anything covers the ground.
 */

/** The two pictures of what covers the ground, as `kit/shaders/cover.wgsl` reads them. */
export interface CoverPictures {
  readonly colours: GPUTextureView;
  readonly rest: GPUTextureView;
}

export interface LandStage {
  /** Takes in how the ground lies in a plan. It is drawn until the next plan comes. */
  take(plan: Plan, held: HeightsOnChip): void;
  /** Reads what covers the ground from these pictures from now on. */
  over(cover: CoverPictures): void;
  draw(pass: GPURenderPassEncoder): void;
}

/** Makes the room for so many pages of heights. A slot is a layer of one texture. */
export function makeHeightsPool(chip: Chip, slots: number): TexturePool {
  const side = ACROSS_HEIGHTS;
  return makeTexturePool(chip, 'heights of the ground', {
    slots,
    width: side,
    height: side,
    format: 'r16uint',
  });
}

/** The net of a tile goes one square further on every side, and each of its rows is a strip with two corners a column. */
const ROWS = SQUARES + 2;
const CORNERS_A_ROW = 2 * (SQUARES + 3);

export async function buildLand(
  chip: Chip,
  sight: GPUBufferBinding,
  heights: TexturePool,
): Promise<LandStage> {
  const { device } = chip;
  const numbers = new LandNumbers();
  const lands = makeBufferPool(chip, 'tiles of the land', {
    slots: 1,
    bytes: numbers.rows.bytes,
    usage: GPUBufferUsage.STORAGE,
  });
  const file = 'engine/stages/ground/land.wgsl';
  const module = await buildShader(chip, file, landCode, EYE, FILLED, LIVES, COVER);
  const constants = { SQUARES, ROUND_IT };
  const pipeline = await device.createRenderPipelineAsync({
    label: 'land',
    layout: 'auto',
    vertex: { module, constants },
    fragment: { module, targets: FILLED_FORMATS.map((format) => ({ format })) },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
  });
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  let reads: GPUBindGroup | undefined;
  return {
    take(plan, held) {
      numbers.take(plan, held);
      if (numbers.rows.count > 0) lands.write(0, numbers.rows.written);
    },
    over({ colours, rest }) {
      reads = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          sight,
          lands.at(0),
          heights.texture.createView({ dimension: '2d-array' }),
          colours,
          rest,
          between,
        ].map((resource, binding) => ({ binding, resource })),
      });
    },
    draw(pass) {
      if (numbers.rows.count === 0 || !reads) return;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      pass.draw(CORNERS_A_ROW, ROWS * Math.min(numbers.rows.count, MOST_LANDS));
    },
  };
}

/** Ground that looks the same all over, for as long as nobody draws what covers it. */
export function coverOfOneColour(chip: Chip, [red, green, blue]: readonly [number, number, number]): CoverPictures {
  const picture = (label: string, pixel: readonly number[]): GPUTextureView => {
    const { device } = chip;
    const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
    const texture = device.createTexture({ label, size: [1, 1], format: 'rgba8unorm', usage });
    device.queue.writeTexture({ texture }, Uint8Array.from(pixel), {}, [1, 1]);
    return texture.createView();
  };
  const roots = [red, green, blue].map((share) => Math.round(255 * Math.sqrt(share)));
  return { colours: picture('one colour', [...roots, 255]), rest: picture('no shine', [0, 0, 0, 255]) };
}
