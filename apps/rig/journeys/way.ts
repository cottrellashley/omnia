import { type Journey, journey } from '../../../contract/journeys.ts';
import { read } from '../../../contract/reading.ts';
import { readRecipes } from '../../../contract/recipes.ts';
import { terms } from '../../../contract/release.ts';
import { addSpan, type ExactDate, spanBetween, spanOf, toNanoseconds } from '../../../contract/time/dates.ts';
import type { View } from '../../../contract/view.ts';

/** Reads a file with one journey. Its first record gives the terms of the release that the journey belongs to. */
export function journeyIn(text: string): Journey {
  const { recipes, faults } = readRecipes(text);
  const [release, ride] = recipes;
  const known = read(terms, release?.given);
  const way = known.value && read(journey(known.value), ride?.given);
  if (way?.value) return way.value;
  throw new Error(
    [...faults, ...(known.faults ?? []), ...(way?.faults ?? [])].map(({ said }) => said).join('\n'),
  );
}

/** How many seconds of watching a journey takes. */
export function lengthOf({ stops }: Journey): number {
  return stops.reduce((sum, { leg }) => sum + leg, 0);
}

/** Where a journey has come to after so many seconds of watching. Before its start and after its end it stands still. */
export function viewAt({ stops }: Journey, seconds: number): View {
  let [from] = stops;
  if (from === undefined) throw new RangeError('A journey without a stop leads nowhere.');
  let left = Math.max(0, seconds);
  for (const to of stops.slice(1)) {
    if (left < to.leg) {
      const share = left / to.leg;
      return between(from.view, to.view, to.ease === 'steady' ? share : share * share * (3 - 2 * share));
    }
    left -= to.leg;
    from = to;
  }
  return from.view;
}

/** A view on the way from one to another. The width goes by powers, so that a zoom keeps its pace. */
function between(from: View, to: View, share: number): View {
  if (share === 0) return from;
  const { stars, ground } = from.angles;
  const angles = {
    ...to.angles,
    stars: pairBetween(stars, to.angles.stars, share),
    ...(ground && to.angles.ground && { ground: pairBetween(ground, to.angles.ground, share) }),
  };
  const width = from.width * (to.width / from.width) ** share;
  return { ...to, angles, width, date: dateBetween(from.date, to.date, share) };
}

/** Longitude goes the shorter way round, in degrees from -180 up to 180. */
function pairBetween([a, b]: Pair, [c, d]: Pair, share: number): Pair {
  return [half(a + half(c - a) * share), b + (d - b) * share];
}

function half(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

type Pair = View['angles']['stars'];

/** A share is counted in so many parts, so that the date stays exact. */
const PARTS = 2 ** 30;

function dateBetween(from: ExactDate, to: ExactDate, share: number): ExactDate {
  const way = toNanoseconds(spanBetween(from, to));
  return addSpan(from, spanOf(way * BigInt(Math.round(share * PARTS)), BigInt(PARTS)));
}
