import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { FilledFrom, Outside, Substance } from '../../contract/outside.ts';
import type { PageAddress } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt } from '../../contract/plane.ts';
import { NOTHING } from '../../contract/things.ts';
import { TILT } from '../../contract/tilt.ts';
import { compareDates, type ExactDate, inNanoseconds, spanBetween } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View, Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import type { Lamp, Need, RestsOn, Spot } from '../plan/plan.ts';
import type { SamplesSeen } from '../plan/samples.ts';
import type { ThrownBack } from '../plan/shapes.ts';
import { ballAt } from './balls.ts';
import type { Fixed } from './fixed.ts';
import type { Hand } from './hand.ts';
import {
  type FromSide,
  ledInto,
  liesIn,
  samplesIn,
  stepsAt,
  TURNS_FROM,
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
import type { Under } from './under.ts';
import {
  type Axes,
  eachInto,
  eachOutOf,
  into,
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
 * Which way down into matter a picture has come to, by decision notes D-0114 and D-0211. Where somebody has said what the
 * thing in the picture is made of, it leads from the place of that thing into that. Everywhere else on a ground it leads
 * into whatever lies under the middle of the picture. `matter.ts` says what is seen there.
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

/** What has to be known of a picture to find the way down in it. */
export interface PictureOver {
  readonly ways: readonly Along[];
  /** What lies under the middle of it. It is asked for only where the picture is about nothing that leads down itself. */
  under(): Under | undefined;
  readonly lamps: Lamps;
}

/**
 * What a picture shows of matter from within. Only what the picture is about leads down, or what lies under its middle.
 * After a click it is what was chosen before that still does, until half of it has worn off. From there on it is what the
 * click has chosen. So a click changes nothing that is seen, and there are never two at once.
 */
export function matterRead(
  known: Known,
  view: View,
  window: Window,
  { ways, under, lamps }: PictureOver,
): MatterRead {
  const down = waysDown(ways);
  // What lies under the middle is the same on both ways.
  const each = isOnlyUnder(down, view.date) ? down.slice(0, 1).map((way) => ({ ...way, share: 1 })) : down;
  const read = each.map((way) => readFrom(known, view, window, way, under, lamps));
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

/** A way that a picture is on, and how much of what lies down it shows. */
interface WayDownIn {
  readonly stand: Stand;
  readonly share: number;
}

/** How much of what lies down each way shows. At most one of them shows anything. */
function waysDown([first, kept]: readonly Along[]): WayDownIn[] {
  const still = kept?.share ?? 0;
  return [
    ...(first ? [{ stand: first.stand, share: Math.max(0, 1 - still / HALF) }] : []),
    ...(kept ? [{ stand: kept.stand, share: Math.max(0, (still - HALF) / HALF) }] : []),
  ];
}

const HALF = 0.5;

/** Whether nothing leads down in a picture but what lies under its middle. */
function isOnlyUnder(down: readonly WayDownIn[], date: ExactDate): boolean {
  return down.every(({ stand }) => madeOf(lastOf(stand.subject.way), date) === undefined);
}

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

/**
 * A view after a hand has moved the ground. Something else lies under the middle then. So where that leads down, nothing is
 * left of the side to which a visitor has turned the sample of what lay there before.
 */
export function overAnother(view: View, ways: readonly Along[]): View {
  if (!view.angles.sample || !isOnlyUnder(waysDown(ways), view.date)) return view;
  const { sample: _, ...angles } = view.angles;
  return { ...view, angles };
}

function readFrom(
  known: Known,
  view: View,
  window: Window,
  { stand, share }: WayDownIn,
  under: PictureOver['under'],
  lamps: Lamps,
): MatterRead {
  const lead = leadIn(stand, view.date, under);
  if (!lead) return NOT_READ;
  const { of, isClose, restsOn, needs, shows = 1 } = lead;
  if (!of) return { ...NOT_READ, restsOn, needs };
  const address: PageAddress = { release: known.release.name, holds: 'material', part: of.material };
  const ways = known.material(of.material);
  if (!isClose) return { ...NOT_READ, besides: [{ directory: address }] };
  if (ways === undefined) return { ...NOT_READ, restsOn, needs: [...needs, { directory: address }] };
  const directory = [...restsOn.directory, address];
  const nothingYet: MatterRead = { ...NOT_READ, restsOn: { ...restsOn, directory }, needs };
  const way = wayFrom(of, ways);
  const lies = way && lead.lies();
  const seen = lies && seenFrom(stand, lies, view, window, share * shows, lamps);
  if (!way || !seen) return nothingYet;
  const { steps } = way;
  const { from, to } = stepsAt(steps, seen.width) ?? { from: 0, to: -1 };
  const missing = steps.slice(from, to + 1).filter(({ page }) => !known.isHeld(page));
  const read: MatterRead = {
    ...nothingYet,
    needs: [...needs, ...missing.map(needOf)],
    besides: [steps[to + 1], steps[from - 1]].flatMap((step) => (step ? [needOf(step)] : [])),
  };
  const [outer] = missing;
  if (to < 0 || seen.share === 0 || (outer && outer === steps[from])) return read;
  // While the inner one of two is missing, the picture shows the outer one, as if the way ended there.
  const samples = samplesIn({ ...way, steps: outer ? steps.slice(0, to) : steps }, seen, window);
  if (!samples) return read;
  return {
    ...read,
    shown: { thing: lastOf(stand.subject.way).id, samples },
    restsOn: { directory, pages: [...restsOn.pages, ...samples.samples.map(({ page }) => page)] },
  };
}

/** What leads down in a picture. */
interface Lead {
  /** What it is made of, or nothing where nobody says so or where that is not known yet. */
  readonly of?: Substance | undefined;
  /** How large the first sample is stands on the page of the material. From afar nobody needs that page. */
  readonly isClose: boolean;
  /** How much of it shows at the date. Without this, all of it does. */
  readonly shows?: number;
  /** Where it lies in the picture. A thing may lie nowhere at the date. */
  lies(): Lies | undefined;
  /** What it was found by, and what is not held of that. */
  readonly restsOn: RestsOn;
  readonly needs: readonly Need[];
}

/** Where something lies in a picture, and in which surface. */
interface Lies {
  /** From the middle of the picture, as the eye sees it, in metres. */
  readonly middle: Vector;
  /** East, north and up at its place on the ground, as the eye sees them. What floats in space lies in no surface. */
  readonly compass?: Axes | undefined;
  /** The way out of that surface, along those. */
  readonly out?: Vector;
  /** The colour of that surface, where it is known. */
  readonly colour?: ThrownBack | undefined;
}

/** What the picture is about leads down where it says what it is made of. Else that does which lies under the middle. */
function leadIn(stand: Stand, date: ExactDate, under: PictureOver['under']): Lead | undefined {
  const { subject, ground, width } = stand;
  const thing = lastOf(subject.way);
  const of = madeOf(thing, date);
  if (of) {
    const lies = (): Lies | undefined => {
      const middle = middleOfSubject(stand, date);
      const place = placeOnGround(subject.way);
      if (!middle || !place || !ground) return middle && { middle };
      return { middle, compass: compassSeen(ground, place, date), out: wayOutAt(place) };
    };
    // A sample is no larger than the thing that it is of. That says nothing where all of space is filled.
    const isClose =
      width < (thing.filledWith ? ASKED_FROM : OPENS * (sizeOf(thing) || Number.POSITIVE_INFINITY));
    return { of, isClose, shows: shareOfFill(thing, date), lies, restsOn: NOT_READ.restsOn, needs: [] };
  }
  if (width >= ASKED_FROM || !ground) return undefined;
  const { met, restsOn, needs } = under() ?? NOT_READ_UNDER;
  const lies = (): Lies | undefined => {
    if (!met) return undefined;
    const compass = compassSeen(ground, met.place, date);
    return { middle: [0, 0, met.nearer], compass, out: into(compass, met.out), colour: met.colour };
  };
  return { of: met, isClose: true, lies, restsOn, needs };
}

const NOT_READ_UNDER: Under = { restsOn: NOT_READ.restsOn, needs: [] };

/** Nobody asks what lies under the middle of a picture before it is so narrow, in metres. */
const { fromMetres: ASKED_FROM } = limits.pictures.underMiddle;

const { opensAtReaches: OPENS } = limits.pictures.sample;

function needOf({ page, bytes }: StepDown): Need {
  return { specimen: page, bytes };
}

/**
 * What a thing is made of at a date, for a picture that goes into its middle. A ball hides what lies there, and a town has
 * something else at every place. So what leads down over those is what lies under the middle of the picture.
 */
function madeOf(thing: Outside, date: ExactDate): Substance | undefined {
  const { life, ground } = thing;
  if (ground || !isThere(date, life) || ballAt(thing, date)) return undefined;
  const { material, state } = thing.filledWith ? filledAt(thing.filledWith, date) : thing;
  if (material === undefined || material === NOTHING) return undefined;
  return { material, ...(state !== undefined && { state }) };
}

function filledAt(filled: readonly FilledFrom[], date: ExactDate): Partial<Substance> {
  return filled.findLast(({ from }) => !from || compareDates(from, date) <= 0) ?? {};
}

/**
 * How much shows of what fills a thing at a date. Where one fill hands over to the next, neither shows for a moment, but
 * only what they both lie in. So nothing jumps, however fast time runs and wherever it stands still. That moment is a share
 * of the age that the thing has by then, because the first fills of a thing may last for less than a second.
 */
function shareOfFill({ filledWith = [], life: { start } }: Outside, date: ExactDate): number {
  const ageOn = (date: ExactDate) => inNanoseconds(spanBetween(start.date, date));
  const now = ageOn(date);
  return filledWith.reduce((share, { from }) => {
    const age = from ? ageOn(from) : 0;
    return age > 0 ? Math.min(share, softly(Math.min(1, Math.abs(now - age) / (HANDS_OVER * age)))) : share;
  }, 1);
}

/** A fill has come in once the thing has grown older by this share than it was when that began, and goes out as fast. */
const HANDS_OVER = 0.1;

/** The way down from the state that something is in. Where nobody says which that is, it is the first one. */
function wayFrom({ state }: Substance, ways: readonly WayDown[]): WayDown | undefined {
  const way = ways.find((way) => way.state === state) ?? ways[0];
  return way && way.steps.length > 0 ? way : undefined;
}

/** How a picture sees what leads down in it. It gives nothing where that lies behind the eye. */
function seenFrom(
  stand: Stand,
  { middle, compass, out, colour }: Lies,
  { angles }: View,
  window: Window,
  share: number,
  lamps: Lamps,
): ViewWithin | undefined {
  const { fixed, width, perspective } = stand;
  const at = drawnAt(stand, middle);
  if (!at) return undefined;
  const seen = {
    width: width - perspective * middle[2],
    at,
    perspective,
    share: share * inSight(at, window),
  };
  if (!compass || !out) {
    const own = eachInto((fixed.at(-1) as Fixed).axes, stand.eye);
    return { ...seen, ...sideOf(own) };
  }
  const outside = sideOnGround(compass);
  const lamp = lampAt(inShares(middle, width), lamps());
  return {
    ...seen,
    share: seen.share * facing(out, outside.side),
    lies: liesIn(out),
    side: angles.sample ?? leaningBack(outside.side),
    outside: { ...outside, ...(lamp && { lamp }), ...(colour && { colour }) },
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

/** East, north and up at a place on the ground, as the eye sees them. */
function compassSeen({ body, axes }: GroundSeen, place: PlaceOnGround, date: ExactDate): Axes {
  const { east, north, up } = compassAt(sideAt(place, body, date));
  return eachOutOf(axes, [east, north, up]);
}

/** The side from which a picture sees the ground at a place: along east, north and up there. */
function sideOnGround(compass: Axes): FromSide {
  const [right, top, toEye] = eachInto(compass, UPRIGHT);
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

/** How far a zoom leads into the sample that a picture has come to, from 0 up to 1. A sample that is out of sight leads nobody. */
export function leadsInto(
  known: Known,
  view: View,
  window: Window,
  { ways, under }: Pick<PictureOver, 'ways' | 'under'>,
): number {
  const { stand } = waysDown(ways).find(({ share }) => share > 0) ?? {};
  const lead = stand && leadIn(stand, view.date, under);
  const states = lead?.of && lead.isClose && known.material(lead.of.material);
  const way = lead?.of && states ? wayFrom(lead.of, states) : undefined;
  const gone = way ? ledInto(way.steps, view.width) : 0;
  const lies = gone > 0 ? lead?.lies() : undefined;
  const seen = stand && lies && seenFrom(stand, lies, view, window, 1, () => []);
  return seen ? gone * (seen.share ?? 1) : 0;
}

/**
 * A drag over a sample. Once it stands alone the hand turns that, and moves nothing. It gives nothing where a surface is
 * still in front. What floats in space is turned as everything there is, so there it gives nothing either.
 */
export function turnWithin(
  known: Known,
  view: View,
  window: Window,
  { ways, under }: Pick<PictureOver, 'ways' | 'under'>,
  hand: Hand,
): View | undefined {
  const { stand } = waysDown(ways).find(({ share }) => share > 0) ?? {};
  // No sample has come to stand alone at a width at which the first of them only begins to show.
  const isNear = () => view.width < ASKED_FROM * TURNS_FROM;
  const lead = stand && leadIn(stand, view.date, () => (isNear() ? under() : undefined));
  const states = lead?.of && known.material(lead.of.material);
  const way = lead?.of && states && wayFrom(lead.of, states);
  const lies = way && lead.lies();
  const seen = stand && lies && seenFrom(stand, lies, view, window, 1, () => []);
  if (!way || !seen?.outside) return undefined;
  const free = turnsFreely(way.steps, seen);
  if (free === 0) return undefined;
  const sample = turnedBy(seen.side, [free * hand[0], free * hand[1]]);
  return { ...view, angles: { ...view.angles, sample } };
}
