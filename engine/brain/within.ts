import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageAddress } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt } from '../../contract/plane.ts';
import { NOTHING } from '../../contract/things.ts';
import { TILT } from '../../contract/tilt.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View, Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Lamp, Need, RestsOn, Spot } from '../plan/plan.ts';
import type { SamplesSeen } from '../plan/samples.ts';
import { ballAt } from './balls.ts';
import type { Fixed } from './fixed.ts';
import type { Hand } from './hand.ts';
import {
  type FromSide,
  liesIn,
  samplesIn,
  stepsAt,
  turnedBy,
  turnsFreely,
  type ViewWithin,
} from './matter.ts';
import { type PlaceOnGround, placeOnGround, sideAt } from './over.ts';
import { drawnAt } from './perspective.ts';
import { middleOfSubject } from './round.ts';
import { halvesOf, inShares } from './shares.ts';
import type { GroundSeen, Stand } from './stand.ts';
import { lastOf } from './tree.ts';
import {
  type Axes,
  eachInto,
  eachOutOf,
  lengthOf,
  lookingFrom,
  minus,
  rightOfTop,
  sideFrom,
  times,
  UPRIGHT,
  type Vector,
} from './vectors.ts';
import type { Along } from './ways.ts';
import { leftSince, sizeOf, softly } from './widths.ts';

/*
 * Which way down into matter a picture has come to, by decision note D-0114. It leads from what the picture is about: from
 * the place of that thing into what the thing is made of. `matter.ts` says what is seen there.
 */

/** What a picture shows of matter from within, and the pages that this is read from. */
export interface MatterRead {
  /** What leads down, and what shows of it. It is left out where nothing does yet, or no longer. */
  readonly shown?: { readonly thing: Id; readonly samples: SamplesSeen };
  readonly restsOn: RestsOn;
  /** The pages that the picture asks for and that are not held. */
  readonly needs: readonly Need[];
  /** Pages that are good to have besides, held or not. The next step on the way in or out leads to them. */
  readonly besides: readonly Need[];
}

/** What gives light in the picture, the brightest first. Only what lies on a ground asks for it. */
type Lamps = () => readonly Lamp[];

const NOT_READ: MatterRead = { restsOn: { directory: [], pages: [] }, needs: [], besides: [] };

/**
 * What a picture shows of matter from within. Only what the picture is about leads down. After a click it is what was
 * chosen before that still does, until half of it has worn off. From there on it is what the click has chosen. So a click
 * changes nothing that is seen, and there are never two at once.
 */
export function matterRead(
  known: Known,
  view: View,
  window: Window,
  ways: readonly Along[],
  lamps: Lamps,
): MatterRead {
  const read = waysDown(ways).map(({ stand, share }) => readFrom(known, view, window, stand, share, lamps));
  const [only, ...others] = read;
  if (!only || others.length === 0) return only ?? NOT_READ;
  const shown = read.find(({ shown }) => shown)?.shown;
  return {
    ...(shown && { shown }),
    restsOn: {
      directory: read.flatMap(({ restsOn }) => restsOn.directory),
      pages: read.flatMap(({ restsOn }) => restsOn.pages),
    },
    needs: read.flatMap(({ needs }) => needs),
    besides: read.flatMap(({ besides }) => besides),
  };
}

/** How much of what lies down each way shows. At most one of them shows anything. */
function waysDown([first, kept]: readonly Along[]): { readonly stand: Stand; readonly share: number }[] {
  const still = kept?.share ?? 0;
  return [
    ...(first ? [{ stand: first.stand, share: Math.max(0, 1 - still / HALF) }] : []),
    ...(kept ? [{ stand: kept.stand, share: Math.max(0, (still - HALF) / HALF) }] : []),
  ];
}

const HALF = 0.5;

/** Which thing leads down in a view: what a click has kept, until half of that has worn off, and else what is chosen. */
function leaderIn({ chosen, kept, width }: View): Id {
  return kept && leftSince(kept.since, width) > HALF ? kept.thing : chosen;
}

/**
 * A view whose pair for a sample belongs to the thing that leads down. Where another one does so than before, nothing is
 * left of the sample that a visitor has turned, and the next one is seen from a side of its own.
 */
