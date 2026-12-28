import { piecesOfLooks } from '../../../kit/looks/looks.ts';
import {
  CUBE,
  DEPTH_FORMAT,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LAID,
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
 * balls that the eye is near to, and one for all others.
 */

export interface SurfaceStage {
  /** Takes in the balls of a plan. They are drawn until the next plan comes. */
  take(plan: Plan, sight: Sight, held: GridsHeld): void;
  draw(pass: GPURenderPassEncoder): void;
  /**
   * Lays the ground of the balls whose ground close by is on its way into the pictures of the cover, under all that is
   * there already.
   */
  lay(pass: GPURenderPassEncoder): void;
}

/** What comes later lies under what is there. The colours are kept times how much they cover. */
const UNDER = { srcFactor: 'one-minus-dst-alpha', dstFactor: 'one' } as const;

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
  const pieces = [fromAbove, EYE, FILLED, LAID, CUBE, NEAR, NOISE, MAPPED, ...piecesOfLooks(only)];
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
  ];
  const across = {
    TILES_ACROSS: tiles.across,
    LOOKS_ACROSS: looks.across,
    PICTURES_ACROSS: pictures.across,
  };
  /** One way to draw balls. */
  const built = async (
    label: string,
    isNear: boolean,
    [vertex, fragment]: readonly [string, string],
    how: Pick<GPURenderPipelineDescriptor, 'primitive' | 'depthStencil'> & {
      readonly targets: readonly GPUColorTargetState[];
    },
  ) => {
    const { targets, ...others } = how;
    const constants = { ...across, NEAR: Number(isNear) };
    const pipeline = await device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, entryPoint: vertex },
      fragment: { module, entryPoint: fragment, targets: [...targets], constants },
      ...others,
    });
    const reads = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.map((resource, binding) => ({ binding, resource })),
    });
    return { pipeline, reads };
  };
  const filling = {
    targets: FILLED_FORMATS.map((format) => ({ format })),
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH_FORMAT, depthCompare: 'greater', depthWriteEnabled: true },
  } as const;
  const under = { format: LAID.format, blend: { color: UNDER, alpha: UNDER } } as const;
  // The second picture goes on telling how much of a pixel something else than the ball covers.
  const underTheRest = { ...under, writeMask: GPUColorWrite.ALL & ~GPUColorWrite.ALPHA };
  const [far, near, laid] = await Promise.all([
    built('balls', false, ['box', 'fill'], filling),
    built('balls close by', true, ['box', 'fill'], filling),
    built('balls under their cover', true, ['all_round', 'lay_under'], { targets: [under, underTheRest] }),
  ]);
  return {
    take(plan, sight, held) {
      numbers.take(plan, sight, held);
      for (const [at, { written }] of lists.entries()) pools[at]?.write(0, written);
    },
    draw(pass) {
      const others = numbers.balls.count - numbers.near;
      for (const [how, count, first] of [
        [far, others, 0],
        [near, numbers.near, others],
      ] as const) {
        if (count === 0) continue;
        pass.setPipeline(how.pipeline);
        pass.setBindGroup(0, how.reads);
        pass.draw(4, count, 0, first);
      }
    },
    lay(pass) {
      for (const ball of numbers.rising) {
        pass.setPipeline(laid.pipeline);
        pass.setBindGroup(0, laid.reads);
        pass.draw(3, 1, 0, ball);
      }
    },
  };
}
