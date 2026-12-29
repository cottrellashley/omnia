import type { ShareByDate } from '../../contract/amounts.ts';
import type { PureLight } from '../../contract/clouds.ts';
import type { Id } from '../../contract/names.ts';
import type { Light } from '../../contract/parts.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { isDuring } from './exists.ts';
import { ballAt, thingIn } from './ground.ts';
import { exactly, minus, NOTHING, plus, precise, times, toNumber } from './precise.ts';
import { inFinest } from './time.ts';

/* How much light everything in a thing gives together, found by asking every lamp in the world in turn. */

/** The light of a thing and of all that lies in it. The colour is the mean of theirs, counted by their watts. */
export function lightWithin(world: World, id: Id, date: ExactDate): Light | undefined {
  const lamps = world.things.flatMap((thing) =>
    isWithin(world, thing.id, id) ? lampsOf(world, thing.id, date) : [],
  );
  const watts = lamps.reduce((sum, lamp) => sum + lamp.watts, 0);
  if (watts === 0) return undefined;
  return { watts, kelvin: lamps.reduce((sum, lamp) => sum + (lamp.watts / watts) * lamp.kelvin, 0) };
}

/** Whether a thing is another one, or lies anywhere in it. */
function isWithin(world: World, id: Id, around: Id): boolean {
  const { parent } = thingIn(world, id);
  return id === around || (parent !== undefined && isWithin(world, parent, around));
}

/** The lamps that a thing itself is at a date: its ball, its swarms and its clouds. */
export function lampsOf(world: World, id: Id, date: ExactDate): Light[] {
  const { life } = thingIn(world, id);
  if (!isDuring(life, date)) return [];
  const { light: ofBall } = ballAt(world, id, date) ?? {};
  const ofMatter = world.parts.flatMap((part): Light[] => {
    if (part.of !== id || (part.kind !== 'swarm' && part.kind !== 'cloud')) return [];
    if (part.life && !isDuring(part.life, date)) return [];
    const all = part.kind === 'swarm' ? lightOfAll(part) : part.light && inKelvin(part.light);
    const share = part.there ? shareThere(part.there, (part.life ?? life).start.date, date) : 1;
    return all ? [{ ...all, watts: share * all.watts }] : [];
  });
  return [...(ofBall ? [ofBall] : []), ...ofMatter];
}

/**
 * All of a swarm, counted from the greatest down (D-0120). The first few thousand count one by one. Further down, so many
 * are taken at once that they are alike to the last digits that count.
 */
export function lightOfAll({ count, greatest = 1, each: { light } }: Swarm): Light | undefined {
  if (!light) return undefined;
  const { watts, kelvin } = light;
  let [sum, colours, many] = [0, 0, 1];
  for (let first = 0; first < count; first += many) {
    many = Math.min(count - first, Math.max(1, Math.floor(first / 4000)));
    const before = first + (many - 1) / 2;
    // Of the way from the most to the least, as logarithms, so much is gone for the one with so many before it.
    const gone = Math.log(1 + before / greatest) / Math.log(1 + (count - 1) / greatest);
    sum += many * watts.most * (watts.least / watts.most) ** gone;
    // The colours lie evenly by 1 / kelvin, each in the middle of its own piece of the way.
    const [low, high] = [1 / kelvin.most, 1 / kelvin.least];
    colours += many / (low + ((before + 0.5) / count) * (high - low));
  }
  return { watts: sum, kelvin: colours / count };
}

/** A light in pure colours as that of one glowing body. A line of 500 nm counts as a body of 5,796 K (D-0120). */
function inKelvin(light: Light | PureLight): Light {
  if ('kelvin' in light) return light;
  const [shares, all] = light.lines.reduce(
    ([shares, all], { wave, share }) => [shares + share, all + (share * 5795.54 * 500e-9) / wave],
    [0, 0],
  );
  return { watts: light.watts, kelvin: all / shares };
}

/** The share that is there at a date. It goes evenly from each to the next, and one without a date is there at the start. */
function shareThere(there: readonly ShareByDate[], start: ExactDate, date: ExactDate): number {
  const keys = there.map(({ date, share }) => ({
    from: inFinest(date?.date ?? start),
    share: exactly(share),
  }));
  const last = keys.findLast(({ from }) => from <= inFinest(date));
  const next = keys.find(({ from }) => from > inFinest(date));
  if (!last || !next) return toNumber(precise((last ?? next ?? { share: NOTHING }).share));
  const gone = { over: inFinest(date) - last.from, under: next.from - last.from };
  return toNumber(precise(plus(last.share, times(gone, minus(next.share, last.share)))));
}
