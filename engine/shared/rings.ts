import { ringLookOf } from '../../kit/looks/rings.ts';
import { EYE, FILLED, PRESSED } from '../../kit/shaders/pieces.ts';
import type { Chip } from '../gpu/chip.ts';
import { makeBufferPool } from '../gpu/pools.ts';
import { buildShader } from '../gpu/shaders.ts';
import { boxRound, type Sight } from '../plan/eye.ts';
import type { Ball, Plan, Spot } from '../plan/plan.ts';
import { pressedOf } from '../plan/pressed.ts';
import type { RingSeen, RingsSeen } from '../plan/rings.ts';
import { lampsOn } from './light.ts';
import { LIGHT_FORMAT, type SharedPicture } from './picture.ts';
import ringedCode from './ringed.wgsl?raw';
import ringsCode from './rings.wgsl?raw';
import sheetsCode from './sheets.wgsl?raw';

/*
 * The rings round a ball. A ring lets light through, so it is laid over the light of whatever lies behind it, once that is
 * worked out: first its shadow on the ball, and then the ring itself.
 */

/** For how many there is room in one picture, and the words of 4 bytes in each, as `sheets.wgsl` lays them out. */
const [SHEETS, SHEET] = [8, 28] as const;
const [RINGS, RING] = [24 * SHEETS, 16] as const;
const [LAMPS, LAMP] = [4 * SHEETS, 8] as const;

/** The numbers of the rings in one picture. */
export class RingNumbers {
  /** Of how many balls there are rings in it. */
  count = 0;
  readonly #sheets = new Float32Array(SHEETS * SHEET);
  readonly #counts = new Uint32Array(this.#sheets.buffer);
  readonly #rings = new Float32Array(RINGS * RING);
  readonly #lamps = new Float32Array(LAMPS * LAMP);
  #used = { rings: 0, lamps: 0 };

  static readonly bytes = { sheets: 4 * SHEETS * SHEET, rings: 4 * RINGS * RING, lamps: 4 * LAMPS * LAMP };

  /** Writes the rings of a plan, in the place of those of the last one. The farthest come first, so the nearest lie on top. */
  take({ rings = [], things, lamps }: Plan, sight: Sight): void {
    this.count = 0;
    this.#used = { rings: 0, lamps: 0 };
    const byDepth = rings.toSorted((a, b) => a.at[2] - b.at[2]);
    for (const seen of byDepth.slice(-SHEETS)) {
      const on = lampsOn(seen.of, seen.at, lamps).slice(0, LAMPS / SHEETS);
      const its = seen.rings.slice(0, RINGS / SHEETS);
      const { rings, lamps: before } = this.#used;
      const thing = things.findIndex(({ thing, ball }) => thing === seen.of && ball) + 1;
      this.#sheet(seen, thing, things[thing - 1]?.ball, sight);
      this.#counts.set([rings, its.length, before, on.length], this.count * SHEET + 20);
      for (const ring of its) this.#ring(ring);
      for (const { way, radius, gives } of on) {
        this.#lamps.set([...way, radius, ...gives, 0], this.#used.lamps * LAMP);
        this.#used.lamps += 1;
      }
      this.count += 1;
    }
  }

  #sheet(
    { at, radius, up, strength, shade, rings }: RingsSeen,
    thing: number,
    ball: Ball | undefined,
    sight: Sight,
  ): void {
    const row = this.count * SHEET;
    const [right, ahead] = inPlaneOf(up);
    const reach = Math.max(...rings.map(({ to }) => to));
    const box = (thing > 0 && boxRound(at, radius, sight)) || [0, 0, 0, 0];
    const pressed = ball ? pressedOf(ball) : [0, 0, 0];
    this.#sheets.set([...at, radius, ...right, reach, ...ahead, strength, ...up, 0, ...box], row);
    this.#counts[row + 15] = thing;
    this.#sheets.set([...pressed, shade], row + 24);
  }

  #ring({ look, seed, from, to, thick, core = 0 }: RingSeen): void {
    const { thin, close, rough, dust } = ringLookOf(look);
    // Far enough from the start of the row for each seed, and near enough that no digit of a ringlet is lost.
    const start = (seed % 977) / 7;
    const numbers = [from, to, thick, core, ...thin, rough, ...close, dust, start, 0, 0, 0];
    this.#rings.set(numbers, this.#used.rings * RING);
    this.#used.rings += 1;
  }

  get sheets(): Float32Array<ArrayBuffer> {
    return this.#sheets.subarray(0, this.count * SHEET);
  }
  get rings(): Float32Array<ArrayBuffer> {
    return this.#rings.subarray(0, this.#used.rings * RING);
  }
  get lamps(): Float32Array<ArrayBuffer> {
    return this.#lamps.subarray(0, this.#used.lamps * LAMP);
  }
}

