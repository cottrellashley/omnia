import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import { coverAt, lawOf } from '../../contract/laws.ts';
import type { Outside, SwarmOutside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { RingSeen, RingsSeen } from '../plan/rings.ts';
import { shareThere } from './by-date.ts';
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

/** Whether anything goes round a thing at a date that a picture shows as a ring. */
export function hasRings({ swarms = [], life }: Outside, date: ExactDate): boolean {
  return swarms.some((swarm) => ringAt(swarm, life, date) !== undefined);
}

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
      const shown = ringAt(swarm, outside.life, date);
      if (!shown) return [];
      const { there, look, seed, inner, outer, core, thick } = shown;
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

/** A swarm as a ring, and how much of it is there at a date. Nothing, where it is none or shows nothing then. */
function ringAt(
  swarm: SwarmOutside,
  life: Outside['life'],
  date: ExactDate,
): (Ring & { readonly there: number }) | undefined {
  const there = isThere(date, swarm.life ?? life) ? shareThere(swarm.there, date) : 0;
  const ring = there > 0 ? ringOf(swarm) : undefined;
  return ring && there * ring.fullest >= THINNEST ? { ...ring, there } : undefined;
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
