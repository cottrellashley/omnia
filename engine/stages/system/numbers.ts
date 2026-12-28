import { colourFromAfar } from '../../../kit/looks/afar.ts';
import { lineOf } from '../../../kit/looks/lines.ts';
import { colourOfWarmth } from '../../../kit/looks/warmth.ts';
import { boxRound, type Sight } from '../../plan/eye.ts';
import { type Lamp, type OrbitSeen, type Plan, SIGN, type ThingSeen } from '../../plan/plan.ts';

/* Turns the orbits, the marks and the lamps of a plan into the numbers that the shaders of this stage draw from. */

/** So many of each are drawn at most, and each takes so many words of 4 bytes, as the shaders lay them out. */
const [ORBITS, ORBIT] = [512, 20] as const;
const [MARKS, MARK] = [2048, 8] as const;
const [GLARES, GLARE] = [16, 12] as const;

/** The widths of lines count in a picture whose short side has so many pixels. */
const PIXELS = 720;
/** How wide the ring of a mark is, and how large its point, in widths of the picture. */
export const [RING, POINT] = [1.1 / PIXELS, 2.2 / PIXELS] as const;
/** A straight piece of a circle leaves it by so many pixels at most. */
const OFF = 0.1;
/** The glare far out has the colour of a body that is so much cooler. That is a convention, and warms the stars. */
const COOLER = 0.62;

/** One list of numbers for the chip. */
class List {
  count = 0;
  readonly #each: number;
  readonly #all: Float32Array<ArrayBuffer>;

  constructor(most: number, each: number) {
    this.#each = each;
    this.#all = new Float32Array(most * each);
  }

  get bytes(): number {
    return this.#all.byteLength;
  }

  get written(): Float32Array<ArrayBuffer> {
    return this.#all.subarray(0, this.count * this.#each);
  }

  /** Adds one more. When the list is full, it is left out. */
  add(...numbers: readonly number[]): void {
    if ((this.count + 1) * this.#each > this.#all.length) return;
    this.#all.set(numbers, this.count * this.#each);
    this.count += 1;
  }
}

export class SystemNumbers {
  readonly orbits = new List(ORBITS, ORBIT);
  readonly marks = new List(MARKS, MARK);
  readonly glares = new List(GLARES, GLARE);
  /** With how many straight pieces each of the orbits is drawn. */
  readonly pieces: number[] = [];

  /** Writes what is thin in a plan in the place of that of the last one. The sight is that of the screen. */
  take(plan: Plan, sight: Sight): void {
    for (const list of [this.orbits, this.marks, this.glares]) list.count = 0;
    this.pieces.length = 0;
    const rings = new Map(plan.things.map((thing) => [thing.thing, ringOf(thing)]));
    for (const orbit of plan.orbits.slice(0, ORBITS)) this.#orbit(orbit, rings.get(orbit.of) ?? 0, sight);
    for (const thing of plan.things) this.#mark(thing);
    for (const lamp of plan.lamps) this.#glare(lamp, sight);
  }

  #orbit({ at, out, along, look, afar, strength }: OrbitSeen, ring: number, sight: Sight): void {
    const { light, tinted, wide, faded, hides } = lineOf(look);
    const radius = Math.max(Math.hypot(...out), Math.hypot(...along));
    const pieces = piecesOf((radius * sight.pixels[1]) / (2 * sight.reach[1]));
    const bright = Math.max(...light);
    const colour = colourFromAfar(afar).map((part, at) => {
      return strength * ((1 - tinted) * (light[at] ?? 0) + tinted * bright * part);
    });
    this.pieces.push(pieces);
    const [place, way, back] = [
      [...at, ring],
      [...out, wide / PIXELS],
      [...along, faded],
    ];
    this.orbits.add(...place, ...way, ...back, ...colour, strength * hides, pieces, 0, 0, 0);
  }

  #mark(thing: ThingSeen): void {
    const { at, strength, sign, ball, afar, radius } = thing;
    if (strength * sign === 0) return;
    // A ball takes the place of its point while it grows out of it.
    const dot = strength * sign * (ball ? 1 - smooth(POINT, 3 * POINT, radius) : 1);
    this.marks.add(...at, ringOf(thing), ...colourFromAfar(ball ?? afar), dot);
  }

  #glare({ at, radius, kelvin, shows }: Lamp, sight: Sight): void {
    const reach = 5 * radius + 0.16;
    if (shows <= 0 || !boxRound(at, reach, sight)) return;
    const [light, tint] = [kelvin, COOLER * kelvin].map((warm) => {
      return colourOfWarmth(warm).map((part) => shows * part);
    }) as [number[], number[]];
    this.glares.add(...at, radius, ...light, reach, ...tint, 0);
  }
}

/** How strong the ring round a thing is drawn. A ball grows into its own ring, and that is gone before the two meet. */
function ringOf({ strength, sign, ball, radius }: ThingSeen): number {
  return strength * sign * (ball ? 1 - smooth(0.5 * SIGN, SIGN, radius) : 1);
}

/** With how many straight pieces a circle is drawn that is so many pixels in radius, so that nobody sees its corners. */
export function piecesOf(radius: number): number {
  return Math.min(2048, Math.max(64, Math.ceil(Math.PI * Math.sqrt(radius / (2 * OFF)))));
}

/** From 0 to 1 between two numbers, evenly and with soft ends. */
function smooth(from: number, to: number, at: number): number {
  const gone = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return gone * gone * (3 - 2 * gone);
}
