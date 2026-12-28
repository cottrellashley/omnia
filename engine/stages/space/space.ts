import { EYE } from '../../../kit/shaders/pieces.ts';
import type { Chip } from '../../gpu/chip.ts';
import type { Pass } from '../../gpu/passes.ts';
import { giveBackPicture, makeBufferPool, makeInnerPicture } from '../../gpu/pools.ts';
import { buildShader, type ShaderPiece } from '../../gpu/shaders.ts';
import type { Sight } from '../../plan/eye.ts';
import type { Plan } from '../../plan/plan.ts';
import { FAINTEST, GLARE, ROOM, TOGETHER } from '../../plan/space.ts';
import armsCode from './arms.wgsl?raw';
import behindCode from './behind.wgsl?raw';
import { makeBillows } from './billows.ts';
import { Bodies, POINT_BYTES } from './bodies.ts';
import countedCode from './counted.wgsl?raw';
import glowCode from './glow.wgsl?raw';
import halosCode from './halos.wgsl?raw';
import laidCode from './laid.wgsl?raw';
import { Laying } from './laying.ts';
import { lensOf } from './lens.ts';
import { Matters } from './matters.ts';
import membersCode from './members.wgsl?raw';
import pointsCode from './points.wgsl?raw';
import { roomFor } from './room.ts';
import seenCode from './seen.wgsl?raw';
import starsCode from './stars.wgsl?raw';

/*
 * The stage of deep space: stars, galaxies and rocks by rule, gas and dust, and bodies too far away to show a disc. It
 * draws onto the picture of light, behind and before what has a surface.
 */

export interface SpaceStage {
  /** Its passes, in the order that they run. They add light to what was drawn before them, and take some of it away. */
  readonly passes: readonly Pass[];
  /** Takes in what a plan says of deep space. It is drawn until the next plan comes. */
  take(plan: Plan, sight: Sight): void;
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

const ADD: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};
/** Lays light over a picture, and leaves so much of what is behind as its fourth number says. */
const LAY: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'src-alpha' },
};

const piece = (name: string, code: string): ShaderPiece => ({
  file: `engine/stages/space/${name}.wgsl`,
  code,
});
const ARMS = piece('arms', armsCode);
const BEHIND = piece('behind', behindCode);
const POINTS = piece('points', pointsCode);
const SEEN = piece('seen', seenCode);

const NO_SKY = { strewn: [], points: [] } as const;

/** The members of swarms come first in the list of points, and after them the bodies. */
const FIRST_BODY = ROOM.eighths * TOGETHER;

