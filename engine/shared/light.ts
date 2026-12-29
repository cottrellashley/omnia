import type { Id } from '../../contract/names.ts';
import { airRound } from '../../kit/looks/looks.ts';
import { colourOfWarmth } from '../../kit/looks/warmth.ts';
import { DRAWN, EYE, FILLED, NOISE, PAINT, PRESSED, SHADE } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { Forms } from '../gpu/forms.ts';
import type { DrawPass } from '../gpu/passes.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import { comeOutIn } from '../plan/land.ts';
import type { Lamp, Plan, Spot } from '../plan/plan.ts';
import { pressedOf } from '../plan/pressed.ts';
import { toldOf } from '../plan/waiting.ts';
import airCode from './air.wgsl?raw';
import lightCode from './light.wgsl?raw';
import type { PaintOnChip } from './paint.ts';
import { LIGHT_FORMAT, type SharedPicture } from './picture.ts';
import type { ShadePass } from './shade.ts';
import type { ThemeOnChip } from './theme.ts';

/* The pass that works out light from the picture that the stages have filled. */

/** The words of 4 bytes in each number of `light.wgsl`, and for how many of each there is room. */
const [BODY, LAMP, SHADOW] = [24, 8, 8] as const;
const [BODIES, LAMPS, SHADOWS] = [4096, 1024, 1024] as const;
/** So many bodies are drawn with their air at once: those that fill the most of the picture. */
const WITH_AIR = 8;
const ROUND_AGAIN = { addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' } as const;
const SMOOTH = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
/** A lamp that gives less than this share of the light on a body is left out. */
const FAINT = 1 / 512;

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
      const lamps = lampsOn(thing, middle, plan.lamps);
      this.#counts.set([this.#used.lamps, 0, this.#used.shadows, 0], row + 12);
      const under = plan.lands.filter(({ on }) => on === thing).map((land) => land.under);
      const { risen, covered } = comeOutIn(plan, thing);
      // The look of the ball that lies under the ground until then has the snow of its date by itself.
      const { snow = 0, frozen = 0 } = plan.lands.find(({ on }) => on === thing)?.winter ?? {};
      const white = [covered * snow, covered * frozen] as const;
      this.#bodies.set(
        [Math.max(0, ...under), risen, covered, white[0], ...pressedOf(ball), white[1]],
        row + 16,
      );
      for (const lamp of lamps) this.#lamp(lamp, row);
      this.#shadowsOn(thing, lamps, plan, row);
      const air = airRound(ball.look, ball.from);
      // Air has a day side and a night side as well, so it shows only round ground that shows.
      if (!air || toldOf(plan, seen) === 'nothing') continue;
      const { scatters, high, haze, hazeHigh, soot = 0 } = air;
      this.#bodies.set([...scatters, high, haze, hazeHigh, soot], row + 4);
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
export interface LampOn {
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

/** How high that lamp stands over the ground in the middle of a picture, as the sine of its height. Without one it is night. */
export function riseInTheMiddle({
  centre,
  things,
  lamps,
}: Pick<Plan, 'centre' | 'things' | 'lamps'>): number {
  const body = things.find(({ thing }) => thing === centre?.thing);
  const lamp = body && brightestOn(body.thing, body.at, lamps);
  const [x, y, z] = body?.at ?? [0, 0, 0];
  const far = Math.hypot(x, y, z);
  if (!lamp || far === 0) return -1;
  const way = [lamp.at[0] - x, lamp.at[1] - y, lamp.at[2] - z] as const;
  return -(way[0] * x + way[1] * y + way[2] * z) / (Math.hypot(...way) * far);
}

/**
 * The lamps that shine on a body. Together they give it a light of 1, however far they are. So a picture shows a body far
 * out as well as one close to its star, as a camera does that is set anew for each.
 */
export function lampsOn(thing: Id, middle: Spot, lamps: readonly Lamp[]): readonly LampOn[] {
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

export interface LightPass {
  readonly pass: DrawPass;
  /** `isDrawn`: whether anything in the picture is in ink and colour. What a camera sees is the same in every theme. */
  take(plan: Plan, isDrawn: boolean): void;
  /** Reads this picture from now on, and that of the lamp as it is now. Fills the light of the picture. */
  over(picture: SharedPicture): void;
  /**
   * More shaders, which are built behind the pictures. The first one lights every globe. `built` knows of what stands on a
   * ground, and `themed` of themes with colours of their own. `quicker` is for a globe as a camera sees it from space, and
   * knows nothing of ink.
   */
  readonly more: Readonly<Record<'built' | 'themed' | 'quicker', () => Promise<void>>>;
}

/** The label of the shader that knows of what stands on a ground or not, and of a theme with colours of its own or not. */
function labelOf(isBuilt: boolean, isPainted: boolean): string {
  return `light${isBuilt ? ' on what stands' : ''}${isPainted ? ' in a theme' : ''}`;
}
const AS_A_CAMERA_SEES = 'light as a camera sees it';

/** Builds the pass. It works light out for the pixels that are drawn. */
export async function buildLight(
  chip: Chip,
  sight: GPUBufferBinding,
  shade: Pick<ShadePass, 'numbers' | 'picture'>,
  {
    theme,
    paint,
    brick,
  }: { readonly theme: ThemeOnChip; readonly paint: PaintOnChip; readonly brick: GPUTexture },
  drawn: () => readonly [width: number, height: number],
): Promise<LightPass> {
  const { device } = chip;
  const usage = GPUBufferUsage.STORAGE;
  const numbers = new LightNumbers();
  const bodies = makeBufferPool(chip, 'bodies in the light', { slots: 1, bytes: 4 * BODIES * BODY, usage });
  const lamps = makeBufferPool(chip, 'lamps on bodies', { slots: 1, bytes: 4 * LAMPS * LAMP, usage });
  const shadows = makeBufferPool(chip, 'shadows on bodies', { slots: 1, bytes: 4 * SHADOWS * SHADOW, usage });
  const withAir = makeBufferPool(chip, 'bodies with air', { slots: 1, bytes: 4 * (1 + WITH_AIR), usage });
  const air = { file: 'engine/shared/air.wgsl', code: airCode };
  const pieces = [EYE, FILLED, PRESSED, DRAWN, SHADE, NOISE, PAINT, air];
  const module = await buildShader(chip, 'engine/shared/light.wgsl', lightCode, ...pieces);
  // A globe alone is spared the work for what stands on a ground, and whatever has no palette the work for that.
  const forms = new Forms(device);
  const buildAs = (label: string, constants: Readonly<Record<string, number>>) => {
    return forms.build({
      label,
      layout: 'auto',
      vertex: { module },
      fragment: { module, constants, targets: [{ format: LIGHT_FORMAT }] },
    });
  };
  const build = (isBuilt: boolean, isPainted: boolean) => {
    const constants = { IS_BUILT: Number(isBuilt), IS_DRAWN: 1, HAS_PALETTE: Number(isPainted) };
    return buildAs(labelOf(isBuilt, isPainted), constants);
  };
  await build(false, false);
  const plain = device.createSampler();
  const roundAgain = device.createSampler({ ...ROUND_AGAIN, ...SMOOTH });
  let onto: GPURenderPassDescriptor;
  let isBuilt = false;
  let isPainted = false;
  let isSeen = false;
  return {
    more: {
      built: () => build(true, false),
      async themed() {
        await Promise.all([build(false, true), build(true, true)]);
      },
      quicker: () => buildAs(AS_A_CAMERA_SEES, { IS_BUILT: 0, IS_DRAWN: 0, HAS_PALETTE: 0 }),
    },
    take(plan, isDrawn) {
      isBuilt = plan.stays.length > 0 || plan.lands.length > 0;
      isPainted = isDrawn && theme.hasPalette;
      isSeen = !isDrawn && !isBuilt;
      numbers.take(plan);
      bodies.write(0, numbers.bodies);
      lamps.write(0, numbers.lamps);
      shadows.write(0, numbers.shadows);
      withAir.write(0, numbers.withAir);
    },
    over({ things, rest, depths, light }) {
      const lists = [bodies, lamps, shadows, withAir].map((pool) => pool.at(0));
      const pictures = [things, rest, depths, shade.numbers, shade.picture, plain];
      const paints = [theme.numbers, paint.numbers, roundAgain, brick.createView()];
      onto = { colorAttachments: [{ view: light, loadOp: 'clear', storeOp: 'store' }] };
      forms.over(sight, ...lists, ...pictures, ...paints);
    },
    pass: {
      name: 'light',
      onto: () => onto,
      draw(pass) {
        pass.setViewport(0, 0, ...drawn(), 0, 1);
        const right = isSeen ? AS_A_CAMERA_SEES : labelOf(isBuilt, isPainted);
        if (forms.setOn(pass, right, labelOf(isBuilt, false), labelOf(false, false))) pass.draw(3);
      },
    },
  };
}