/** Two ways in a plane, straight across each other, by the way up from it. Each is 1 long. */
export function inPlaneOf([x, y, z]: Spot): readonly [Spot, Spot] {
  // Whichever axis lies furthest from the way up leads to the first of them without losing a digit.
  const flat = Math.abs(z) < 0.7 ? Math.hypot(x, y) : Math.hypot(y, z);
  const right: Spot = Math.abs(z) < 0.7 ? [-y / flat, x / flat, 0] : [0, z / flat, -y / flat];
  const ahead: Spot = [y * right[2] - z * right[1], z * right[0] - x * right[2], x * right[1] - y * right[0]];
  return [right, ahead];
}

export interface RingsDrawn {
  take(plan: Plan, sight: Sight): void;
  /** Reads what lies before and behind them in this picture from now on. */
  over(picture: SharedPicture): void;
  /** Draws them on the light of the picture, in a pass that holds nothing else. */
  draw(pass: GPURenderPassEncoder): void;
}

/** What is laid over the light covers a share of it, and a shadow leaves a share of it. */
const LAID_OVER: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
const LEAVES: GPUBlendComponent = { srcFactor: 'zero', dstFactor: 'src', operation: 'add' };

export async function buildRings(chip: Chip, sight: GPUBufferBinding): Promise<RingsDrawn> {
  const { device } = chip;
  const numbers = new RingNumbers();
  const pool = (name: string, bytes: number) => {
    return makeBufferPool(chip, name, { slots: 1, bytes, usage: GPUBufferUsage.STORAGE });
  };
  const sheets = pool('balls with rings', RingNumbers.bytes.sheets);
  const rings = pool('rings', RingNumbers.bytes.rings);
  const lamps = pool('lamps on rings', RingNumbers.bytes.lamps);
  const shared = { file: 'engine/shared/sheets.wgsl', code: sheetsCode };
  const build = async (label: string, code: string, blend: GPUBlendComponent) => {
    const module = await buildShader(chip, `engine/shared/${label}.wgsl`, code, shared, EYE, FILLED, PRESSED);
    // The fourth number of a pixel of light belongs to the ink, and is left as it is.
    const writeMask = GPUColorWrite.RED | GPUColorWrite.GREEN | GPUColorWrite.BLUE;
    const target = { format: LIGHT_FORMAT, blend: { color: blend, alpha: blend }, writeMask } as const;
    return device.createRenderPipelineAsync({
      label,
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [target] },
      primitive: { topology: 'triangle-strip' },
    });
  };
  const [drawsShadows, drawsRings] = await Promise.all([
    build('ringed', ringedCode, LEAVES),
    build('rings', ringsCode, LAID_OVER),
  ]);
  let read: Record<'shadows' | 'rings', GPUBindGroup>;
  return {
    take(plan, sight) {
      numbers.take(plan, sight);
      sheets.write(0, numbers.sheets);
      rings.write(0, numbers.rings);
      lamps.write(0, numbers.lamps);
    },
    over({ things, rest, depths }) {
      const lists = [sight, sheets.at(0), rings.at(0), lamps.at(0)];
      const reads = (pipeline: GPURenderPipeline, ...pictures: readonly GPUTextureView[]) => {
        const entries = [...lists, ...pictures].map((resource, binding) => ({ binding, resource }));
        return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
      };
      read = {
        shadows: reads(drawsShadows, things, depths),
        rings: reads(drawsRings, things, rest, depths),
      };
    },
    draw(pass) {
      if (numbers.count === 0) return;
      pass.setPipeline(drawsShadows);
      pass.setBindGroup(0, read.shadows);
      pass.draw(4, numbers.count);
      pass.setPipeline(drawsRings);
      pass.setBindGroup(0, read.rings);
      pass.draw(4, numbers.count);
    },
  };
}
