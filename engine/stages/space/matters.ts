import { coverAt, type Law, lawOf } from '../../../contract/laws.ts';
import { amountOfAll, cutOf } from '../../../contract/members.ts';
import { type Box, boxRound, type Sight } from '../../plan/eye.ts';
import type { CloudSeen, Strewn, SwarmSeen } from '../../plan/plan.ts';
import { eyeFrom, ROOM } from '../../plan/space.ts';
import { type Colour, colourOfHeat, colourOfLines } from './colours.ts';
import { coloursOf, fall } from './laying.ts';
import type { Lens } from './lens.ts';
import { type Room, roomFor } from './room.ts';
import { armsOf, crossingOf, SORTS, windingOf } from './spreads.ts';

/** So many bytes each of them takes. `glow.wgsl` says what stands where. */
const BYTES = { thing: 112, matter: 96 } as const;

/** How many times more the thickest places hold than the thinnest, as a logarithm, where a matter is torn all through. */
const TORN = 20;

/** What the chip needs to follow the lines of sight through the glow and the dust. */
export class Matters {
  readonly things = roomFor(ROOM.things * BYTES.thing);
  readonly matters = roomFor(ROOM.matters * BYTES.matter);
  /** How many of each are written. */
  count = { things: 0, matters: 0 };

  /** Writes the things with all that is strewn round them in the place of the last ones. `width` is in metres. */
  take(strewn: readonly Strewn[], width: number, sight: Sight, lens: Lens): void {
    let [things, matters] = [0, 0];
    for (const thing of strewn) {
      // What lies in a web is seen member by member, down to the faintest, and leaves no glow of its own.
      const swarms = thing.swarms.filter(({ rule }) => rule.each.light && !('web' in rule.spread));
      const all = [...swarms.map((swarm) => ofSwarm(swarm, width, lens)), ...thing.clouds.map(ofCloud)];
      const radius = Math.max(0, ...all.map((one) => one.radius));
      const box = boxRound(thing.at, radius, sight);
      if (!box || all.length === 0) continue;
      writeThing(this.things, things, thing, all, radius, box, matters, sight);
      for (const [one, matter] of all.entries()) {
        writeMatter(this.matters, matters + one, matter, one, radius, thing.strength, width, lens);
      }
      things += 1;
      matters += all.length;
    }
    this.count = { things, matters };
  }

  /** What is written, for each of the buffers. */
  get written(): Readonly<Record<keyof Matters['count'], Uint8Array<ArrayBuffer>>> {
    const { things, matters } = this.count;
    return {
      things: this.things.bytes.subarray(0, things * BYTES.thing),
      matters: this.matters.bytes.subarray(0, matters * BYTES.matter),
    };
  }
}

/** What glows or dims, and is no longer seen member by member. */
interface Matter {
  readonly radius: number;
  readonly arms: number;
  readonly there: number;
  readonly spread: SwarmSeen['rule']['spread'];
  readonly law: Law;
  readonly watts: number;
  readonly colour: Colour;
  readonly dims: number;
  readonly rags: number;
  /** Of a swarm: the light of its brightest member at the distance of its radius, and which share of its light is faint. */
  readonly brightest: number;
  readonly fades: number;
  readonly whole: number;
}

function ofCloud({ radius, arms, there, rule: { spread, light, dims = 0, rags } }: CloudSeen): Matter {
  const colour = colourOf(light);
  const law = lawOf(spread);
  return { radius, arms, there, spread, law, watts: light?.watts ?? 0, colour, dims, rags, ...NO_MEMBERS };
}

function colourOf(light: CloudSeen['rule']['light']): Colour {
  if (!light) return [0, 0, 0];
  return 'lines' in light ? colourOfLines(light.lines) : colourOfHeat(light.kelvin);
}

const NO_MEMBERS = { brightest: 0, fades: 0, whole: 2 } as const;

function ofSwarm({ radius, arms, there, rule }: SwarmSeen, width: number, { exposure }: Lens): Matter {
  const { count, law } = cutOf(rule);
  const { least, most } = rule.each.light?.watts ?? { least: 0, most: 0 };
  // The light of all members together has no end where it falls exactly as the rank grows, so it is kept a little off.
  let falls = fall({ least, most }, count);
  if (Math.abs(1 + falls) < 0.01) falls = -1.01;
  const whole = count ** (1 + falls);
  const [cool, tepid, warm, hot] = coloursOf(rule) as [Colour, Colour, Colour, Colour];
  const mean = (part: 0 | 1 | 2) => (cool[part] + 2 * tepid[part] + 2 * warm[part] + hot[part]) / 6;
  return {
    radius,
    arms,
    there,
    spread: rule.spread,
    law,
    watts: amountOfAll({ least, most }, count),
    colour: [mean(0), mean(1), mean(2)],
    dims: 0,
    rags: 0,
    brightest: (exposure * most) / (4 * Math.PI * (radius * width) ** 2),
    fades: (1 + falls) / falls,
    whole,
  };
}

