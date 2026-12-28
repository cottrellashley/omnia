import type { Id } from '../../contract/names.ts';
import { airRound } from '../../kit/looks/looks.ts';
import { colourOfWarmth } from '../../kit/looks/warmth.ts';
import { DRAWN, EYE, FILLED, SHADE } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import type { Ball, Lamp, Plan, Spot } from '../plan/plan.ts';
import { toldOf } from '../plan/waiting.ts';
import airCode from './air.wgsl?raw';
import lightCode from './light.wgsl?raw';
import { LIGHT_FORMAT, type SharedPicture } from './picture.ts';
import type { ShadePass } from './shade.ts';

/* The pass that works out light from the picture that the stages have filled. */

/** The words of 4 bytes in each number of `light.wgsl`, and for how many of each there is room. */
const [BODY, LAMP, SHADOW] = [24, 8, 8] as const;
const [BODIES, LAMPS, SHADOWS] = [4096, 1024, 1024] as const;
/** So many bodies are drawn with their air at once: those that fill the most of the picture. */
const WITH_AIR = 8;
/** A lamp that gives less than this share of the light on a body is left out. */
const FAINT = 1 / 512;
/** Light that comes and goes so often a second is still seen to do so, and at so many times only the mean of it is left. */
const [SEEN, BLURRED] = [2, 3] as const;

/** The numbers of the light in one picture. */
export class LightNumbers {
  readonly #bodies = new Float32Array(BODIES * BODY);
  readonly #counts = new Uint32Array(this.#bodies.buffer);
  readonly #lamps = new Float32Array(LAMPS * LAMP);
  readonly #shadows = new Float32Array(SHADOWS * SHADOW);
  readonly #before = new Uint32Array(this.#shadows.buffer);
  readonly #withAir = new Uint32Array(1 + WITH_AIR);
  #used = { bodies: 0, lamps: 0, shadows: 0 };

  /** Writes the bodies of a plan, with what lights them, in the place of those of the last one. */
  take(plan: Plan): void {
    this.#used = { bodies: Math.min(plan.things.length, BODIES), lamps: 0, shadows: 0 };
    this.#bodies.fill(0, 0, this.#used.bodies * BODY);
    const withAir: { readonly at: number; readonly radius: number }[] = [];
    for (const [at, seen] of plan.things.slice(0, BODIES).entries()) {
      const { thing, at: middle, radius, ball } = seen;
      if (!ball) continue;
      const row = at * BODY;
      this.#bodies.set([...middle, radius], row);
      const lamps = overYears(lampsOn(thing, middle, plan.lamps), ball);
      this.#counts.set([this.#used.lamps, 0, this.#used.shadows, 0], row + 12);
      this.#bodies.set([...ball.axes[2], meanOf(ball.rhythm?.days ?? 0)], row + 16);
      const under = plan.lands.filter(({ on }) => on === thing).map((land) => land.under);
      this.#bodies[row + 20] = Math.max(0, ...under);
      for (const lamp of lamps) this.#lamp(lamp, row);
      this.#shadowsOn(thing, lamps, plan, row);
      const air = airRound(ball.look, ball.from);
      // Air has a day side and a night side as well, so it shows only round ground that shows.
      if (!air || toldOf(plan, seen) === 'nothing') continue;
      const { scatters, high, haze, hazeHigh } = air;
      this.#bodies.set([...scatters, high, haze, hazeHigh], row + 4);
      withAir.push({ at, radius });
    }
    const largest = withAir.sort((a, b) => b.radius - a.radius).slice(0, WITH_AIR);
    this.#withAir.set([largest.length, ...largest.map(({ at }) => at)]);
  }

  #lamp({ way, radius, gives }: LampOn, row: number): void {
    const { lamps } = this.#used;
    if (lamps === LAMPS) return;
    this.#lamps.set([...way, radius, ...gives, 0], lamps * LAMP);
    this.#used.lamps += 1;
    this.#counts[row + 13] = (this.#counts[row + 13] ?? 0) + 1;
  }

  #shadowsOn(thing: Id, lamps: readonly LampOn[], { shadows }: Plan, row: number): void {
    for (const { on, lamp, at, radius, strength } of shadows) {
      const which = lamps.findIndex(({ of }) => of === lamp);
      if (on !== thing || which < 0 || this.#used.shadows === SHADOWS) continue;
      const first = this.#used.shadows * SHADOW;
      this.#shadows.set([...at, radius], first);
      this.#before[first + 4] = which;
      this.#shadows[first + 5] = strength;
      this.#used.shadows += 1;
      this.#counts[row + 15] = (this.#counts[row + 15] ?? 0) + 1;
    }
  }

  get bodies(): Float32Array<ArrayBuffer> {
    return this.#bodies.subarray(0, this.#used.bodies * BODY);
  }
  get lamps(): Float32Array<ArrayBuffer> {
    return this.#lamps.subarray(0, this.#used.lamps * LAMP);
  }
  get shadows(): Float32Array<ArrayBuffer> {
    return this.#shadows.subarray(0, this.#used.shadows * SHADOW);
  }
  get withAir(): Uint32Array<ArrayBuffer> {
    return this.#withAir;
  }
}

/** A lamp as a body has it in its sky. */
interface LampOn {
  readonly of: Id;
  /** The way to it from the middle of the body, in widths. */
  readonly way: Spot;
  readonly radius: number;
  readonly gives: Spot;
}

/** The lamp that gives a body the most light. It is the first one that the light of the picture asks. */
export function brightestOn(thing: Id, middle: Spot, lamps: readonly Lamp[]): Lamp | undefined {
  const [first] = lampsOn(thing, middle, lamps);
  return lamps.find((lamp) => lamp.thing === first?.of);
}

