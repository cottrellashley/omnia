import { dot } from '../../contract/directions.ts';
import { lawOf } from '../../contract/laws.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Arms, Spread } from '../../contract/spreads.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { areCrowdsRound } from '../plan/crowds.ts';
import type { PointSeen, SmallDisc } from '../plan/plan.ts';
import { shareThere } from './by-date.ts';
import type { Shining } from './exposure.ts';
import { degreesRound } from './gone-round.ts';
import type { Extent } from './perspective.ts';
import type { Here } from './round.ts';
import { countsFrom, type Halves, inShares } from './shares.ts';
import type { Stand } from './stand.ts';
import { grownTo, lightIn, onceForEach } from './strewn.ts';
import { eachInto, lengthOf, minus, plain, plus, times, type Vector } from './vectors.ts';
import { goneFrom, softly } from './widths.ts';

/*
 * Galaxies that are seen from far away, by decision note D-0128.
 *
 * One that looks only a few pixels wide shows none of its stars, and a picture has room for a few of them in full. So as it
 * looks smaller, it goes over into one small leaning disc that gives all of its light, as the galaxies of a web do. Then a
 * picture may show as many of them as there are bodies in it, and hardly any of them costs anything.
 */

/** What a thing full of stars looks like from afar, and how far it has gone over into that. */
export interface Speck {
  /** More than 0, and up to 1. So much of its light is drawn here, and the rest where all that lies round it is. */
  readonly share: number;
  readonly point: PointSeen & { readonly disc: SmallDisc };
}

/** As it looks smaller than the first of these it goes over, and is a small disc from the second on. In widths of the picture. */
const [IN_FULL, AS_DISC] = [0.022, 0.006];

/** A small disc ends so many times further out than half of its light lies within. */
const ENDS = 2.5;

/** How the light of a small disc is spread. */
const EVERY_DISC = lawOf({ disc: { radius: 1, half: 1 / ENDS, thick: 0.03 } });

/**
 * A small disc as the exposure counts it. It holds the picture back by its glare, as the same galaxy does in full. None of its
 * stars shows, so a picture that has nothing else goes by it as by a lamp.
 */
export function shiningOf(
  { of, at, radius, watts, strength, disc }: Speck['point'],
  { width, perspective }: Extent,
  halves: Halves,
): Shining {
  const toEye = minus([0, 0, 1 / perspective], at);
  const [away, over] = [lengthOf(toEye), dot(toEye, disc.up)];
  const from = times(1 / radius, [Math.sqrt(Math.max(0, away ** 2 - over ** 2)), 0, over]);
  const counts = strength * countsFrom(at, radius, halves, perspective);
  return {
    // It takes the place of all that is strewn round the thing, and is held back by itself.
    of: `the disc of ${of}`,
    law: EVERY_DISC,
    radius: radius * width,
    eye: from,
    there: 1,
    strength: counts,
    watts,
    left: 0,
    flat: disc.flat,
  };
}

/** Of a galaxy that has a quarter of its light in its arms, an eye sees hardly anything but those. */
const WINDING = 4;

/** What gives light in a thing, as its rules say it. */
interface Giving {
  readonly watts: number;
  readonly kelvin: number | undefined;
  readonly there: Parameters<typeof shareThere>[0];
  /** Half of it lies within this distance of the middle, in metres. */
  readonly half: number;
  readonly isFlat: boolean;
  readonly arms?: Arms;
}

/** Nothing here hangs on the date, so it is worked out once. What has no stars round one middle is no galaxy. */
const givingIn = onceForEach(({ swarms = [], clouds = [] }: Outside): readonly Giving[] => {
  if ([...swarms, ...clouds].some(({ spread }) => 'web' in spread)) return [];
  const stars = swarms.flatMap((rule) => {
    const { light } = rule.each;
    const watts = areCrowdsRound(rule) ? undefined : lightIn(rule)?.watts;
    // The middle of the two, as heat is counted where colours are shared out.
    const kelvin = light && 2 / (1 / light.kelvin.least + 1 / light.kelvin.most);
    return watts ? [{ watts, kelvin, there: rule.there, ...shapeOf(rule.spread) }] : [];
  });
  if (stars.length === 0) return [];
  const glows = clouds.flatMap(({ light, there, spread }) => {
    if (!light) return [];
    const kelvin = 'kelvin' in light ? light.kelvin : undefined;
    return [{ watts: light.watts, kelvin, there, ...shapeOf(spread) }];
  });
  return [...stars, ...glows];
});

function shapeOf(spread: Spread): Pick<Giving, 'half' | 'isFlat' | 'arms'> {
  if ('ball' in spread) {
    const { radius, half = radius * Math.cbrt(1 / 2) } = spread.ball;
    return { half, isFlat: false };
  }
  if (!('disc' in spread)) return { half: spread.web.radius, isFlat: false };
  const { radius, hole = 0, half = Math.sqrt((radius ** 2 + hole ** 2) / 2), arms } = spread.disc;
  return { half, isFlat: true, ...(arms && { arms }) };
}

/** The small disc that a thing is seen as from where the eye stands, unless it looks too large for that. */
export function speckOf(
  { outside, fixed, at: place, out, shown, alive }: Here,
  { eye, width, perspective }: Pick<Stand, 'eye' | 'width' | 'perspective'>,
  date: ExactDate,
): Speck | undefined {
  const giving = givingIn(outside).map((one) => ({ ...one, gives: one.watts * shareThere(one.there, date) }));
  const sum = (of: (one: (typeof giving)[number]) => number) => {
    return giving.reduce((sum, one) => sum + one.gives * of(one), 0);
  };
  const watts = sum(() => 1);
  if (watts === 0) return undefined;
  const at = inShares(place, width);
  const away = lengthOf([at[0], at[1], at[2] - 1 / perspective]) * perspective;
  // Some of the light lies close to the middle and some far out, so the mean goes by how many times further out.
  const half = Math.exp(sum(({ half }) => Math.log(half)) / watts) * grownTo(outside, date);
  const radius = (ENDS * half) / width;
  const share = softly(goneFrom(IN_FULL, AS_DISC, radius / away));
  if (share === 0) return undefined;
  const heated = sum(({ kelvin }) => (kelvin ? 1 : 0));
  const kelvin = heated / sum(({ kelvin }) => (kelvin ? 1 / kelvin : 0));
  const [x, y, z] = eachInto(eye, fixed.axes) as [Vector, Vector, Vector];
  const flat = sum(({ isFlat }) => (isFlat ? 1 : 0)) / watts;
  const point = {
    of: outside.id,
    at,
    radius,
    watts,
    kelvin,
    isLamp: true,
    strength: out * shown * alive * share,
    disc: { up: plain(z), flat, ...armsIn(), lit: 1 },
  };
  return { share, point };

  /** Where one of its arms leads by, and how much of all its light lies in arms. */
  function armsIn(): Pick<SmallDisc, 'arm' | 'armed'> {
    const wound = giving.flatMap((one) => (one.arms ? [{ ...one, arms: one.arms }] : []));
    const [first] = wound.toSorted((a, b) => b.gives - a.gives);
    if (!first) return { armed: 0 };
    const armed = Math.min(1, sum(({ arms }) => (arms ? WINDING * arms.strength : 0)) / watts);
    const turned = (degreesRound(first.arms.turn, date) * Math.PI) / 180;
    const crosses = (first.half * grownTo(outside, date)) / width / radius;
    const way = plus(times(Math.cos(turned), x), times(Math.sin(turned), y));
    return { armed, arm: plain(times(crosses, way)) };
  }
}