function writeThing(
  into: Room,
  at: number,
  thing: Strewn,
  all: readonly Matter[],
  radius: number,
  [left, bottom, right, top]: Box,
  first: number,
  { reach: [aside, up], perspective }: Sight,
): void {
  const start = (at * BYTES.thing) / 4;
  const sides = [0, 1, 2].map((side) => thing.axes.map((axis) => axis[side] as number));
  const heights = all.flatMap((one) =>
    one.law.sort === 'disc' ? [(one.law.high * one.radius) / radius] : [],
  );
  const cores = all.flatMap((one) =>
    one.law.sort === 'ball' ? [(Math.max(0.02, one.law.core) * one.radius) / radius] : [],
  );
  const wound = all.find(({ spread }) => armsOf(spread));
  const arms = wound && armsOf(wound.spread);
  into.real.set([left / aside, bottom / up, right / aside, top / up], start);
  into.real.set(eyeFrom(thing.axes, thing.at, radius, perspective), start + 4);
  into.whole[start + 7] = first;
  into.real.set(sides[0] as number[], start + 8);
  into.whole[start + 11] = first + all.length;
  into.real.set([...(sides[1] as number[]), heights.length > 0 ? Math.min(...heights) : 0], start + 12);
  into.real.set([...(sides[2] as number[]), heights.length > 0 ? Math.max(...heights) : 0], start + 16);
  const seed = thing.clouds[0]?.rule.seed ?? 0;
  into.real.set(
    [
      cores.length > 0 ? 0.05 * Math.min(...cores) : 0,
      arms ? windingOf(arms) : 0,
      (wound?.arms ?? 0) / 360,
      (seed % 977) / 977,
      radius,
    ],
    start + 20,
  );
}

function writeMatter(
  into: Room,
  at: number,
  matter: Matter,
  one: number,
  greatest: number,
  strength: number,
  width: number,
  { sky }: Lens,
): void {
  const start = (at * BYTES.matter) / 4;
  const { law, spread } = matter;
  const metres = matter.radius * width;
  const much = matter.there * strength;
  const light = (matter.watts * sky * much) / (4 * Math.PI * metres * metres);
  const arms = armsOf(spread);
  into.real.set(
    matter.colour.map((part) => part * light),
    start,
  );
  into.real[start + 3] = (-Math.log(1 - matter.dims) / throughMiddle(law)) * much;
  // The first two patterns of the billows are threads, for what dims. The other two are clouds, for what shines.
  into.real[start + 4 + (matter.dims > 0 ? 0 : 2) + (one % 2)] = 1;
  into.whole[start + 8] = SORTS[law.sort];
  into.real.set(
    [
      matter.radius / greatest,
      law.sort === 'web' ? 0 : law.core,
      law.sort === 'disc' ? law.hole : 0,
      law.sort === 'disc' ? law.high : 0,
      allOf(law),
      TORN * matter.rags,
      arms?.number ?? 0,
      arms ? windingOf(arms) : 0,
      arms?.strength ?? 0,
      Math.log((crossingOf(spread) * matter.radius) / greatest),
      matter.arms / 360,
      matter.brightest,
      matter.fades,
      matter.whole,
    ],
    start + 9,
  );
}

/** What the shader multiplies its law with, so that all of the matter together comes to one. */
function allOf(law: Law): number {
  if (law.sort === 'web' || (law.sort === 'ball' && law.core === 0)) return 3 / (4 * Math.PI);
  if (law.sort === 'ball') return (law.core * (1 + law.core) ** 2) / Math.PI;
  const inner = law.hole * law.hole;
  if (law.core === 0) return 1 / (Math.PI * (1 - inner));
  const fall = law.core * law.core;
  return coverAt(law, inner) / (((1 + fall) / (inner + fall)) ** 2 - 1);
}

/** How much of it lies along the straight way through its middle, from above to below. */
function throughMiddle(law: Law): number {
  if (law.sort === 'disc') return coverAt(law, law.hole * law.hole);
  if (law.sort === 'web' || law.core === 0) return 3 / (2 * Math.PI);
  return (4.4 * (1 + law.core) ** 2) / (Math.PI * law.core ** 2);
}