/**
 * The lamps that shine on a body. Together they give it a light of 1, however far they are. So a picture shows a body far
 * out as well as one close to its star, as a camera does that is set anew for each.
 */
function lampsOn(thing: Id, middle: Spot, lamps: readonly Lamp[]): readonly LampOn[] {
  const others = lamps
    .filter((lamp) => lamp.thing !== thing)
    .map((lamp) => {
      const way = [lamp.at[0] - middle[0], lamp.at[1] - middle[1], lamp.at[2] - middle[2]] as const;
      const far = Math.max(Math.hypot(...way), lamp.radius);
      return { lamp, way, strength: lamp.watts / far ** 2 };
    });
  const all = others.reduce((sum, { strength }) => sum + strength, 0);
  return others.flatMap(({ lamp, way, strength }) => {
    const share = strength / all;
    if (!(share > FAINT)) return [];
    const [red, green, blue] = colourOfWarmth(lamp.kelvin);
    return [{ of: lamp.thing, way, radius: lamp.radius, gives: [share * red, share * green, share * blue] }];
  });
}

/** How much is seen as the mean of it, of what comes and goes so often a second: from 0 to 1. */
function meanOf(often: number): number {
  const share = Math.min(1, Math.max(0, (often - SEEN) / (BLURRED - SEEN)));
  return share * share * (3 - 2 * share);
}

/**
 * The lamps of a body whose years fly by. Over a year a lamp stands now north of its equator and now south of it. Two
 * lamps that stand at 0.7071 of the furthest that it goes, one on each side, give the ground the mean of all that.
 */
function overYears(lamps: readonly LampOn[], { rhythm, axes }: Ball): readonly LampOn[] {
  const mean = meanOf(rhythm?.years ?? 0);
  if (!rhythm || mean === 0) return lamps;
  const height = rhythm.lean * Math.SQRT1_2;
  const level = Math.sqrt(1 - height * height);
  const [, , up] = axes;
  return lamps.flatMap((lamp): LampOn[] => {
    const [x, y, z] = lamp.way;
    const far = Math.hypot(x, y, z);
    const along = x * up[0] + y * up[1] + z * up[2];
    const flat: Spot = [x - along * up[0], y - along * up[1], z - along * up[2]];
    const wide = Math.hypot(...flat) || 1;
    const standing = (side: 1 | -1): LampOn => {
      const over = (axis: 0 | 1 | 2) => far * ((level * flat[axis]) / wide + side * height * up[axis]);
      return { ...lamp, way: [over(0), over(1), over(2)], gives: dimmed(lamp.gives, mean / 2) };
    };
    const rest = mean < 1 ? [{ ...lamp, gives: dimmed(lamp.gives, 1 - mean) }] : [];
    return [...rest, standing(1), standing(-1)];
  });
}

function dimmed([red, green, blue]: Spot, share: number): Spot {
  return [red * share, green * share, blue * share];
}

export interface LightPass {
  readonly pass: DrawPass;
  take(plan: Plan): void;
  /** Reads this picture from now on, and that of the lamp as it is now. Fills the light of the picture. */
  over(picture: SharedPicture): void;
}

/** Builds the pass. It works light out for the pixels that are drawn. */
export async function buildLight(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: Pick<ShadePass, 'numbers' | 'picture'>,
  drawn: () => readonly [width: number, height: number],
): Promise<LightPass> {
  const { device } = chip;
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new LightNumbers();
  const bodies = makeBufferPool(chip, 'bodies in the light', { slots: 1, bytes: 4 * BODIES * BODY, usage });
  const lamps = makeBufferPool(chip, 'lamps on bodies', { slots: 1, bytes: 4 * LAMPS * LAMP, usage });
  const shadows = makeBufferPool(chip, 'shadows on bodies', { slots: 1, bytes: 4 * SHADOWS * SHADOW, usage });
  const withAir = makeBufferPool(chip, 'bodies with air', { slots: 1, bytes: 4 * (1 + WITH_AIR), usage });
  const module = await buildShader(chip, 'engine/shared/light.wgsl', lightCode, EYE, FILLED, DRAWN, SHADE, {
    file: 'engine/shared/air.wgsl',
    code: airCode,
  });
  const pipeline = await device.createRenderPipelineAsync({
    label: 'light',
    layout: 'auto',
    vertex: { module },
    fragment: { module, targets: [{ format: LIGHT_FORMAT }] },
  });
  const plain = device.createSampler();
  let onto: GPURenderPassDescriptor;
  let reads: GPUBindGroup;
  return {
    take(plan) {
      numbers.take(plan);
      bodies.write(0, numbers.bodies);
      lamps.write(0, numbers.lamps);
      shadows.write(0, numbers.shadows);
      withAir.write(0, numbers.withAir);
    },
    over({ things, rest, depths, light }) {
      const lists = [bodies, lamps, shadows, withAir].map((pool) => pool.at(0));
      const pictures = [things, rest, depths, shade.numbers, shade.picture, plain];
      const entries = [sight, ...lists, ...pictures].map((resource, binding) => ({ binding, resource }));
      onto = { colorAttachments: [{ view: light, loadOp: 'clear', storeOp: 'store' }] };
      reads = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
    },
    pass: {
      name: 'light',
      onto: () => onto,
      draw(pass) {
        pass.setViewport(0, 0, ...drawn(), 0, 1);
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, reads);
        pass.draw(3);
      },
    },
  };
}
