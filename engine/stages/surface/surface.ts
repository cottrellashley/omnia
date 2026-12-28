import { piecesOfLooks } from '../../../kit/looks/looks.ts';
import {
  CUBE,
  DEPTH_FORMAT,
  EYE,
  FILLED,
  FILLED_FORMATS,
  MAPPED,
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

/* The Surface stage: balls, and all that lies on their ground. It fills the shared picture in one draw. */

export interface SurfaceStage {
  /** Takes in the balls of a plan. They are drawn until the next plan comes. */
  take(plan: Plan, sight: Sight, held: GridsHeld): void;
  draw(pass: GPURenderPassEncoder): void;
}

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

export async function buildSurface(
  chip: Chip,
  sight: GPUBufferBinding,
  { tiles, looks, pictures }: GridPools,
  bricks: readonly GPUTexture[],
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
  const pieces = [fromAbove, EYE, FILLED, CUBE, NOISE, MAPPED, ...piecesOfLooks(only)];
  const module = await buildShader(chip, file, ballsCode, ...pieces);
  const pipeline = await device.createRenderPipelineAsync({
    label: 'balls',
    layout: 'auto',
    vertex: { module },
    fragment: {
      module,
      targets: FILLED_FORMATS.map((format) => ({ format })),
      constants: {
        TILES_ACROSS: tiles.across,
        LOOKS_ACROSS: looks.across,
        PICTURES_ACROSS: pictures.across,
      },
    },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
  });
  const all = { dimension: '2d-array' } as const;
  const reads = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      sight,
      ...pools.map((pool) => pool.at(0)),
      tiles.pool.texture.createView(all),
      looks.pool.texture.createView(all),
      device.createSampler(),
      device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }),
      ...bricks.map((brick) => brick.createView()),
      pictures.colour.texture.createView(all),
      pictures.ground.texture.createView(all),
    ].map((resource, binding) => ({ binding, resource })),
  });
  return {
    take(plan, sight, held) {
      numbers.take(plan, sight, held);
      for (const [at, { written }] of lists.entries()) pools[at]?.write(0, written);
    },
    draw(pass) {
      if (numbers.balls.count === 0) return;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, reads);
      pass.draw(4, numbers.balls.count);
    },
  };
}
