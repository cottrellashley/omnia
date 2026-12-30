import type { ListedLight } from '../../contract/catalogues.ts';
import { fallOf } from '../../contract/crowds.ts';
import {
  amountAt,
  type Cell,
  type Cut,
  cellsUnder,
  cutOf,
  firstCells,
  greaterThan,
  IN_CELL,
  type Member,
  membersOf,
  type Rule,
} from '../../contract/members.ts';
import type { Arms, Spread } from '../../contract/spreads.ts';
import { radiusOf } from '../../contract/spreads.ts';
import type { Plan, Spot, Strewn, SwarmSeen } from '../../engine/plan/plan.ts';

/*
 * What is strewn, member by member. It looks at each one by itself, in ordinary numbers and with no thought of time, so it
 * is slow, and easy to see to be right.
 */

/** A member, and which of its cell it is, from the greatest on. */
export interface Numbered extends Member {
  readonly cell: Cell;
  readonly number: number;
}

/** All members of a cell. Those of a web that lie outside of its ball are left out, and the others keep their numbers. */
export function numbered(rule: Rule, cut: Cut, cell: Cell, gathering = 1): readonly Numbered[] {
  const first = greaterThan(cut, cell.level);
  const strip = (greaterThan(cut, cell.level + 1) - first) / IN_CELL;
  return membersOf(rule, cut, cell, gathering).map((member) => {
    return { ...member, cell, number: Math.floor((member.rank - first) / strip) };
  });
}

/** Every member of a swarm. Ask it only of a small one. */
export function everyMember(rule: Rule): readonly Numbered[] {
  const cut = cutOf(rule);
  const under = (cell: Cell): readonly Numbered[] => {
    if (greaterThan(cut, cell.level) >= cut.count) return [];
    return [...numbered(rule, cut, cell), ...cellsUnder(cut.law, cell).flatMap(under)];
  };
  return firstCells(rule, cut).flatMap(under);
}

/** A member as a picture shows it. */
export interface PointShown {
  /** A name that it keeps from one picture to the next. */
  readonly name: string;
  /** Where it is drawn, in widths from the middle of the picture: to the right, and up. */
  readonly on: readonly [right: number, up: number];
  /** How far it lies before the eye, in widths. */
  readonly away: number;
  /** How bright it is drawn, where 1 is a point whose middle is white. */
  readonly light: number;
}

/** What the oracle has to know of a plan. */
type Named = Pick<Plan, 'strewn' | 'catalogue' | 'exposure' | 'width'>;

/**
 * Every member that a plan names, and every light of its catalogue, wherever it lies and however faint it is. Whoever asks
 * about a plan with a catalogue gives its lights along.
 */
export function pointsNamed(
  plan: Named,
  perspective: number,
  listed: readonly ListedLight[] = [],
): PointShown[] {
  const members = plan.strewn.flatMap((thing) => {
    return thing.swarms.flatMap((swarm) => ofSwarm(thing, swarm, plan, perspective));
  });
  return [...members, ...ofCatalogue(plan, perspective, listed)];
}

/** Each light goes straight on from where it was found, and its light arrives from there. */
function ofCatalogue(
  { catalogue, exposure, width }: Named,
  perspective: number,
  listed: readonly ListedLight[],
): PointShown[] {
  if (!catalogue) return [];
  const { at: middle, axes, since, left, faintest, strength, of } = catalogue;
  return listed.map(([x, y, z, alongX, alongY, alongZ, watts], number): PointShown => {
    const place = [x + since * alongX, y + since * alongY, z + since * alongZ];
    const at = [0, 1, 2].map((side) => {
      const along = place.reduce((sum, far, axis) => sum + far * (axes[axis] as Spot)[side as 0], 0);
      return (middle[side] as number) + along / width;
    }) as [number, number, number];
    const away = 1 / perspective - at[2];
    const metres = Math.hypot(at[0], at[1], away) * width;
    let light = (exposure * left * watts) / (4 * Math.PI * metres * metres);
    light *= rising(light / faintest - 1);
    const on = [at[0] / (perspective * away), at[1] / (perspective * away)] as const;
    return { name: `${of} listed ${number}`, on, away, light: away > 0 ? light * strength : 0 };
  });
}

/**
 * How much is left of a member beside a catalogue. That holds whatever looks as bright from its middle as the faintest of
 * its lights, and such a member stands for one of those.
 */
function leftBeside(
  { catalogue, width }: Named,
  { rule }: SwarmSeen,
  at: readonly number[],
  watts: number,
): number {
  if (!catalogue || 'web' in rule.spread || rule.each.is === 'crowd') return 1;
  const far = Math.hypot(...catalogue.at.map((middle, side) => (at[side] as number) - middle)) * width;
  const arrives = watts / (4 * Math.PI * far * far);
  return 1 - catalogue.strength * rising((arrives / catalogue.least - 0.7) / 0.7);
}

