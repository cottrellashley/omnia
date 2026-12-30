import { amountOfAll, crowdOf, fallOf } from '../../../contract/crowds.ts';
import { type BallLaw, coverAt, coverAtHalf, type DiscLaw, lawOf } from '../../../contract/laws.ts';
import type { SpreadRound } from '../../../contract/spreads.ts';
import { areCrowdsRound } from '../../plan/crowds.ts';
import { type Box, boxRound, type Sight } from '../../plan/eye.ts';
import type { AxesSeen, CloudSeen, Spot, Strewn, SwarmSeen } from '../../plan/plan.ts';
import { eyeFrom, ROOM } from '../../plan/space.ts';
import { type Colour, colourOfHeat, colourOfLines } from './colours.ts';
import { GROUPS, type Infall, infallAt } from './infall.ts';
import { coloursOf } from './laying.ts';
import type { Lens } from './lens.ts';
import type { Stand } from './past.ts';
import { type Room, roomFor } from './room.ts';
import { armsOf, crossingOf, SORTS, windingOf } from './spreads.ts';

/** So many bytes each of them takes. `glow.wgsl` says what stands where. */
const BYTES = { thing: 112, matter: 96, group: 48 } as const;
const GROUPS_BEGIN = ROOM.matters * BYTES.matter;

/** How many times more the thickest places hold than the thinnest, as a logarithm, where a matter is torn all through. */
const TORN = 20;

/** What the chip needs to follow the lines of sight through the glow and the dust. */
export class Matters {
  readonly things = roomFor(ROOM.things * BYTES.thing);
  readonly matters = roomFor(GROUPS_BEGIN + ROOM.matters * GROUPS * BYTES.group);
  private groups = 0;
  readonly fields = new Map<number, NonNullable<CloudSeen['field']>>();
  /** How many of each are written. */
  count = { things: 0, matters: 0 };
  /** From where the picture sees the thing that fills most of it. There is none where nothing glows. */
  stand: Stand | undefined;

  /** Writes the things with all that is strewn round them in the place of the last ones. `width` is in metres. */
  take(strewn: readonly Strewn[], width: number, sight: Sight, lens: Lens): void {
    let [things, matters, most] = [0, 0, 0];
    this.groups = 0;
    this.fields.clear();
    this.stand = undefined;
    for (const thing of strewn) {
      // What lies in a web is seen member by member, down to the faintest, and leaves no glow of its own. Nor does a crowd:
      // the space between the many small things that it stands for is dark.
      const swarms = thing.swarms.flatMap((swarm) => {
        const { each, spread } = swarm.rule;
        if (!each.light || 'web' in spread || areCrowdsRound(swarm.rule)) return [];
        return [ofSwarm(swarm, spread, each.light, width, lens)];
      });
      const all = [...swarms, ...thing.clouds.flatMap(ofCloud)];
      const radius = Math.max(0, ...all.map((one) => one.radius));
      const box = boxRound(thing.at, radius, sight);
      if (!box || all.length === 0) continue;
      writeThing(this.things, things, thing, all, radius, box, matters, sight);
      for (const [one, matter] of all.entries()) {
        writeMatter(this.matters, matters + one, matter, radius, thing.strength, width, lens, this.groups);
        this.groups += matter.infall?.length ?? 0;
        if (matter.field) this.fields.set(matters + one, matter.field);
      }
      const [left, bottom, right, top] = box;
      const fills = (right - left) * (top - bottom);
      if (fills > most) {
        most = fills;
        this.stand = standBefore(thing, all, radius, width, sight, lens);
      }
      things += 1;
      matters += all.length;
    }
    if (this.groups) this.matters.bytes.fill(0, matters * BYTES.matter, GROUPS_BEGIN);
    this.count = { things, matters };
  }

  /** Whether the early light or the groups falling into a disc need their own integration. */
  get forming(): boolean {
    return this.groups > 0 || this.fields.size > 0;
  }

  /** What is written, for each of the buffers. */
  get written(): Readonly<Record<keyof Matters['count'], Uint8Array<ArrayBuffer>>> {
    const { things, matters } = this.count;
    return {
      things: this.things.bytes.subarray(0, things * BYTES.thing),
      matters: this.matters.bytes.subarray(
        0,
        this.groups ? GROUPS_BEGIN + this.groups * BYTES.group : matters * BYTES.matter,
      ),
    };
  }
}

