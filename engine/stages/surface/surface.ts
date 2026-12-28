import { piecesOfLooks } from '../../../kit/looks/looks.ts';
import { CLOUDS } from '../../../kit/looks/sky.ts';
import {
  CUBE,
  DEPTH_FORMAT,
  EYE,
  FILLED,
  FILLED_FORMATS,
  MAPPED,
  NEAR,
  NOISE,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import type { Plan } from '../../plan/plan.ts';
import { BallNumbers } from './balls.ts';
import ballsCode from './balls.wgsl?raw';
import fromAboveCode from './from-above.wgsl?raw';
import type { GridPools, GridsHeld } from './grids.ts';

/*
 * The Surface stage: balls, and all that lies on their ground. It fills the shared picture in two draws at most: one for the
 * balls that the eye is near to, and one for all others. Each has a shader for balls with a picture of their ground, and one
 * that knows of none, which is quicker.
 */

export interface SurfaceStage {
  /**
   * Takes in the balls of a plan. They are drawn until the next plan comes. Of their clouds only a share is shown, from 0
   * to 1. It says whether there are any.
   */
  take(plan: Plan, sight: Sight, held: GridsHeld, clouds: number): boolean;
  draw(pass: GPURenderPassEncoder): void;
}

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

export async function buildSurface(
  chip: Chip,
  sight: GPUBufferBinding,
  { tiles, looks, pictures }: GridPools,
  { bricks, sky }: { readonly bricks: readonly GPUTexture[]; readonly sky: GPUTexture },
  only?: readonly string[],
): Promise<SurfaceStage> {
  const { device } = chip;
  const numbers = new BallNumbers();
  const { balls, layers, sheets, carriers, table } = numbers;
  const lists = [balls, layers, sheets, carriers, numbers.tiles, table];
  const names = ['balls', 'layers', 'sheets', 'what carries sheets', 'tiles shown', 'table of tiles'];
  const pools = lists.map(({ bytes }, at) => {
    return makeBufferPool(chip, names[at] ?? '', { slots: 1, bytes, usage: GPUBufferUsage.STORAGE });
  });
  const file = 'engine/stages/surface/balls.wgsl';
  const fromAbove = { file: 'engine/stages/surface/from-above.wgsl', code: fromAboveCode };
  const pieces = [fromAbove, EYE, FILLED, CUBE, NEAR, NOISE, MAPPED, CLOUDS, ...piecesOfLooks(only)];
  const module = await buildShader(chip, file, ballsCode, ...pieces);
  const all = { dimension: '2d-array' } as const;
  const resources = [
    sight,
    ...pools.map((pool) => pool.at(0)),
    tiles.pool.texture.createView(all),
    looks.pool.texture.createView(all),
    device.createSampler(),
    device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }),
    ...bricks.map((brick) => brick.createView()),
    pictures.colour.texture.createView(all),
    pictures.ground.texture.createView(all),
    sky.createView({ dimension: 'cube' }),
  ];
  const across = {
    TILES_ACROSS: tiles.across,
    LOOKS_ACROSS: looks.across,
    PICTURES_ACROSS: pictures.across,
  };
  const ways = [false, true].flatMap((isNear) => [false, true].map((isPictured) => ({ isNear, isPictured })));
  const built = await Promise.all(
    ways.map(async ({ isNear, isPictured }) => {
      const pipeline = await device.createRenderPipelineAsync({
        label: `balls${isNear ? ' close by' : ''}${isPictured ? ', with a picture' : ''}`,
        layout: 'auto',
        vertex: { module },
        fragment: {
          module,
          targets: FILLED_FORMATS.map((format) => ({ format })),
          constants: { ...across, NEAR: Number(isNear), PICTURED: Number(isPictured) },
        },
        primitive: { topology: 'triangle-strip' },
        depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
      });
      const reads = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: resources.map((resource, binding) => ({ binding, resource })),
      });
      return { isNear, isPictured, pipeline, reads };
    }),
  );
  return {
    take(plan, sight, held, clouds) {
      numbers.take(plan, sight, held, clouds);
      for (const [at, { written }] of lists.entries()) pools[at]?.write(0, written);
      return numbers.isCloudy;
    },
    draw(pass) {
      const others = numbers.balls.count - numbers.near;
      for (const [isNear, count, first] of [
        [false, others, 0],
        [true, numbers.near, others],
      ] as const) {
        const how = built.find((one) => one.isNear === isNear && one.isPictured === numbers.isPictured);
        if (!how || count === 0) continue;
        pass.setPipeline(how.pipeline);
        pass.setBindGroup(0, how.reads);
        pass.draw(4, count, 0, first);
      }
    },
  };
}
