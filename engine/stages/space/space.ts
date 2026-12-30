import { EYE } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { DrawPass, Pass } from '../../gpu/passes.ts';
import { giveBackPicture, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader, type ShaderPiece } from '../../gpu/shaders.ts';
import { keptWhileNeeded } from '../../gpu/spare.ts';
import { numbersOf, type Sight } from '../../plan/eye.ts';
import type { Plan } from '../../plan/plan.ts';
import { GLARE } from '../../plan/space.ts';
import { BILLOWS, makeBillows } from './billows.ts';
import { Bodies } from './bodies.ts';
import { ARM } from './discs.ts';
import { makeFields } from './fields.ts';
import { Gases } from './gas.ts';
import gasCode from './gas.wgsl?raw';
import glowCode from './glow.wgsl?raw';
import halosCode from './halos.wgsl?raw';
import joinedCode from './joined.wgsl?raw';
import laidCode from './laid.wgsl?raw';
import { lensOf } from './lens.ts';
import type { CataloguesHeld } from './listed.ts';
import { Matters } from './matters.ts';
import { buildMembers, FIRST_BODY } from './members.ts';
import { blocksFor, PARTS_BYTES, Parts, pastOf, type Stand } from './past.ts';
import { ARMS, BEHIND, GRID, PARTS, POINTS, SEEN } from './pieces.ts';
import { POINT_BYTES } from './points.ts';
import { roomFor } from './room.ts';
import starsCode from './stars.wgsl?raw';
import { buildThreads, type Cubes, THREADS } from './threads.ts';

/*
 * The stage of deep space: stars, galaxies and rocks by rule, gas and dust, and bodies too far away to show a disc. It
 * draws onto the picture of light, behind and before what has a surface.
 */

export interface SpaceStage {
  /** What it works out before it draws, in the order that this runs. */
  readonly passes: readonly Pass[];
  /** Adds light to what was drawn before, and takes some of that away. It comes after all the others. */
  readonly pass: DrawPass;
  /**
   * Takes in what a plan says of deep space. It is drawn until the next plan comes. A picture that follows another one,
   * with so many of them `aSecond`, may take a part of its glow from there.
   */
  take(plan: Plan, held: CataloguesHeld, sight: Sight, aSecond?: number, eye?: Float32Array): void;
  /** Whether the last picture took a part of its glow from the one before. */
  readonly leansBack: boolean;
  /** Draws onto this picture from now on. */
  over(picture: LightAndDepth): void;
}

/** The picture that the stage draws onto. */
export interface LightAndDepth {
  /** Its size in pixels. A picture may be drawn in fewer. */
  readonly room: { readonly width: number; readonly height: number };
  readonly light: GPUTextureView;
  readonly depths: GPUTextureView;
}

/** Light that is worked out with fewer pixels, and laid over the picture. */
const INNER = 'rgba16float';

/** Leaves the fourth number as it is. In the picture itself it says how an edge cuts a pixel, and that is not ours. */
const UNTOLD: GPUBlendComponent = { srcFactor: 'zero', dstFactor: 'one' };
const ADD: GPUBlendState = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: UNTOLD };
/** Lays light over a picture, and leaves so much of what is behind as the fourth number of that light says. */
const COVER: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'src-alpha' };
/** The same among layers, which together leave what each of them leaves of the others. */
const LAY: GPUBlendState = { color: COVER, alpha: { srcFactor: 'zero', dstFactor: 'src-alpha' } };

/** What the stage draws of a plan. */
type Sky = Pick<Plan, 'strewn' | 'points' | 'catalogue' | 'exposure' | 'width'>;

