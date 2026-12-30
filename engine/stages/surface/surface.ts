import { FIRST_LOOKS, piecesOfLooks, showsClimate } from '../../../kit/looks/looks.ts';
import { CLOUDS } from '../../../kit/looks/sky.ts';
import {
  BY_DATE,
  CLIMATE,
  CUBE,
  DEPTH_FORMAT,
  ELEVATION,
  EYE,
  FILLED,
  FILLED_FORMATS,
  KEPT,
  LAID,
  LIVING,
  LOCAL_ELEVATION,
  MAPPED,
  NEAR,
  NOISE,
  PRESSED,
  SURVEY_COVER,
} from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import { makeBufferPool } from '../../gpu/pools.ts';
import { buildShader } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import type { LayerSeen, Plan } from '../../plan/plan.ts';
import { BallNumbers } from './balls.ts';
import ballsCode from './balls.wgsl?raw';
import datedCode from './dated.wgsl?raw';
import fromAboveCode from './from-above.wgsl?raw';
import type { GridPools, GridsHeld } from './grids.ts';
import settlementsCode from './settlements.wgsl?raw';

/*
 * The Surface stage: balls, and all that lies on their ground. It fills the shared picture in three draws at most: one for the
 * balls that the eye is near to, one for a ball that lies under the ground close by, and one for all others. Each has a shader
 * for balls with a picture of their ground, and one that knows of none, which is quicker. A machine that has never seen
 * them takes a second or more to build one. So the first picture waits for one of them alone, and that one knows only the
 * looks that come first.
 */

export interface SurfaceStage {
  /**
   * Takes in the balls of a plan. They are drawn until the next plan comes. Of their clouds only a share is shown, from 0
   * to 1. It says whether there are any.
   */
  take(plan: Plan, sight: Sight, held: GridsHeld, clouds: number, reliefUnder: boolean): boolean;
  draw(pass: GPURenderPassEncoder): void;
  /**
   * Lays the balls that show through what covers their ground into the pictures of that cover, under all that is there
   * already.
   */
  lay(pass: GPURenderPassEncoder): void;
  /**
   * Lays the balls whose ground still has their colours into pictures of the same formats, whole, as if nothing covered them.
   * Until `laid` is there it lays nothing.
   */
  layWhole(pass: GPURenderPassEncoder): void;
  /**
   * More shaders, which are built behind the pictures. The first one that is there draws every ball, but not to the pixel
   * where the eye is near, and `close` does that. It shows most looks as the plain one, until `whole` is there. With `under` nothing of a ball is worked out that lies under the ground
   * close by, and with `laid` one can be laid under its cover, where it shows through that. `quicker` is for pictures with
   * no ball that has a picture of its ground.
   */
  readonly more: Readonly<Record<'whole' | 'close' | 'under' | 'laid' | 'quicker', () => Promise<void>>>;
}

type Form = 'first' | 'far' | 'near' | 'under' | 'laid';

/** The net on which a ball lies under the ground close by, as the shader has it: its rows, and the corners of each. */
const ROWS = 32;
const CORNERS_A_ROW = 2 * (48 + 1);

/** What comes later lies under what is there. The colours are kept times how much they cover. */
const UNDER = { srcFactor: 'one-minus-dst-alpha', dstFactor: 'one' } as const;
/** It counts as far as its own last number says, and is added to what is there. */
const SO_FAR = { srcFactor: 'src-alpha', dstFactor: 'one' } as const;

const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;

/** What the balls are drawn with, beside their tiles. */
interface SurfaceReads {
  readonly bricks: readonly GPUTexture[];
  readonly sky: GPUTexture;
  /** The pieces of ground in the picture, as `RimNumbers` has them. */
  readonly rims: GPUBufferBinding;
  /** The same, told as if the cover of each were late, so that its ball lies under all of it. */
  readonly rimsUnderAll: GPUBufferBinding;
}

