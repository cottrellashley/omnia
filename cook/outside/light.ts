import type { ShareByDate } from '../../contract/amounts.ts';
import type { Cloud } from '../../contract/clouds.ts';
import type { Id } from '../../contract/names.ts';
import type { LightFrom } from '../../contract/outside.ts';
import { type Body, comeTo } from '../../contract/parts.ts';
import { exponential, logarithmPast1 } from '../../contract/powers.ts';
import type { Swarm } from '../../contract/swarms.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { Life } from '../../contract/time/life.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Block } from '../block.ts';
import { type Course, DARK, during, type Glow, simplified, together } from './course.ts';

/*
 * All the light that a thing gives as one lamp, by decision note D-0028. Whoever is too far off to tell its lamps apart
 * still has their light.
 */

/** No light is off by more than this share of itself, unless it would take too many dates to say so. */
const OFF_BY = 0.001;

const { atMostDates: MOST_DATES } = limits.line.lightByDate;

/** The light of everything in a thing, by dates. Where its own ball gives all of it, the phases of that say so already. */
export function lightIn(block: Block, id: Id): readonly LightFrom[] | undefined {
  const lamps = lampsIn(block, id);
  if (lamps.length === 0 || (lamps.length === 1 && isLamp(block.ball(id)))) return undefined;
  return entriesOf(simplified(together(lamps), OFF_BY, (course) => entriesOf(course).length > MOST_DATES));
}

/** Every lamp in a thing, each for as long as it is there: its own, and those of all that lies in it. */
function lampsIn(block: Block, id: Id): readonly Course[] {
  const ball = block.ball(id);
  const own = [...(ball ? [ball] : []), ...block.matter(id)].filter(isLamp).map((part) => {
    const life = part.life ?? block.thing(id).life;
    const course = part.kind === 'body' ? ofPhases(part, life) : ofMatter(part, life);
    return during(course, life);
  });
  const others = block.children(id).flatMap((child) => {
    return lampsIn(block, child).flatMap((lamp) => {
      return staysIn(block, child, id).map((stay) => during(lamp, stay));
    });
  });
  return [...own, ...others];
}

/** When a thing lies in another. It lies in one parent for its whole life. */
function staysIn(block: Block, id: Id, parent: Id): readonly Life[] {
  const thing = block.thing(id);
  return thing.parent === parent ? [thing.life] : [];
}

function isLamp(part: Body | Swarm | Cloud | undefined): boolean {
  if (part?.kind === 'body') return part.phases.some(({ light }) => light);
  return part?.kind === 'swarm' ? part.each.light !== undefined : part?.light !== undefined;
}

/** A ball goes from the light of each phase to that of the next, for as long as the next one takes. */
function ofPhases({ phases }: Body, { start }: Life): Course {
  return phases.flatMap((phase, at) => {
    const from = phase.date?.date ?? start.date;
    return [
      { at: from, ...glowOf(phases[at - 1]?.light) },
      { at: comeTo(phase) ?? from, ...glowOf(phase.light) },
    ];
  });
}

/** What a swarm or a cloud gives goes with the share of it that is there. */
function ofMatter(part: Swarm | Cloud, { start }: Life): Course {
  const all = part.kind === 'swarm' ? ofSwarm(part) : glowOf(part.light);
  const { there = [{ share: 1 }] }: { there?: readonly ShareByDate[] } = part;
  return there.map(({ date, share }) => {
    return { at: date?.date ?? start.date, watts: share * all.watts, warmth: share * all.warmth };
  });
}

function glowOf(light: LightFrom['light']): Glow {
  return light ? { watts: light.watts, warmth: light.watts * light.kelvin } : DARK;
}

/** All the light of a swarm, once all of it is there. Its members are as D-0120 says. */
function ofSwarm({ count, each: { light } }: Swarm): Glow {
  if (!light) return DARK;
  const { watts, kelvin } = light;
  const total = watts.most * sumOfPowers(count, logarithm(watts.most / watts.least) / logarithm(count));
  // The colours are shared out evenly by 1 / kelvin, so this is the mean of them.
  const mean =
    kelvin.least < kelvin.most
      ? logarithm(kelvin.most / kelvin.least) / (1 / kelvin.least - 1 / kelvin.most)
      : kelvin.most;
  return { watts: total, warmth: total * mean };
}

/** So many of the greatest are added up one by one. From there on the sum goes as smoothly as the surface under a line. */
const ONE_BY_ONE = 64;

/** The sum of 1 / n to a power, for every whole number n from 1 up to a last one. */
function sumOfPowers(last: number, power: number): number {
  const at = (n: number) => exponential(-power * logarithm(n));
  const first = Math.min(last, ONE_BY_ONE);
  let sum = 0;
  for (let n = first; n > 0; n -= 1) sum += at(n);
  if (first === last) return sum;
  const doublings = logarithm(last / first);
  const under = first * at(first) * doublings * meanOfPowers((1 - power) * doublings);
  const steepness = (n: number) => (power * at(n)) / n;
  // The rule of Euler and Maclaurin, as far as its second term.
  return sum + under + (at(last) - at(first)) / 2 + (steepness(first) - steepness(last)) / 12;
}

/** The mean of e to every power between 0 and this one. */
function meanOfPowers(most: number): number {
  if (Math.abs(most) > 1e-3) return (exponential(most) - 1) / most;
  return 1 + most / 2 + (most * most) / 6;
}

function logarithm(number: number): number {
  return logarithmPast1(number - 1);
}

/** A course as an outside gives it. */
function entriesOf(course: Course): readonly LightFrom[] {
  const entries = course.flatMap((corner, at): LightFrom[] => {
    const [before, after] = [course[at - 1], course[at + 1]];
    const isPassed = after && isAtOnce(corner.at, after.at);
    const isComeTo = before && !isAtOnce(before.at, corner.at) && !isAlike(before, corner);
    // At a jump the later corner holds. The earlier one is only told where the light is on its way to that.
    if (isPassed && !isComeTo) return [];
    const { at: from, watts, warmth } = corner;
    const light = watts > 0 ? { light: { watts, kelvin: warmth / watts } } : {};
    const blends = after && !isPassed && !isAlike(corner, after);
    return [{ from, ...(blends && { blends }), ...light }];
  });
  // It is dark before the first entry, so nothing has to say so.
  const first = entries.findIndex(({ light, blends }) => light || blends);
  return first < 0 ? [] : entries.slice(first);
}

function isAtOnce(one: ExactDate, other: ExactDate): boolean {
  return compareDates(one, other) === 0;
}

function isAlike(one: Glow, other: Glow): boolean {
  return one.watts === other.watts && one.warmth === other.warmth;
}