export async function buildSpace(
  chip: Chip,
  sight: GPUBufferBinding,
  format: GPUTextureFormat,
): Promise<SpaceStage> {
  const { device } = chip;
  const shader = (name: string, code: string, ...pieces: readonly ShaderPiece[]) => {
    return buildShader(chip, `engine/stages/space/${name}.wgsl`, code, ...pieces);
  };
  const drawing = async (
    label: string,
    building: Promise<GPUShaderModule>,
    onto: GPUTextureFormat,
    blend?: GPUBlendState,
    constants: Record<string, number> = {},
  ) => {
    const module = await building;
    return await device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, constants },
      fragment: { module, constants, targets: [{ format: onto, ...(blend && { blend }) }] },
      primitive: { topology: 'triangle-strip' },
    });
  };
  const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags = GPUBufferUsage.STORAGE) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage });
  };
  const lens = pool('lens', 16, GPUBufferUsage.UNIFORM);
  const ofParts = pool('parts of the glow', PARTS_BYTES, GPUBufferUsage.UNIFORM);
  const volume = shader('glow', glowCode, EYE, ARMS, BEHIND, PARTS);
  const lightOf = (forming: boolean) =>
    drawing(forming ? 'forming' : 'glow', volume, INNER, LAY, {
      SIDE: BILLOWS.side,
      LAST: BILLOWS.levels - 1,
      FORMING: Number(forming),
    });
  const [members, stars, halos, gas, glow, forming, joined, laid, billows, threads] = await Promise.all([
    buildMembers(chip, sight, lens.at(0)),
    drawing('stars', shader('stars', starsCode, EYE, POINTS, SEEN), format, ADD, {
      FIRST_BODY,
      GLARE: GLARE.reach,
      ...ARM,
    }),
    drawing('halos', shader('halos', halosCode, EYE, POINTS, SEEN), INNER, ADD, { FIRST_BODY }),
    drawing('gas', shader('gas', gasCode, EYE, BEHIND, PARTS, GRID), INNER, LAY),
    lightOf(false),
    lightOf(true),
    drawing('joined', shader('joined', joinedCode, EYE, BEHIND, PARTS), INNER),
    drawing('laid', shader('laid', laidCode, EYE, BEHIND), format, { color: COVER, alpha: UNTOLD }),
    makeBillows(chip),
    buildThreads(chip),
  ]);

  const [matters, gases, bodies, ofLens] = [new Matters(), new Gases(), new Bodies(), roomFor(16)];
  const fields = makeFields(device);
  const things = pool('things that glow', matters.things.bytes.byteLength);
  const allMatters = pool('what glows and what dims', matters.matters.bytes.byteLength);
  const allGases = pool('gas of webs', gases.bytes);
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });

  const reading = (pipeline: GPURenderPipeline, all: readonly GPUBindingResource[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  let drawn: Sight['pixels'] = [1, 1];
  let inner: Inner | undefined;
  const parts = new Parts();
  /** From where the last picture saw its glow. There is none where that is of no use any more. */
  let stood: Stand | undefined;
  let leansBack = false;
  /** Which of its two pictures the glow is in. The other one holds that of the picture before. */
  let now: 0 | 1 = 0;
  /** Draws the squares of all points: those that the chip has counted, and the bodies. */
  const drawPoints = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, read: GPUBindGroup) => {
    if (members.eighths + bodies.count === 0) return;
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, read);
    if (members.eighths > 0) pass.drawIndirect(members.squares.buffer, 0);
    if (bodies.count > 0) pass.draw(4, bodies.count, 0, FIRST_BODY);
  };
  /** The threads that gas is drawn along, where the picture shows any gas of a web. It shows none until they are there. */
  const cubesOfGas = () => (gases.count > 0 ? threads.cubes : undefined);
  const isGlowing = () => matters.count.things > 0 || cubesOfGas() !== undefined;
  const isNeeded = () => members.eighths + bodies.count > 0 || isGlowing();

  let onto: LightAndDepth | undefined;
  /** The pictures of the glow and of the halos are large, and close to a ground nothing needs them. */
  const isKept = keptWhileNeeded();
  function keepPictures(): void {
    const isHere = isKept(isNeeded());
    if (isHere === (inner !== undefined)) return;
    inner?.giveBack();
    stood = undefined;
    inner = isHere && onto ? innerFor(onto) : undefined;
  }

  function innerFor({ room, light, depths }: LightAndDepth): Inner {
    const glowing = [1, 2].map((one) => {
      return makeInnerPicture(chip, `glow ${one}`, { ...smaller(room, 2), format: INNER });
    });
    const fresh = makeInnerPicture(chip, 'new pixels of the glow', { ...smaller(room, 4), format: INNER });
    const haloed = makeInnerPicture(chip, 'halos', { ...smaller(room, 4), format: INNER });
    const glows = glowing.map((one) => one.createView()) as [GPUTextureView, GPUTextureView];
    const [freshView, halosView] = [fresh.createView(), haloed.createView()];
    const eachOf = (read: (glow: GPUTextureView, before: GPUTextureView) => GPUBindGroup) => {
      return [read(glows[0], glows[1]), read(glows[1], glows[0])] as const;
    };
    const listed = [sight, lens.at(0), members.points.at(0), members.before.at(0), depths];
    const shining = [
      sight,
      things.at(0),
      allMatters.at(0),
      billows.view,
      billows.sampler,
      depths,
      ofParts.at(0),
      fields.view,
    ];
    let readsGas: GPUBindGroup | undefined;
    return {
      light,
      glows,
      fresh: freshView,
      halos: halosView,
      reads: {
        stars: reading(stars, listed),
        halos: reading(halos, listed),
        glow: reading(glow, shining),
        forming: reading(forming, shining),
        gas(cubes) {
          const tornBy = [billows.view, billows.sampler];
          readsGas ??= reading(gas, [sight, allGases.at(0), ...cubes, ...tornBy, depths, ofParts.at(0)]);
          return readsGas;
        },
        joined: eachOf((_, before) => {
          return reading(joined, [sight, ofParts.at(0), freshView, before, depths, between]);
        }),
        laid: eachOf((glow) => reading(laid, [sight, glow, halosView, depths, between])),
      },
      giveBack() {
        for (const one of [...glowing, fresh, haloed]) giveBackPicture(chip, one);
      },
    };
  }

  return {
    get leansBack() {
      return leansBack;
    },
    take(plan, held, sight, aSecond, eye = numbersOf(sight)) {
      // A flat picture is one of the ground, and no sky shows over it.
      const { exposure, width } = plan;
      const shown: Sky = sight.perspective > 0 ? plan : { exposure, width, strewn: [], points: [] };
      const { strewn, points: seen } = shown;
      drawn = sight.pixels;
      const lensNow = lensOf(sight, exposure);
      members.take(shown, held, lensNow, eye);
      matters.take(strewn, width, sight, lensNow);
      if (matters.fields.size) fields.take(matters.fields);
      gases.take(strewn, sight);
      bodies.take(seen, width, sight, exposure);
      if (matters.count.things > 0) {
        things.write(0, matters.written.things);
        allMatters.write(0, matters.written.matters);
      }
      if (gases.isNear) threads.further(piecesFor(gases.count > 0, aSecond !== undefined));
      keepPictures();
      const cubes = cubesOfGas();
      if (cubes) {
        allGases.write(0, gases.written);
        // Nothing may be made any more once the picture is being drawn.
        there(inner).reads.gas(cubes);
      }
      const { stand } = matters;
      // The threads of a web are thin, and lie before and behind each other. As the eye moves, no one place of the picture
      // before has all of them that a pixel shows. So a picture of a web works out every pixel.
      const isSoft = cubes === undefined;
      const past = aSecond && isSoft && stand && stood ? pastOf(stand, stood) : undefined;
      leansBack = past !== undefined;
      if (aSecond && stand && stood && past) parts.some(past, stand, stood, blocksFor(aSecond));
      else parts.whole(drawn);
      ofParts.write(0, parts.written);
      now = now === 0 ? 1 : 0;
      stood = stand;
      ofLens.real.set([lensNow.core, GLARE.bright]);
      ofLens.whole[2] = members.eighths;
      ofLens.real[3] = lensNow.finer;
      lens.write(0, ofLens.bytes);
      if (bodies.count > 0) {
        device.queue.writeBuffer(members.points.buffer, FIRST_BODY * POINT_BYTES, bodies.written);
      }
    },
    over(picture) {
      onto = picture;
      if (!inner) return;
      inner.giveBack();
      stood = undefined;
      inner = innerFor(picture);
    },
    passes: [
      members.pass,
      {
        name: 'glow',
        isNeeded,
        onto: () => cleared(leansBack ? there(inner).fresh : there(inner).glows[now]),
        draw(pass) {
          if (!isGlowing()) return;
          pass.setViewport(0, 0, ...parts.size, 0, 1);
          // The gas of a web lies behind all that has come together in it.
          const cubes = cubesOfGas();
          if (cubes) {
            pass.setPipeline(gas);
            pass.setBindGroup(0, there(inner).reads.gas(cubes));
            pass.draw(3, gases.count);
          }
          if (matters.count.things > 0) {
            pass.setPipeline(matters.forming ? forming : glow);
            pass.setBindGroup(0, there(inner).reads[matters.forming ? 'forming' : 'glow']);
            pass.draw(4, matters.count.things);
          }
        },
      },
      {
        name: 'glow',
        isNeeded: () => leansBack,
        onto: () => cleared(there(inner).glows[now]),
        draw(pass) {
          pass.setViewport(0, 0, drawn[0] / 2, drawn[1] / 2, 0, 1);
          pass.setPipeline(joined);
          pass.setBindGroup(0, there(inner).reads.joined[now]);
          pass.draw(3);
        },
      },
      {
        name: 'halos',
        isNeeded,
        onto: () => cleared(there(inner).halos),
        draw(pass) {
          pass.setViewport(0, 0, drawn[0] / 4, drawn[1] / 4, 0, 1);
          drawPoints(pass, halos, there(inner).reads.halos);
        },
      },
    ],
    pass: {
      name: 'space',
      isNeeded,
      onto: () => ({
        colorAttachments: [{ view: there(inner).light, loadOp: 'load', storeOp: 'store' }],
      }),
      draw(pass) {
        pass.setViewport(0, 0, ...drawn, 0, 1);
        pass.setPipeline(laid);
        pass.setBindGroup(0, there(inner).reads.laid[now]);
        pass.draw(3);
        drawPoints(pass, stars, there(inner).reads.stars);
      },
    },
  };
}