export async function buildSurface(
  chip: Chip,
  sight: GPUBufferBinding,
  { tiles, looks, pictures, climates }: GridPools,
  { bricks, sky, rims, rimsUnderAll }: SurfaceReads,
  elevation: readonly GPUBindGroupEntry[],
  only: readonly string[] | undefined,
  maps: { readonly survey: boolean; readonly ages: boolean },
): Promise<SurfaceStage> {
  const { device } = chip;
  const numbers = new BallNumbers();
  const { balls, layers, sheets, carriers, table } = numbers;
  const lists = [balls, layers, sheets, carriers, numbers.tiles, table];
  const names = ['balls', 'layers', 'sheets', 'what carries sheets', 'tiles shown', 'table of tiles'];
  const pools = lists.map(({ bytes }, at) => {
    return makeBufferPool(chip, names[at] ?? '', { slots: 1, bytes, usage: GPUBufferUsage.STORAGE });
  });
  // These choices last for the lifetime of the drawer. A branch on a uniform
  // would still compile every height sampler at each call to add_layers.
  // Keep the source line numbers for errors reported by buildShader.
  const heights = { tiles: elevation.length > 0, ...maps };
  const specialize = (code: string) =>
    code.replace(
      /^ *\/\/ heights (tiles|survey|ages)\r?\n[\s\S]*?^ *\/\/ heights end$/gm,
      (block: string, key: keyof typeof heights) => (heights[key] ? block : block.replace(/[^\n]+/g, '')),
    );
  // Automatic layout sees only resources read by these shader pieces.
  const atlas = maps.survey || maps.ages;
  const readings = atlas ? elevation : elevation.filter(({ binding }) => binding < 23);
  const survey = atlas ? ELEVATION : LOCAL_ELEVATION;
  const file = 'engine/stages/surface/balls.wgsl';
  const code = specialize(ballsCode);
  const fromAbove = { file: 'engine/stages/surface/from-above.wgsl', code: fromAboveCode };
  const dated = { file: 'engine/stages/surface/dated.wgsl', code: specialize(datedCode) };
  const pieces = [
    ...(heights.tiles ? [...survey, SURVEY_COVER] : []),
    fromAbove,
    { file: 'engine/stages/surface/settlements.wgsl', code: settlementsCode },
    dated,
    BY_DATE,
    EYE,
    FILLED,
    PRESSED,
    LAID,
    KEPT,
    CUBE,
    NEAR,
    NOISE,
    MAPPED,
    LIVING,
    CLIMATE,
    CLOUDS,
  ];
  const withLooks = (looks?: readonly string[]) => {
    return buildShader(chip, file, code, ...pieces, ...piecesOfLooks(looks));
  };
  let all: Promise<GPUShaderModule> | undefined;
  /** The shader with every look. Whoever asks a second time gets the same. */
  const withAll = () => {
    all ??= withLooks(only);
    return all;
  };
  const layered = { dimension: '2d-array' } as const;
  const [RIMS, CLIMATES] = [18, 19] as const;
  /** The maps of climates, for a shader with some looks. It may be given them only where one of those reads them. */
  const climatesFor = (looks?: readonly string[]): readonly GPUBindGroupEntry[] => {
    const isShown = looks?.some(showsClimate) ?? true;
    return isShown ? [{ binding: CLIMATES, resource: climates.texture.createView(layered) }] : [];
  };
  const resources = [
    sight,
    ...pools.map((pool) => pool.at(0)),
    tiles.pool.texture.createView(layered),
    looks.pool.texture.createView(layered),
    device.createSampler(),
    device.createSampler({ ...ROUND_AGAIN, ...SMOOTH }),
    ...bricks.map((brick) => brick.createView()),
    pictures.colour.texture.createView(layered),
    pictures.ground.texture.createView(layered),
    sky.createView({ dimension: 'cube' }),
    pictures.times.texture.createView(layered),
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
      readonly more?: readonly GPUBindGroupEntry[];
      /** What it reads in the place of some of that where balls are laid whole. */
      readonly whole?: GPUBindGroupEntry;
      readonly shader?: Promise<GPUShaderModule>;
    },
  ) => {
    const { targets, more = climatesFor(only), whole, shader = withAll(), ...others } = how;
    const module = await shader;
    const constants = { ...across, NEAR: Number(isNear), PICTURED: Number(isPictured) };
    const pipeline = await device.createRenderPipelineAsync({
      label: `${label}${isPictured ? ', with a picture' : ''}`,
      layout: 'auto',
      vertex: { module, entryPoint: vertex },
      fragment: { module, entryPoint: fragment, targets: [...targets], constants },
      ...others,
    });
    const reading = (more: readonly GPUBindGroupEntry[]) => {
      return device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [...resources.map((resource, binding) => ({ binding, resource })), ...more, ...readings],
      });
    };
    const kept = more.filter(({ binding }) => binding !== whole?.binding);
    return { pipeline, reads: reading(more), ...(whole && { readsWhole: reading([...kept, whole]) }) };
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
      // Its lamps and its ink count as far as the cover does not yet.
      { format: lamps, blend: { color: SO_FAR, alpha: SO_FAR } },
    ],
    more: [{ binding: RIMS, resource: rims }, ...climatesFor(only)],
    whole: { binding: RIMS, resource: rimsUnderAll },
  };
  const firstLooks = FIRST_LOOKS.filter((look) => only?.includes(look) ?? true);
  const build = {
    first: (isPictured: boolean) =>
      built('balls in the first looks', { isNear: false, isPictured }, ['box', 'fill'], {
        ...filling,
        shader: withLooks(firstLooks),
        more: climatesFor(firstLooks),
      }),
    far: (isPictured: boolean) => built('balls', { isNear: false, isPictured }, ['box', 'fill'], filling),
    near: (isPictured: boolean) =>
      built('balls close by', { isNear: true, isPictured }, ['box', 'fill'], filling),
    under: (isPictured: boolean) =>
      built('balls under the ground close by', { isNear: true, isPictured }, ['net', 'fill_under'], filling),
    laid: (isPictured: boolean) =>
      built('balls under their cover', { isNear: true, isPictured }, ['all_round', 'lay_under'], under),
  } as const;
  /** The ways to draw balls that are built: those that know of pictures of a ground, and those that know of none. */
  type Ways = Partial<Record<Form, Awaited<ReturnType<typeof built>>>>;
  const [pictured, plain]: readonly [Ways, Ways] = [{ first: await build.first(true) }, {}];
  /** The way for the balls of the last plan. What knows of pictures draws those without one as well. */
  const way = (form: Form) => (numbers.isPictured ? undefined : plain[form]) ?? pictured[form];
  function layAll(pass: GPURenderPassEncoder, balls: readonly number[], which: 'reads' | 'readsWhole'): void {
    const how = way('laid');
    const reads = how?.[which];
    if (!how || !reads) return;
    for (const ball of balls) {
      pass.setPipeline(how.pipeline);
      pass.setBindGroup(0, reads);
      pass.draw(3, 1, 0, ball);
    }
  }
  return {
    more: {
      async whole() {
        pictured.far = await build.far(true);
      },
      async close() {
        pictured.near = await build.near(true);
      },
      async under() {
        pictured.under = await build.under(true);
      },
      async laid() {
        pictured.laid = await build.laid(true);
      },
      async quicker() {
        for (const form of ['far', 'near', 'under', 'laid'] as const) plain[form] = await build[form](false);
      },
    },
    take(plan, sight, held, clouds, reliefUnder) {
      numbers.take(plan, sight, held, clouds, reliefUnder);
      for (const [at, { written }] of lists.entries()) pools[at]?.write(0, written);
      return numbers.isCloudy;
    },
    draw(pass) {
      const under = way('under');
      const covered = under ? numbers.covered : 0;
      const far = way('far') ?? way('first');
      const [others, near] = [numbers.balls.count - numbers.near, numbers.near - covered];
      for (const [how, count, first, corners, rows] of [
        [far, others, 0, 4, 1],
        [way('near') ?? far, near, others, 4, 1],
        [under, covered, others + near, CORNERS_A_ROW, ROWS],
      ] as const) {
        if (!how || count === 0) continue;
        pass.setPipeline(how.pipeline);
        pass.setBindGroup(0, how.reads);
        pass.draw(corners, count * rows, 0, first * rows);
      }
    },
    lay: (pass) => layAll(pass, numbers.through, 'reads'),
    layWhole: (pass) => layAll(pass, numbers.toning, 'readsWhole'),
  };
}

/** Whether a body in a plan, or a layer on one, has a look that is not among the first. */
export function hasLaterLook({ things, globes }: Plan): boolean {
  const isLater = (look?: string) => look !== undefined && !FIRST_LOOKS.includes(look);
  const isLayerLater = ({ look }: LayerSeen) => isLater(look);
  return (
    globes.some(({ layers }) => layers.some(isLayerLater)) ||
    things.some(({ ball }) => {
      return ball && (isLater(ball.look) || isLater(ball.from?.look) || ball.layers.some(isLayerLater));
    })
  );
}
