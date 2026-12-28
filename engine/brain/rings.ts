import type { ShareByDate } from '../../contract/amounts.ts';
import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import { coverAt, lawOf } from '../../contract/laws.ts';
import type { SwarmOutside } from '../../contract/outside.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { RingSeen, RingsSeen } from '../plan/rings.ts';
import type { Here } from './round.ts';
import { type Halves, inShares, isInPicture } from './shares.ts';
import type { Stand } from './stand.ts';
import { into, plain } from './vectors.ts';
import { inFull } from './widths.ts';

/*
 * The rings of a picture: the flat swarms round a ball that give no light by themselves. Their members are far too small
 * to be seen one by one, so a picture is told how much light all of them stop.
 */

/** Rings that would be narrower than this are not drawn. It is a share of the short side of the picture. */
const LEAST = 1 / 720;

/** A ring that stops less than this share of the light shows nothing. So belts of rocks far apart are none. */
const THINNEST = 1 / 5000;

export function ringsIn(
  things: readonly Here[],
  { eye, width, perspective }: Stand,
  date: ExactDate,
  halves: Halves,
): readonly RingsSeen[] {
  return things.flatMap(({ outside, fixed, at: spot, ball, out, shown }): RingsSeen[] => {
    const { swarms } = outside;
    if (!swarms || !ball || out === 0) return [];
    const rings = swarms.flatMap((swarm): RingSeen[] => {
      const there = isThere(date, swarm.life ?? outside.life) ? shareThere(swarm.there, date) : 0;
      const ring = there > 0 && ringOf(swarm);
      if (!ring || there * ring.fullest < THINNEST) return [];
      const { look, seed, inner, outer, core, thick } = ring;
      const [from, to] = [inner / ball.radius, outer / ball.radius];
      return [{ look, seed, from, to, thick: there * thick, ...(core > 0 && { core }) }];
    });
    const furthest = Math.max(0, ...rings.map(({ to }) => to)) * (ball.radius / width);
    const at = inShares(spot, width);
    // Further off than its middle the picture takes in more, so there the same rings are narrower in it.
    const wide = 1 - perspective * at[2];
    if (furthest < LEAST * wide || !isInPicture(at, furthest, halves, perspective)) return [];
    const [radius, up] = [ball.radius / width, plain(into(eye, fixed.axes[2]))];
    // A flat view looks at a ground from far above, and rings would stand in its way wherever it looks.
    const strength = out * shown * Math.min(1, perspective / inFull());
    rings.sort((a, b) => a.from - b.from);
    return [{ of: outside.id, at, radius, up, strength, shade: out, rings }];
  });
}

/** What a swarm is as a ring, once all of it is there. Lengths are in metres. */
interface Ring extends Pick<RingSeen, 'look' | 'seed' | 'thick'> {
  readonly inner: number;
  readonly outer: number;
  readonly core: number;
  /** How thick it is where it is fullest. */
  readonly fullest: number;
}

/** It follows from the rule alone, so it is worked out once and kept for as long as the page that holds the rule. */
const KNOWN = new WeakMap<SwarmOutside, Ring | 'none'>();

function ringOf(swarm: SwarmOutside): Ring | undefined {
  const known = KNOWN.get(swarm) ?? asRing(swarm) ?? 'none';
  KNOWN.set(swarm, known);
  return known === 'none' ? undefined : known;
}

function asRing({ look, seed, count, greatest = 1, each, spread }: SwarmOutside): Ring | undefined {
  const law = lawOf(spread);
  // What gives light by itself is a crowd of lamps, and what fills a ball or a web is no sheet.
  if (!('disc' in spread) || law.sort !== 'disc' || each.light || !each.radius) return undefined;
  const { radius: outer, hole: inner = 0 } = spread.disc;
  const { core, hole } = law;
  const discs = { least: Math.PI * each.radius.least ** 2, most: Math.PI * each.radius.most ** 2 };
  const all = amountOfAll(fallOf(discs, crowdOf({ count, greatest })));
  const fullest = (all / outer ** 2) * coverAt(law, hole * hole);
  const thick = core === 0 ? fullest : fullest / fullnessOf(core, hole);
  return { look, seed, inner, outer, core, thick, fullest };
}

/** How full a ring with a core is at a distance, which is a share of its outer one. It is 0 at the outer edge. */
export function fullnessOf(core: number, out: number): number {
  const fall = core * core;
  return fall * (((1 + fall) / (out * out + fall)) ** 2 - 1);
}

/** The share of a swarm that is there. It goes evenly from each of the dates to the next. */
function shareThere(keys: readonly ShareByDate[] | undefined, date: ExactDate): number {
  if (!keys) return 1;
  const after = keys.findIndex((key) => key.date && compareDates(key.date.date, date) > 0);
  const [before, next] = [keys[after < 0 ? keys.length - 1 : after - 1], keys[after]];
  if (!before || !next) return (before ?? next)?.share ?? 1;
  // Before the first that has a date, all is as it was from the start.
  if (!before.date || !next.date) return before.share;
  return before.share + (next.share - before.share) * shareGone(before.date.date, next.date.date, date);
}
