import { piecesOfLooks } from '../../../kit/looks/looks.ts';
import { CLOUDS } from '../../../kit/looks/sky.ts';
import {
  BY_DATE,
  CUBE,
  DEPTH_FORMAT,
  EYE,
  FILLED,
  FILLED_FORMATS,
  LAID,
  LIVING,
  MAPPED,
  NEAR,
  NOISE,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import { risenIn } from '../../plan/land.ts';
import type { Plan } from '../../plan/plan.ts';
import { BallNumbers } from './balls.ts';
import ballsCode from './balls.wgsl?raw';
import datedCode from './dated.wgsl?raw';
import fromAboveCode from './from-above.wgsl?raw';
import type { GridPools, GridsHeld } from './grids.ts';

/*
 * The Surface stage: balls, and all that lies on their ground. It fills the shared picture in two draws at most: one for the
 * balls that the eye is near to, and one for all others. Each has a shader for balls with a picture of their ground, and one
 * that knows of none, which is quicker. They take a machine that has never seen them a second or more to build, so the first
 * picture waits for one of them alone.
 */

export interface SurfaceStage {
  /**
   * Takes in the balls of a plan. They are drawn until the next plan comes. Of their clouds only a share is shown, from 0
   * to 1. It says whether there are any.
   */
  take(plan: Plan, sight: Sight, held: GridsHeld, clouds: number): boolean;
  draw(pass: GPURenderPassEncoder): void;
  /**
   * Lays the ground of the balls whose ground close by is on its way into the pictures of the cover, under all that is
   * there already.
   */
  lay(pass: GPURenderPassEncoder): void;
  /**
   * More shaders, which are built behind the pictures. The first one that is there draws every ball, but not to the pixel
   * where the eye is near, and `close` does that. With `laid` a ball can be laid under its cover. `quicker` is for
   * pictures with no ball that has a picture of its ground.
   */
  readonly more: Readonly<Record<'close' | 'laid' | 'quicker', () => Promise<void>>>;
}

type Form = 'far' | 'near' | 'laid';

/** What comes later lies under what is there. The colours are kept times how much they cover. */
const UNDER = { srcFactor: 'one-minus-dst-alpha', dstFactor: 'one' } as const;
/** It counts as far as the constant of the blend says, and is added to what is there. */
const SO_FAR = { srcFactor: 'constant', dstFactor: 'one' } as const;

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
  const dated = { file: 'engine/stages/surface/dated.wgsl', code: datedCode };
  const pieces = [
    fromAbove,
    dated,
    BY_DATE,
    EYE,
    FILLED,
    LAID,
    CUBE,
    NEAR,
    NOISE,
    MAPPED,
    LIVING,
    CLOUDS,
    ...piecesOfLooks(only),
  ];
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
    pictures.times.texture.createView(all),
  ];
  const across = {
    TILES_ACROSS: tiles.across,
    LOOKS_ACROSS: looks.across,
    PICTURES_ACROSS: pictures.across,
  };
  /** One way to draw balls. */
  const built = async (
    label: string,
    { isNear, isPictured }: { readonly isNear: boolean; readonly isPictured: boolean },
    [vertex, fragment]: readonly [string, string],
    how: Pick<GPURenderPipelineDescriptor, 'primitive' | 'depthStencil'> & {
      readonly targets: readonly GPUColorTargetState[];
    },
  ) => {
    const { targets, ...others } = how;
    const constants = { ...across, NEAR: Number(isNear), PICTURED: Number(isPictured) };
    const pipeline = await device.createRenderPipelineAsync({
      label: `${label}${isPictured ? ', with a picture' : ''}`,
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
  const [colours, rest, lamps] = LAID.formats;
  const blend = { color: UNDER, alpha: UNDER };
  const under = {
    targets: [
      { format: colours, blend },
      // The second picture goes on telling how much of a pixel something else than the ball covers.
      { format: rest, blend, writeMask: GPUColorWrite.ALL & ~GPUColorWrite.ALPHA },
      // No street lamp stands on a ball that is seen from afar. Its ink counts as far as the cover does not yet.
      { format: lamps, blend: { color: SO_FAR, alpha: SO_FAR }, writeMask: GPUColorWrite.GREEN },
    ],
  };
  let risen = 1;
  const build = {
    far: (isPictured: boolean) => built('balls', { isNear: false, isPictured }, ['box', 'fill'], filling),
    near: (isPictured: boolean) =>
      built('balls close by', { isNear: true, isPictured }, ['box', 'fill'], filling),
    laid: (isPictured: boolean) =>
      built('balls under their cover', { isNear: true, isPictured }, ['all_round', 'lay_under'], under),
  } as const;
  /** The ways to draw balls that are built: those that know of pictures of a ground, and those that know of none. */
  type Ways = Partial<Record<Form, Awaited<ReturnType<typeof built>>>>;
  const [pictured, plain]: readonly [Ways, Ways] = [{ far: await build.far(true) }, {}];
  /** The way for the balls of the last plan. What knows of pictures draws those without one as well. */
  const way = (form: Form) => (numbers.isPictured ? undefined : plain[form]) ?? pictured[form];
  return {
    more: {
      async close() {
        pictured.near = await build.near(true);
      },
      async laid() {
        pictured.laid = await build.laid(true);
      },
      async quicker() {
        for (const form of ['far', 'near', 'laid'] as const) plain[form] = await build[form](false);
      },
    },
    take(plan, sight, held, clouds) {
      numbers.take(plan, sight, held, clouds);
      risen = risenIn(plan);
      for (const [at, { written }] of lists.entries()) pools[at]?.write(0, written);
      return numbers.isCloudy;
    },
    draw(pass) {
      const others = numbers.balls.count - numbers.near;
      for (const [how, count, first] of [
        [way('far'), others, 0],
        [way('near') ?? way('far'), numbers.near, others],
      ] as const) {
        if (!how || count === 0) continue;
        pass.setPipeline(how.pipeline);
        pass.setBindGroup(0, how.reads);
        pass.draw(4, count, 0, first);
      }
    },
    lay(pass) {
      const how = way('laid');
      if (!how) return;
      const rest = 1 - risen;
      pass.setBlendConstant([rest, rest, rest, rest]);
      for (const ball of numbers.rising) {
        pass.setPipeline(how.pipeline);
        pass.setBindGroup(0, how.reads);
        pass.draw(3, 1, 0, ball);
      }
    },
  };
}