function ofSwarm(thing: Strewn, swarm: SwarmSeen, plan: Named, perspective: number): PointShown[] {
  const { exposure, width } = plan;
  const { rule, radius, rounds, focus, faintest } = swarm;
  const { watts } = rule.each.light ?? { watts: { least: 0, most: 0 } };
  const cut = cutOf(rule);
  const fall = fallOf(watts, cut);
  // What stands for many small things round something is a point of light until all of them melt away together.
  const isPoint = rule.each.is === 'crowd' && !('web' in rule.spread);
  const wide = !isPoint && rule.each.radius && fallOf(rule.each.radius, cut);
  return swarm.cells.flatMap(({ cell, members }) => {
    return numbered(rule, cut, cell, swarm.gathering).flatMap((member): PointShown[] => {
      if (member.number >= members) return [];
      const place = turnedEast(member.place, rounds[cell.band] as number);
      const at = [0, 1, 2].map((side) => {
        const along = place.reduce((sum, far, axis) => sum + far * (thing.axes[axis] as Spot)[side as 0], 0);
        return (thing.at[side] as number) + radius * along;
      }) as [number, number, number];
      const away = 1 / perspective - at[2];
      const metres = Math.hypot(at[0], at[1], away) * width;
      // In a web, nothing gets brighter within half of the way to the middle of the picture.
      const counted = Math.max(metres, focus ? 0.5 * focus.away * width : 0);
      const gives = amountAt(fall, member.rank) * inArms(rule.spread, place, swarm.arms);
      let light = (exposure * swarm.left * gives) / (4 * Math.PI * counted * counted);
      light *= leftBeside(plan, swarm, at, gives);
      if (focus) light *= Math.exp(-(((away - focus.away) / focus.deep) ** 2));
      // One hundredth of the formation interval takes a member from dark to full light, on a fourth-power ramp.
      light *= Math.min(1, Math.max(0, (1.01 * swarm.there - member.comes) * 100)) ** 4;
      light *= rising(light / faintest - 1);
      light *= member.gives;
      if (wide) {
        // The light of a point is shared out over so many times more pixels than that of one without a size.
        const grown = (radius * width) / radiusOf(rule.spread);
        const inWidths = (amountAt(wide, member.rank) * grown) / (away * width * perspective);
        // What stands for many melts away as it comes near.
        if (rule.each.is === 'crowd') light /= 1 + (130 * inWidths) ** 4;
        const reaches = inWidths * ACROSS;
        light *= rising(light / (1 + reaches ** 2 / 4) / 0.002 - 1);
      }
      const on = [at[0] / (perspective * away), at[1] / (perspective * away)] as const;
      const name = `${thing.of} ${swarm.part} ${cell.band} ${cell.level} ${cell.seed} ${member.number}`;
      return [{ name, on, away, light: away > 0 ? light * thing.strength : 0 }];
    });
  });
}

/** The short side of a picture takes so many times how far the core of a point reaches. */
const ACROSS = 1200;

/** Eastward about the third axis, from the first toward the second. */
function turnedEast([x, y, z]: Spot, degrees: number): Spot {
  const [sine, cosine] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
  return [x * cosine - y * sine, x * sine + y * cosine, z];
}

function rising(share: number): number {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
}

/** What the arms of a disc leave of the light at a place, along the axes that keep still. */
export function inArms(spread: Spread, [x, y]: Spot, degrees: number): number {
  const arms = 'disc' in spread ? spread.disc.arms : undefined;
  if (!arms) return 1;
  const steps = Math.log(Math.max(Math.hypot(x, y), 1e-6) / crossingOf(spread));
  const round = Math.atan2(y, x) / TURN - degrees / 360 + windingOf(arms) * steps;
  const uneven =
    0.018 * Math.sin(TURN * (3 * round + 0.9 * steps)) +
    0.012 * Math.sin(TURN * (7 * round - 1.7 * steps) + 2);
  const phase = TURN * arms.number * (round + uneven);
  const crest = Math.exp(2.6 * (Math.cos(phase) - 1));
  const between = 0.45 * rising(steps / 0.9) * Math.exp(4 * (Math.cos(phase + 0.5 * TURN + 0.8 * steps) - 1));
  return 1 - arms.strength * rising((steps + 2.2) / 1.5) * (1 - Math.min(crest + between, 1));
}

const TURN = 2 * Math.PI;

/** An arm crosses longitude 0 at the distance that half of all lies within. */
function crossingOf(spread: Spread): number {
  if (!('disc' in spread)) return 1;
  const { radius, hole = 0, half } = spread.disc;
  return half === undefined ? Math.sqrt((1 + (hole / radius) ** 2) / 2) : half / radiusOf(spread);
}

/** How much further round an arm is for each step outward, in rounds: a step is a growth by e. Its outer end trails. */
function windingOf({ pitch }: Arms): number {
  return 1 / (Math.tan((pitch * Math.PI) / 180) * TURN);
}
