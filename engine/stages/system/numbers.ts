import { colourFromAfar } from '../../../kit/looks/afar.ts';
import { lineOf } from '../../../kit/looks/lines.ts';
import { colourOfWarmth, warmthOf } from '../../../kit/looks/warmth.ts';
import { boxRound, type Sight } from '../../plan/eye.ts';
import {
  type Ball,
  type Lamp,
  LINE_ENDS,
  type OrbitSeen,
  type Plan,
  SIGN,
  type Spot,
  type ThingSeen,
} from '../../plan/plan.ts';
import { pressedOf } from '../../plan/pressed.ts';

/* Turns the orbits, the marks and the lamps of a plan into the numbers that the shaders of this stage draw from. */

/** So many of each are drawn at most, and each takes so many words of 4 bytes, as the shaders lay them out. */
const [ORBITS, ORBIT] = [512, 20] as const;
const [MARKS, MARK] = [2048, 8] as const;
const [GLARES, GLARE] = [16, 16] as const;
const [KNOTS, KNOT] = [512, 16] as const;
export const TRACERS = 48;

/** The widths of lines count in a picture whose short side has so many pixels. */
const PIXELS = 720;
/** How wide the ring of a mark is, and how large its point, in widths of the picture. */
export const [RING, POINT] = [1.1 / PIXELS, 2.2 / PIXELS] as const;
/** A straight piece of a circle leaves it by so many pixels at most. */
const OFF = 0.1;
/** How much of a trail is left on the way round, on average, where it goes from 1 down to 0. `orbits.wgsl` has its rule. */
const MEAN = 1 / 2.5;
/**
 * The glare far out has the colour of a body that is so much cooler, and close to its face a lamp is seen through a golden
 * glass. Both are a convention, and warm the stars. A lamp much hotter than white light keeps its own colour.
 */
const COOLER = 0.62;
const HOT = [1.05, 1.7] as const;
/** What stands for the shape of a lamp that is round. */
const ROUND: Spot = [0, 0, 0];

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
  readonly ejecta = new List(KNOTS, KNOT);
  /** With how many straight pieces each of the orbits is drawn. */
  readonly pieces: number[] = [];

  /** Writes what is thin in a plan in the place of that of the last one. The sight is that of the screen. */
  take(plan: Plan, sight: Sight): void {
    for (const list of [this.orbits, this.marks, this.glares, this.ejecta]) list.count = 0;
    this.pieces.length = 0;
    for (const spray of plan.ejecta ?? []) {
      for (const { at, spread, heat, strength, seed, branch } of spray.knots) {
        this.ejecta.add(
          ...at,
          spread,
          heat,
          strength,
          seed,
          branch === 'contact' ? 1 : 0,
          ...spray.axes[0],
          0,
          ...spray.axes[1],
          0,
        );
      }
    }
    const rings = new Map(plan.things.map((thing) => [thing.thing, ringOf(thing, sight)]));
    for (const orbit of plan.orbits.slice(0, ORBITS)) this.#orbit(orbit, rings.get(orbit.of) ?? 0, sight);
    for (const thing of plan.things) this.#mark(thing, sight);
    const balls = new Map(plan.things.flatMap(({ thing, ball }) => (ball ? [[thing, ball] as const] : [])));
    for (const lamp of plan.lamps) this.#glare(lamp, balls.get(lamp.thing), sight);
  }

  #orbit(orbit: OrbitSeen, ring: number, sight: Sight): void {
    const { at, out, along, look, afar, strength, even = 0 } = orbit;
    const { light, tinted, wide, faded: atEnd, hides } = lineOf(look);
    // An even ring gives as much light in all as the trail that it was.
    const atHead = 1 - even + even * MEAN * (1 - atEnd) + even * atEnd;
    const faded = 1 - ((1 - even) * (1 - atEnd)) / atHead;
    const share = toTheEye(strength) * atHead;
    const radius = Math.max(Math.hypot(...out), Math.hypot(...along));
    // The side of a circle that comes nearest to the eye is drawn the largest.
    const nearest = at[2] - out[2] + Math.hypot(out[2], along[2]);
    const away = Math.max(LINE_ENDS, 1 - sight.perspective * nearest);
    const pieces = piecesOf((radius * sight.pixels[1]) / (2 * sight.reach[1] * away));
    const bright = Math.max(...light);
    const colour = colourFromAfar(afar).map((part, at) => {
      return share * ((1 - tinted) * (light[at] ?? 0) + tinted * bright * part);
    });
    this.pieces.push(pieces);
    const [place, way, back] = [
      [...at, ring],
      [...out, wide / PIXELS],
      [...along, faded],
    ];
    this.orbits.add(...place, ...way, ...back, ...colour, share * hides, pieces, 0, 0, 0);
  }

  #mark(thing: ThingSeen, sight: Sight): void {
    const { at, strength, sign, over = 0, ball, afar, radius } = thing;
    if (strength * sign === 0) return;
    // A ball takes the place of its point while it grows out of it.
    const dot = toTheEye(
      strength * sign * (ball ? 1 - smooth(POINT, 3 * POINT, asDrawn(radius, at, sight)) : 1),
    );
    const [right, up, toward] = at;
    this.marks.add(right, up, toward + over, ringOf(thing, sight), ...colourFromAfar(ball ?? afar), dot);
  }

  #glare({ at, radius, kelvin, shows, glares }: Lamp, ball: Ball | undefined, sight: Sight): void {
    const [away, much] = [awayAt(at, sight), shows * glares];
    if (much <= 0 || away <= 0) return;
    // How far it reaches is told as the picture draws it, however deep in it the lamp lies.
    const reach = (5 * radius) / away + 0.16;
    if (!boxRound(at, reach * away, sight)) return;
    const hot = smooth(...HOT, warmthOf(kelvin));
    const [light, tint] = [1, COOLER + (1 - COOLER) * hot].map((times) => {
      return colourOfWarmth(times * kelvin).map((part) => much * part);
    }) as [number[], number[]];
    const pressed = ball ? pressedOf(ball) : ROUND;
    this.glares.add(...at, radius, ...light, reach, ...tint, 1 - hot, ...pressed, 0);
  }
}

/** How strong the ring round a thing is drawn. A ball grows into its own ring, and that is gone before the two meet. */
function ringOf({ at, strength, sign, clear = 1, ball, radius }: ThingSeen, sight: Sight): number {
  const grown = ball ? smooth(0.5 * SIGN, SIGN, asDrawn(radius, at, sight)) : 0;
  return toTheEye(strength * sign * clear * (1 - grown));
}

/**
 * The light of something that is so strong. An eye takes each step of light as a share of what is there. So what comes
 * out evenly in light would leap out of the dark at first, and hardly change after that.
 */
function toTheEye(strength: number): number {
  return strength ** 2.2;
}

/** How many times as far from the eye a place lies as the middle of the picture. Behind the eye it is less than 0. */
function awayAt([, , toward]: Spot, { perspective }: Sight): number {
  return 1 - perspective * toward;
}

/** The radius of a ball as the picture draws it: the nearer, the larger. One that reaches the eye fills all of it. */
function asDrawn(radius: number, at: Spot, sight: Sight): number {
  const away = awayAt(at, sight);
  return away > 0 ? radius / away : Number.POSITIVE_INFINITY;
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