/** What glows or dims, and is no longer seen member by member. */
interface Matter {
  readonly radius: number;
  readonly arms: number;
  readonly there: number;
  readonly spread: SpreadRound;
  readonly law: BallLaw | DiscLaw;
  /** The light that it is drawn with. */
  readonly watts: number;
  /** All the light that it gives. */
  readonly own: number;
  readonly colour: Colour;
  readonly dims: number;
  readonly rags: number;
  readonly infall?: readonly Infall[];
  readonly field?: CloudSeen['field'];
  /** Which of the two patterns of its kind it is torn by. It goes by its own seed, so nothing that comes or goes alters it. */
  readonly pattern: 0 | 1;
  /**
   * Of a swarm: how many times brighter its brightest member is, at the distance of its radius, than the faintest that is
   * seen by itself. Then which share of its light is too faint for that: a power, and the logarithm of where it ends.
   */
  readonly brightest: number;
  readonly fades: number;
  readonly ends: number;
}

/** The gas of a web is no such matter. `gas.ts` draws it. */
function ofCloud({ radius, arms, there, lit, rule, assembly, field }: CloudSeen): Matter[] {
  const { spread, light, dims = 0, rags, seed } = rule;
  if ('web' in spread) return [];
  const [colour, law, own] = [
    field ? colourOfHeat(field.kelvin) : colourOf(light),
    lawOf(spread),
    light?.watts ?? 0,
  ];
  const pattern = seed % 2 === 0 ? 0 : 1;
  const watts = lit * own;
  const infall = assembly !== undefined && assembly < 1 ? infallAt(seed, assembly) : undefined;
  return [
    {
      radius,
      arms,
      there,
      spread,
      law,
      watts,
      own,
      colour,
      dims,
      rags,
      pattern,
      field,
      ...NO_MEMBERS,
      ...(infall && { infall }),
    },
  ];
}

function colourOf(light: CloudSeen['rule']['light']): Colour {
  if (!light) return [0, 0, 0];
  return 'lines' in light ? colourOfLines(light.lines) : colourOfHeat(light.kelvin);
}

const NO_MEMBERS = { brightest: 0, fades: 0, ends: 0 } as const;

function ofSwarm(
  { radius, arms, there, rule, faintest, left }: SwarmSeen,
  spread: SpreadRound,
  { watts }: NonNullable<SwarmSeen['rule']['each']['light']>,
  width: number,
  { exposure }: Lens,
): Matter {
  const fall = fallOf(watts, crowdOf(rule));
  // Where it falls just as fast as their number grows, the share that is too faint would need a logarithm, and where all
  // give the same it would jump. So it is kept a little off both.
  const power = Math.abs(1 + fall.power) < 0.01 ? -1.01 : Math.min(fall.power, -0.01);
  const [cool, tepid, warm, hot] = coloursOf(rule) as [Colour, Colour, Colour, Colour];
  const mean = (part: 0 | 1 | 2) => (cool[part] + 2 * tepid[part] + 2 * warm[part] + hot[part]) / 6;
  return {
    radius,
    arms,
    there,
    spread,
    law: lawOf(spread),
    watts: left * amountOfAll(fall),
    own: amountOfAll(fall),
    colour: [mean(0), mean(1), mean(2)],
    dims: 0,
    rags: 0,
    pattern: 0,
    brightest: (exposure * left * watts.most) / (4 * Math.PI * (radius * width) ** 2) / faintest,
    fades: (1 + power) / power,
    ends: (1 + power) * Math.log2(1 + (fall.count - 1) / fall.greatest),
  };
}

/** From where a picture sees a thing. */
function standBefore(
  { of, at, axes, strength }: Strewn,
  all: readonly Matter[],
  radius: number,
  width: number,
  { reach, perspective, pixels }: Sight,
  { sky }: Lens,
): Stand {
  const [right, up, toward] = waysAlong(axes);
  const discs = all.filter(({ law }) => law.sort === 'disc').map((one) => one.radius);
  // A thin ball of old stars may lie round a galaxy, many times as wide as its disc.
  const counts = discs.length > 0 ? Math.max(...discs) : radius;
  const eye = eyeFrom(axes, at, 1 / width, perspective);
  // A thing may hold itself back, and then it is drawn no brighter while the rest of the picture is.
  const sum = (light: 'watts' | 'own') => all.reduce((sum, one) => sum + one.there * one[light], 0);
  return {
    of,
    eye,
    right,
    up,
    toward,
    radius: counts * width,
    isFlat: discs.length > 0,
    leaned: [reach[0] * perspective, reach[1] * perspective],
    pixels,
    bright: sky * strength * (sum('own') > 0 ? sum('watts') / sum('own') : 1),
  };
}

/** The three ways of the picture, along the axes of a thing. */
export function waysAlong(axes: AxesSeen): readonly [right: Spot, up: Spot, toward: Spot] {
  const along = (side: 0 | 1 | 2): Spot => [axes[0][side], axes[1][side], axes[2][side]];
  return [along(0), along(1), along(2)];
}

