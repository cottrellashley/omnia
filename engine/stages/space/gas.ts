import { shiftOf } from '../../../contract/webs.ts';
import type { Sight } from '../../plan/eye.ts';
import type { CloudSeen, Strewn } from '../../plan/plan.ts';
import { eyeFrom, ROOM } from '../../plan/space.ts';
import { colourOfHeat } from './colours.ts';
import { waysAlong } from './matters.ts';
import { roomFor } from './room.ts';

/** So many bytes each of them takes. `gas.wgsl` says what stands where. */
const BYTES = 112;

/** How far from the middle of a thread half of e has gone out of its light, in empty places. */
const THICK = 0.025;

/** While its gas still comes together, a thread is so many times thicker at first. */
const AT_FIRST = 4;

/** How bright the gas of a web is all over a picture that shows nothing else, once all of it is there. */
const BRIGHT = 0.026;

/** So bright is a web all over where the middle of each thread has a light of 1. That was found from pictures of it. */
const MEAN = 0.0223;

/** How many times more the thickest places of a thread hold than the thinnest, as a logarithm, where it is torn all through. */
const TORN = 6;

/** What the chip needs to draw the gas between the galaxies of a web. */
export class Gases {
  readonly #room = roomFor(ROOM.gases * BYTES);
  /** How many of them the picture shows. */
  count = 0;
  /** Whether the plan holds the gas of any web, though the picture may show none of it. */
  isNear = false;

  /** Writes the gas of all webs in the place of the last ones. */
  take(strewn: readonly Strewn[], sight: Sight): void {
    this.count = 0;
    this.isNear = false;
    for (const thing of strewn) {
      for (const cloud of thing.clouds) {
        this.isNear ||= cloud.web !== undefined;
        const bright = (cloud.web?.glows ?? 0) * cloud.there * thing.strength;
        if (bright === 0) continue;
        this.#write(this.count, thing, cloud, bright, sight);
        this.count += 1;
      }
    }
  }

  get bytes(): number {
    return this.#room.bytes.byteLength;
  }

  get written(): Uint8Array<ArrayBuffer> {
    return this.#room.bytes.subarray(0, this.count * BYTES);
  }

  #write(at: number, thing: Strewn, cloud: CloudSeen, bright: number, { perspective }: Sight): void {
    const { rule, radius, there, web } = cloud;
    if (!web || !('web' in rule.spread) || !rule.light || !('kelvin' in rule.light)) return;
    const { kelvin, knots = kelvin } = rule.light;
    const { radius: whole, voids } = rule.spread.web;
    /** One empty place, in widths. */
    const one = (radius * voids) / whole;
    const [right, up, toward] = waysAlong(thing.axes);
    const depth = Math.sqrt(Math.PI) * (web.focus.deep / one);
    const light = (BRIGHT * bright) / (MEAN * depth);
    const start = (at * BYTES) / 4;
    const { real } = this.#room;
    real.set([...right, radius / one], start);
    const gathered = cloud.gathering ?? there;
    const loose = 1 - gathered;
    const stretch = cloud.gathering === undefined ? loose : loose * loose * loose;
    real.set([...up, THICK * (1 + (AT_FIRST - 1) * stretch)], start + 4);
    real.set([...toward, web.focus.away / one], start + 8);
    real.set([...eyeFrom(thing.axes, thing.at, one, perspective), one / web.focus.deep], start + 12);
    real.set([...shiftOf(rule.seed), TORN * rule.rags], start + 16);
    real.set([...colourOfHeat(kelvin).map((part) => part * light), one], start + 20);
    real.set(
      colourOfHeat(knots).map((part) => part * light),
      start + 24,
    );
    real[start + 27] = cloud.gathering ?? 1;
  }
}