export function withOwnSample(before: View, { angles, ...view }: View): View {
  const { sample: _, ...others } = angles;
  const { sample } = before.angles;
  const isSame = leaderIn(before) === leaderIn({ ...view, angles });
  return { ...view, angles: { ...others, ...(isSame && sample && { sample }) } };
}

function readFrom(
  known: Known,
  view: View,
  window: Window,
  stand: Stand,
  share: number,
  lamps: Lamps,
): MatterRead {
  const thing = lastOf(stand.subject.way);
  const part = madeOf(thing, view.date);
  if (part === undefined) return NOT_READ;
  const address: PageAddress = { release: known.release.name, holds: 'material', part };
  // How large the first sample is stands on that page. It is no larger than the thing, so from afar nobody needs it.
  const isClose = stand.width < OPENS * (sizeOf(thing) || Number.POSITIVE_INFINITY);
  const ways = known.material(part);
  if (!isClose) return { ...NOT_READ, besides: [{ directory: address }] };
  if (ways === undefined) return { ...NOT_READ, needs: [{ directory: address }] };
  const nothingYet: MatterRead = { ...NOT_READ, restsOn: { directory: [address], pages: [] } };
  const way = wayFrom(thing, ways);
  const seen = way && seenFrom(stand, view, window, share, lamps);
  if (!way || !seen) return nothingYet;
  const { steps } = way;
  const { from, to } = stepsAt(steps, seen.width) ?? { from: 0, to: -1 };
  const missing = steps.slice(from, to + 1).filter(({ page }) => !known.isHeld(page));
  const read: MatterRead = {
    ...nothingYet,
    needs: missing.map(needOf),
    besides: [steps[to + 1], steps[from - 1]].flatMap((step) => (step ? [needOf(step)] : [])),
  };
  const [outer] = missing;
  if (to < 0 || seen.share === 0 || (outer && outer === steps[from])) return read;
  // While the inner one of two is missing, the picture shows the outer one, as if the way ended there.
  const samples = samplesIn({ ...way, steps: outer ? steps.slice(0, to) : steps }, seen, window);
  if (!samples) return read;
  const pages = samples.samples.map(({ page }) => page);
  return {
    ...read,
    shown: { thing: thing.id, samples },
    restsOn: { directory: [address], pages },
  };
}

const { opensAtReaches: OPENS } = limits.pictures.sample;

function needOf({ page, bytes }: StepDown): Need {
  return { specimen: page, bytes };
}

/**
 * What the matter in the middle of a thing is called at a date. A ball hides what lies in it. What its ground is made of
 * is not the same everywhere, and nobody can say yet what lies under the middle of a picture. So no way leads down there.
 */
function madeOf(thing: Outside, date: ExactDate): string | undefined {
  const { material, life } = thing;
  if (material === undefined || material === NOTHING || !isThere(date, life)) return undefined;
  return ballAt(thing, date) ? undefined : material;
}

/** The way down from the state that a thing is in. Where nobody says which that is, it is the first one. */
function wayFrom({ state }: Outside, ways: readonly WayDown[]): WayDown | undefined {
  const way = ways.find((way) => way.state === state) ?? ways[0];
  return way && way.steps.length > 0 ? way : undefined;
}

/** How a picture sees what its thing is made of. It gives nothing where that lies behind the eye, or on no ground. */
function seenFrom(
  stand: Stand,
  { angles, date }: View,
  window: Window,
  share: number,
  lamps: Lamps,
): ViewWithin | undefined {
  const { subject, ground, fixed, width, perspective } = stand;
  const middle = middleOfSubject(stand, date);
  const at = middle && drawnAt(stand, middle);
  if (!at) return undefined;
  const seen = {
    width: width - perspective * middle[2],
    at,
    perspective,
    share: share * inSight(at, window),
  };
  const place = placeOnGround(subject.way);
  if (!place || !ground) {
    const own = eachInto((fixed.at(-1) as Fixed).axes, stand.eye);
    return { ...seen, ...sideOf(own) };
  }
  const outside = sideOnGround(ground, place, date);
  const out = wayOutAt(place);
  const lamp = lampAt(inShares(middle, width), lamps());
  return {
    ...seen,
    share: seen.share * facing(out, outside.side),
    lies: liesIn(out),
    side: angles.sample ?? leaningBack(outside.side),
    outside: { ...outside, ...(lamp && { lamp }) },
  };
}