/** What hangs on the size of the picture. */
interface Inner {
  readonly light: GPUTextureView;
  /** The glow of this picture and of the one before, which take turns. */
  readonly glows: readonly [GPUTextureView, GPUTextureView];
  /** The pixels of the glow that a picture works out where it takes the others from the one before. */
  readonly fresh: GPUTextureView;
  readonly halos: GPUTextureView;
  readonly reads: Readonly<Record<'stars' | 'halos' | 'glow' | 'forming', GPUBindGroup>> &
    /** One for each of the two pictures that the glow may be in. */
    Readonly<Record<'joined' | 'laid', readonly [GPUBindGroup, GPUBindGroup]>> & {
      /** The gas of webs, along the threads that these cubes hold. */
      gas(cubes: Cubes): GPUBindGroup;
    };
  giveBack(): void;
}

function there(inner: Inner | undefined): Inner {
  if (inner) return inner;
  throw new Error('Deep space has no picture to draw onto. Give it one with "over" first.');
}

/**
 * How many pieces of the threads of all webs are worked out for a picture. One that stands alone lacks nothing. In a run of
 * pictures a piece at a time is made ready before any web shows, and more at a time where one shows already.
 */
function piecesFor(isShown: boolean, isInRun: boolean): number {
  if (!isInRun) return isShown ? THREADS.pieces : 0;
  return isShown ? 8 : 1;
}

function smaller({ width, height }: LightAndDepth['room'], times: number) {
  return { width: Math.ceil(width / times), height: Math.ceil(height / times) };
}

function cleared(view: GPUTextureView): GPURenderPassDescriptor {
  return { colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] };
}