function writeThing(
  into: Room,
  at: number,
  thing: Strewn,
  all: readonly Matter[],
  radius: number,
  [left, bottom, right, top]: Box,
  first: number,
  { reach: [aside, high], perspective }: Sight,
): void {
  const start = (at * BYTES.thing) / 4;
  const [toRight, toUp, toEye] = waysAlong(thing.axes);
  const heights = all.flatMap((one) =>
    one.law.sort === 'disc' ? [(one.law.high * one.radius) / radius] : [],
  );
  const cores = all.flatMap((one) =>
    one.law.sort === 'ball' ? [(Math.max(0.02, one.law.core) * one.radius) / radius] : [],
  );
  // The billows of gas that lies in arms go by those arms, and all others by how wide their gas is. Of several the widest
  // counts, in whatever order they come. What else is there has no say in it. So no billow moves when stars melt away, or when
  // other gas comes beside the widest.
  const torn = all.filter(({ rags }) => rags > 0);
  const wound = torn.find(({ spread }) => armsOf(spread));
  const arms = wound && armsOf(wound.spread);
  const wide = Math.max(0, ...torn.filter(({ spread }) => !armsOf(spread)).map((one) => one.radius));
  into.real.set([left / aside, bottom / high, right / aside, top / high], start);
  into.real.set(eyeFrom(thing.axes, thing.at, radius, perspective), start + 4);
  into.whole[start + 7] = first;
  into.real.set(toRight, start + 8);
  into.whole[start + 11] = first + all.length;
  into.real.set([...toUp, heights.length > 0 ? Math.min(...heights) : 0], start + 12);
  into.real.set([...toEye, heights.length > 0 ? Math.max(...heights) : 0], start + 16);
  into.real.set(
    [
      cores.length > 0 ? 0.05 * Math.min(...cores) : 0,
      arms ? windingOf(arms) : 0,
      (wound?.arms ?? 0) / 360,
      startOf(thing.of),
      radius,
      wound ? (crossingOf(wound.spread) * wound.radius) / radius : 0,
      wide / radius,
      arms?.number === 2 && wound ? wound.there * arms.strength : 0,
    ],
    start + 20,
  );
}

/** Where the billows of a thing start, from 0 to 1. Any two things start elsewhere, and each always at the same place. */
function startOf(thing: string): number {
  let mixed = 0;
  for (const letter of thing) mixed = (mixed * 31 + (letter.codePointAt(0) ?? 0)) % 977;
  return mixed / 977;
}

function writeMatter(
  into: Room,
  at: number,
  matter: Matter,
  greatest: number,
  strength: number,
  width: number,
  { sky }: Lens,
  firstGroup: number,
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
  into.real[start + 3] = (-Math.log(1 - matter.dims) / coverAtHalf(law)) * much;
  // The first two patterns of the billows are threads, for what dims. The other two are clouds, for what shines.
  // Other ages and other places can have used this slot for a different pattern in the previous picture.
  into.real.fill(0, start + 4, start + 8);
  into.real[start + 4 + (matter.dims > 0 ? 0 : 2) + matter.pattern] = 1;
  into.whole[start + 8] = SORTS[law.sort];
  into.real.set(
    [
      matter.radius / greatest,
      law.core,
      law.sort === 'disc' ? law.hole : Number(!!matter.field),
      law.sort === 'disc' ? law.high : (matter.field?.share ?? 0),
      allOf(law),
      TORN * matter.rags,
      arms?.number ?? 0,
      arms ? windingOf(arms) : 0,
      arms?.strength ?? 0,
      Math.log((crossingOf(spread) * matter.radius) / greatest),
      matter.arms / 360,
      matter.brightest,
      matter.fades,
      matter.ends,
    ],
    start + 9,
  );
  const count = matter.infall?.length ?? 0;
  into.whole[start + 23] = count ? firstGroup * 8 + count : 0;
  if (matter.infall)
    for (const [index, group] of matter.infall.entries()) {
      const { centre, along, core, wide, long, bound, stripped } = group;
      into.real.set(
        [...centre, core, ...along, long, wide, bound, stripped, group.pattern],
        (GROUPS_BEGIN + (firstGroup + index) * BYTES.group) / 4,
      );
    }
}

/** What the shader multiplies its law with, so that all of the matter together comes to one. */
function allOf(law: BallLaw | DiscLaw): number {
  if (law.sort === 'ball') {
    return law.core === 0 ? 3 / (4 * Math.PI) : (law.core * (1 + law.core) ** 2) / Math.PI;
  }
  const inner = law.hole * law.hole;
  if (law.core === 0) return 1 / (Math.PI * (1 - inner));
  const fall = law.core * law.core;
  return coverAt(law, inner) / (((1 + fall) / (inner + fall)) ** 2 - 1);
}