/** The way out of the surface that a thing lies in, along east, north and up there. */
function wayOutAt({ faces }: PlaceOnGround): Vector {
  if (faces === undefined) return [0, 0, 1];
  const [east, north] = sineAndCosine(faces);
  return [east, north, 0];
}

/** From so low over a surface nothing is seen of what lies in it, and from so high it all is, as sines. */
const [GRAZING, FACING] = [0.03, 0.2] as const;

/** How much of a sample shows by the side from which its surface is seen. From behind nothing does. */
function facing(out: Vector, side: Pair): number {
  const high = dot(out, directionOf(side));
  return softly(Math.min(1, Math.max(0, (high - GRAZING) / (FACING - GRAZING))));
}

/** How far a sample may lie from the middle of the picture, as a share of the way to the edge, before it begins to go. */
const GOES_FROM = 0.6;

/** How much a sample counts by where it is drawn. It is gone once a hand has taken its middle out of the picture. */
function inSight([right, up]: readonly [right: number, up: number], window: Window): number {
  const [aside, above] = halvesOf(window);
  const beyond = Math.max(Math.abs(right) / aside, Math.abs(up) / above);
  return 1 - softly(Math.min(1, Math.max(0, (beyond - GOES_FROM) / (1 - GOES_FROM))));
}

/** The side that an eye looks from, along its own axes, and how far the picture is turned against that. */
function sideOf(eye: Axes): FromSide {
  const side = sideFrom(eye);
  return { side, turned: rightOfTop(lookingFrom(side), eye[1]) ?? 0 };
}

/** From within so many radians of straight above, the picture counts as seen from there. No pixel shows the difference. */
const STRAIGHT_ABOVE = 1e-4;

/** The side from which a picture sees the ground at a place: along east, north and up there. */
function sideOnGround({ body, axes }: GroundSeen, place: PlaceOnGround, date: ExactDate): FromSide {
  const { east, north, up } = compassAt(sideAt(place, body, date));
  const [right, top, toEye] = eachInto(eachOutOf(axes, [east, north, up]), UPRIGHT);
  // Else a hair of that angle would say from where the eye leans back once the sample stands alone.
  const isAbove = toEye[2] > 0 && Math.hypot(toEye[0], toEye[1]) < STRAIGHT_ABOVE;
  return sideOf([right, top, isAbove ? [0, 0, 1] : toEye]);
}

/** The side from which a sample is seen once it stands alone, until somebody turns it. From above nobody sees how thick it is. */
function leaningBack([longitude, latitude]: Pair): Pair {
  return [longitude, Math.min(latitude, 90 - TILT)];
}

/** The way to the brightest lamp from a place in the picture. */
function lampAt(place: Spot, [brightest]: readonly Lamp[]): Spot | undefined {
  if (!brightest) return undefined;
  const way = minus(brightest.at, place);
  return times(1 / lengthOf(way), way);
}

/**
 * A drag over a sample. Once it stands alone the hand turns that, and moves nothing. It gives nothing where a surface is
 * still in front. What floats in space is turned as everything there is, so there it gives nothing either.
 */
export function turnWithin(
  known: Known,
  view: View,
  window: Window,
  ways: readonly Along[],
  hand: Hand,
): View | undefined {
  const { stand } = waysDown(ways).find(({ share }) => share > 0) ?? {};
  if (!stand) return undefined;
  const thing = lastOf(stand.subject.way);
  const part = madeOf(thing, view.date);
  const states = part === undefined ? undefined : known.material(part);
  const way = states && wayFrom(thing, states);
  const seen = way && seenFrom(stand, view, window, 1, () => []);
  if (!way || !seen?.outside) return undefined;
  const free = turnsFreely(way.steps, seen);
  if (free === 0) return undefined;
  const sample = turnedBy(seen.side, [free * hand[0], free * hand[1]]);
  return { ...view, angles: { ...view.angles, sample } };
}