export async function buildSpace(
  chip: Chip,
  sight: GPUBufferBinding,
  format: GPUTextureFormat,
): Promise<SpaceStage> {
  const { device } = chip;
  const shader = (name: string, code: string, ...pieces: readonly ShaderPiece[]) => {
    return buildShader(chip, `engine/stages/space/${name}.wgsl`, code, ...pieces);
  };
  const working = async (label: string, building: Promise<GPUShaderModule>) => {
    const module = await building;
    return await device.createComputePipelineAsync({ label, layout: 'auto', compute: { module } });
  };
  const drawing = async (
    label: string,
    building: Promise<GPUShaderModule>,
    onto: GPUTextureFormat,
    blend: GPUBlendState,
    constants: Record<string, number> = {},
  ) => {
    const module = await building;
    return await device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module, constants },
      fragment: { module, constants, targets: [{ format: onto, blend }] },
      primitive: { topology: 'triangle-strip' },
    });
  };
  const [members, counted, stars, halos, glow, laid, billows] = await Promise.all([
    working('members', shader('members', membersCode, EYE, POINTS, ARMS)),
    working('points counted', shader('counted', countedCode, POINTS)),
    drawing('stars', shader('stars', starsCode, EYE, POINTS, SEEN), format, ADD, {
      FIRST_BODY,
      GLARE: GLARE.reach,
    }),
    drawing('halos', shader('halos', halosCode, EYE, POINTS, SEEN), INNER, ADD, { FIRST_BODY }),
    drawing('glow', shader('glow', glowCode, EYE, POINTS, ARMS, BEHIND), INNER, LAY),
    drawing('laid', shader('laid', laidCode, EYE, BEHIND), format, LAY),
    makeBillows(chip),
  ]);

  const { STORAGE, UNIFORM, INDIRECT } = GPUBufferUsage;
  const pool = (name: string, bytes: number, usage: GPUBufferUsageFlags = STORAGE) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage });
  };
  const [laying, matters, bodies] = [new Laying(), new Matters(), new Bodies()];
  const numbers = {
    swarms: pool('swarms', laying.swarms.bytes.byteLength),
    bands: pool('bands of swarms', laying.bands.bytes.byteLength),
    cells: pool('cells of swarms', laying.cells.bytes.byteLength),
    eighths: pool('eighths of cells', laying.eighths.bytes.byteLength),
    things: pool('things that glow', matters.things.bytes.byteLength),
    matters: pool('what glows and what dims', matters.matters.bytes.byteLength),
  };
  const lens = pool('lens', 16, UNIFORM);
  const ofLens = roomFor(16);
  const points = pool('points of light', (FIRST_BODY + ROOM.bodies) * POINT_BYTES);
  const seenIn = pool('points in each eighth', ROOM.eighths * 4);
  const before = pool('points before each eighth', ROOM.eighths * 4);
  const squares = pool('squares to draw', 16, STORAGE | INDIRECT);
  const between = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });

  const reading = (pipeline: GPUComputePipeline | GPURenderPipeline, all: readonly GPUBindingResource[]) => {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: all.map((resource, binding) => ({ binding, resource })),
    });
  };
  const { swarms, bands, cells, eighths } = numbers;
  const membersRead = reading(members, [
    sight,
    ...[swarms, bands, cells, eighths, points, seenIn].map((pool) => pool.at(0)),
  ]);
  const countedRead = reading(
    counted,
    [seenIn, before, squares, lens].map((pool) => pool.at(0)),
  );

  let drawn: Sight['pixels'] = [1, 1];
  let inner: Inner | undefined;
  /** Draws the squares of all points: those that the chip has counted, and the bodies. */
  const drawPoints = (pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, read: GPUBindGroup) => {
    if (laying.count.eighths + bodies.count === 0) return;
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, read);
    if (laying.count.eighths > 0) pass.drawIndirect(squares.buffer, 0);
    if (bodies.count > 0) pass.draw(4, bodies.count, 0, FIRST_BODY);
  };
  return {
    take(plan, sight) {
      // A flat picture is one of the ground, and no sky shows over it.
      const { strewn, points: seen, exposure, width } = sight.perspective > 0 ? plan : { ...plan, ...NO_SKY };
      drawn = sight.pixels;
      const lensNow = lensOf(sight, exposure);
      laying.take(strewn, width, lensNow);
      matters.take(strewn, width, sight, lensNow);
      bodies.take(seen, width, sight, exposure);
      const written = { ...laying.written, ...matters.written };
      for (const name of Object.keys(numbers) as (keyof typeof numbers)[]) {
        if (written[name].byteLength > 0) numbers[name].write(0, written[name]);
      }
      ofLens.real.set([lensNow.core, GLARE.bright, FAINTEST.star]);
      ofLens.whole[3] = laying.count.eighths;
      lens.write(0, ofLens.bytes);
      if (bodies.count > 0)
        chip.device.queue.writeBuffer(points.buffer, FIRST_BODY * POINT_BYTES, bodies.written);
    },
    over({ room, light, depths }) {
      inner?.giveBack();
      const glowing = makeInnerPicture(chip, 'glow', { ...smaller(room, 2), format: INNER });
      const haloed = makeInnerPicture(chip, 'halos', { ...smaller(room, 4), format: INNER });
      const [glowView, halosView] = [glowing.createView(), haloed.createView()];
      const listed = [sight, lens.at(0), points.at(0), before.at(0), depths];
      inner = {
        light,
        glow: glowView,
        halos: halosView,
        reads: {
          stars: reading(stars, listed),
          halos: reading(halos, listed),
          glow: reading(glow, [
            sight,
            lens.at(0),
            numbers.things.at(0),
            numbers.matters.at(0),
            billows.view,
            billows.sampler,
            depths,
          ]),
          laid: reading(laid, [sight, glowView, halosView, depths, between]),
        },
        giveBack() {
          for (const one of [glowing, haloed]) giveBackPicture(chip, one);
        },
      };
    },
    passes: [
      {
        name: 'members laid out',
        work(pass) {
          if (laying.count.eighths === 0) return;
          pass.setPipeline(members);
          pass.setBindGroup(0, membersRead);
          pass.dispatchWorkgroups(laying.count.eighths);
          pass.setPipeline(counted);
          pass.setBindGroup(0, countedRead);
          pass.dispatchWorkgroups(1);
        },
      },
      {
        name: 'glow',
        onto: () => cleared(held(inner).glow),
        draw(pass) {
          if (matters.count.things === 0) return;
          pass.setViewport(0, 0, drawn[0] / 2, drawn[1] / 2, 0, 1);
          pass.setPipeline(glow);
          pass.setBindGroup(0, held(inner).reads.glow);
          pass.draw(4, matters.count.things);
        },
      },
      {
        name: 'halos',
        onto: () => cleared(held(inner).halos),
        draw(pass) {
          pass.setViewport(0, 0, drawn[0] / 4, drawn[1] / 4, 0, 1);
          drawPoints(pass, halos, held(inner).reads.halos);
        },
      },
      {
        name: 'space',
        onto: () => ({
          colorAttachments: [{ view: held(inner).light, loadOp: 'load', storeOp: 'store' }],
        }),
        draw(pass) {
          if (laying.count.eighths + matters.count.things + bodies.count === 0) return;
          pass.setViewport(0, 0, ...drawn, 0, 1);
          pass.setPipeline(laid);
          pass.setBindGroup(0, held(inner).reads.laid);
          pass.draw(3);
          drawPoints(pass, stars, held(inner).reads.stars);
        },
      },
    ],
  };
}

/** What hangs on the size of the picture. */
interface Inner {
  readonly light: GPUTextureView;
  readonly glow: GPUTextureView;
  readonly halos: GPUTextureView;
  readonly reads: Readonly<Record<'stars' | 'halos' | 'glow' | 'laid', GPUBindGroup>>;
  giveBack(): void;
}

function held(inner: Inner | undefined): Inner {
  if (inner) return inner;
  throw new Error('Deep space has no picture to draw onto. Give it one with "over" first.');
}

function smaller({ width, height }: LightAndDepth['room'], times: number) {
  return { width: Math.ceil(width / times), height: Math.ceil(height / times) };
}

function cleared(view: GPUTextureView): GPURenderPassDescriptor {
  return { colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'store' }] };
}
