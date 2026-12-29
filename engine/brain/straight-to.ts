import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Id } from '../../contract/names.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { sideOfArrival, widthOfArrival } from './arrival.ts';
import type { Fixed } from './fixed.ts';
import { oftenAt } from './gone-round.ts';
import { zoomTo } from './moves.ts';
import { heldAt } from './rounds.ts';
import { sidesOf } from './showing.ts';
import { type Stand, seenIn, standOf } from './stand.ts';
import {
  asNear,
  axisOf,
  beforeEye,
  type Comes,
  eyeOn,
  farFrom,
  forwardAt,
  type InSpace,
  inSpaceAt,
  letsGoAt,
  poseAt,
  type Straight,
  type StraightFlight,
  timeAt,
  unit,
  wayBetween,
} from './straight.ts';
import { degreesOf, turnTo } from './turns.ts';
import { isPole, lengthOf, minus, outOf, plus, sideOf, times, type Vector } from './vectors.ts';
import { inCommon } from './ways.ts';
import { widestOn } from './whole.ts';
import { highOver, inFull, whenComingIn } from './widths.ts';

/*
 * Whether a flight can lead straight to something, and by which way. How it goes there is in `straight.ts`.
 *
 * There is a straight way from anything in space, and from any ground, to anything else that lies far enough from it. There
 * is none out to what the first thing lies in. Neither is there one at so fast a pace that a view about something shows it
 * standing still, though it goes round. Two views about two such things show them in different places.
 */

const { flight: takes, straight: turns } = limits.pictures;

/** The two things lie at least so many times as far apart as the eye is from the other one in the end. */
const FAR_OFF = 4;

/** The eye is close to the thing that it leaves where the other one is so many times as far off. Then it goes by that. */
const CLOSE_BY = 8;

/** It goes by that from further off as well where that is in the way, up to this share of the way between the two. */
const FROM_FAR = 0.45;

/** A way that leads past a ball by so many of its radii is clear of it. */
const CLEAR = 1.5;

/** Over a place on a ground the eye is there by a width of so many radii. The picture has all of its perspective there. */
const OVER_PLACE = 2;

/** It is clear of the ground that it leaves by a width of so many radii. The picture has all of its perspective there too. */
const CLEAR_OF_GROUND = 1;

/** From there on it rises by so many more doublings of its distance, ever slower, and turns meanwhile. */
const RISES_ON = 3;

/** The eye goes forward before it has come to rest after its rise: at the latest once so much of that time is over. */
const NEVER_RESTS = 0.9;

/** The eye comes round a thing over so many doublings of its distance at least, so that it never does so with a jerk. */
const LEAST_ROUND = 2;

/** On so many dates of a flight it is looked up where the two things are. */
const LOOKS = 16;

/** The date once so many more seconds are over, at the pace of a view that is about something at some width. */
export type DateIn = (view: View, seconds: number) => ExactDate;

/** What a flight leads to, and how wide the view is to be there. Without a width that goes by the size of the thing. */
export interface GoesTo {
  readonly to: Id;
  readonly width?: number | undefined;
}

/**
 * The straight flight from a view to something, while the date runs on. Nothing where it cannot lead straight there, and
 * nothing while a page is not here that says where one of the two things lies.
 */
export function straightTo(
  known: Known,
  view: View,
  goal: GoesTo,
  dateIn: DateIn,
): StraightFlight | undefined {
  const { to } = goal;
  const [here, there] = [view.chosen, to].map((id) => inSpaceAt(known, id, view.date));
  const setsOff = here && clearOf(known, view, here);
  const picture = setsOff && standOf(known, setsOff);
  if (!picture || !here || !there || !isDeep(picture)) return undefined;
  const middle = seenIn(picture, here.way.length - 1);
  if (!middle) return undefined;
  const { width, perspective, eye, frame } = picture;
  const way = wayBetween(here, there, view.date);
  const toEye = outOf(eye, minus([0, 0, width / perspective], middle));
  const arrives = arrivesAt(known, view, goal, there);
  const legs = legsOf({ here, there, way, toEye }, arrives);
  if (!legs || !goesAsItDoes(here, inCommon(here.way, there.way), picture)) return undefined;

  const { out, inward, down } = legs;
  const up = Math.log2(width / view.width);
  if (up > 0 && out === 0) return undefined;
  const doublings = up + out + inward + down;
  const turn = turnTo(eye, eyeOn(there, minus(toEye, way)));
  const turning = turns.turnsInSeconds * Math.sqrt(degreesOf(turn) / 180);
  // It rises as in any flight of so many doublings, and turns from where it is clear of the ground.
  const part = up > 0 ? up + Math.min(RISES_ON, out / 2) : 0;
  const rests = up > 0 ? secondsFor(part) : 0;
  const clear = up > 0 ? rests * whenComingIn(up / part) : 0;
  const waits = clear + turning * (turns.setsOffAtPercent / 100);
  const sets = up > 0 ? Math.min(waits, NEVER_RESTS * rests) : waits;
  const seconds = sets + secondsFor(doublings - part);
  const [side, line, over] = [unit(toEye), unit(way), (up + out) / doublings];
  const round = Math.min(over, (up + roundIn(degreesBetween(side, line))) / doublings);
  const planned: Planned = {
    from: {
      thing: view.chosen,
      date: view.date,
      eye,
      side,
      far: lengthOf(toEye),
      isWithGround: frame === 'ground',
    },
    ...(up > 0 && {
      rises: {
        clear: clear / seconds,
        share: up / doublings,
        width,
        rests: rests / seconds,
        part: part / doublings,
      },
    }),
    turn,
    turned: (clear + turning) / seconds,
    sets: sets / seconds,
    doublings,
    ...(out > 0 && { leaves: { round, via: halfWay(side, line, eye[1]), over } }),
  };
  const isOver = arrives.over !== undefined && {
    over: { width: arrives.over, share: (up + out + inward) / doublings },
  };
  const comes = comingTo(known, view, planned, { to, width: arrives.width, ...isOver }, { seconds, dateIn });
  return comes && { ...comes, seconds, from: view.width };
}

/** How long a flight takes on a way of so many doublings. */
function secondsFor(doublings: number): number {
  return Math.min(takes.atMostSeconds, takes.seconds + (takes.moreSeconds * doublings) / takes.doublings);
}

/**
 * The view from which the eye can turn away. That is the view itself in space. Close over a ground it is where the eye is
 * clear of that, straight up from where it is.
 */
function clearOf(known: Known, view: View, { radius }: InSpace): View | undefined {
  const picture = standOf(known, view);
  if (!picture || isDeep(picture)) return picture && view;
  const width = CLEAR_OF_GROUND * radius;
  return picture.frame === 'ground' && view.width < width ? zoomTo(known, view, width) : undefined;
}

/**
 * The same flight once another pace has set in, with a share of its time over. It goes on as it was, and comes to the side
 * from which the thing is well seen on the date to which it leads now. Nothing, where it cannot lead straight there at that
 * pace.
 */
export function straightAtPace(
  known: Known,
  flight: StraightFlight,
  view: View,
  time: number,
  dateIn: DateIn,
): StraightFlight | undefined {
  const { end, seconds, straight } = flight;
  const { comes, ...planned } = straight;
  const { leaves } = planned;
  const isOver = time > (leaves ? timeAt(planned, leaves.over) : 0);
  if (comes.over && forwardAt(planned, time) >= comes.over.share) {
    // It goes straight down already, and does so on any date.
    const { pace } = view;
    return { ...flight, end: { ...end, pace, date: dateIn({ ...end, pace }, (1 - time) * seconds) } };
  }
  const picture = isOver ? undefined : standOf(known, view);
  const [here, there] = [planned.from.thing, end.chosen].map((id) => inSpaceAt(known, id, view.date));
  if (!here || !there) return undefined;
  if (!isOver && !(picture && goesAsItDoes(here, inCommon(here.way, there.way), picture))) return undefined;
  const pose = isOver ? poseAt(known, flight, view, time, 'comes') : undefined;
  if (isOver && !pose) return undefined;
  const arrives = { to: end.chosen, width: end.width, ...(comes.over && { over: comes.over }) };
  const next = comingTo(known, view, planned, arrives, {
    seconds,
    dateIn,
    time,
    ...(pose && { from: unit(pose.toEye) }),
  });
  return next && { ...flight, ...next };
}

/** What of a straight way is settled as it sets off. The rest goes by the pace. */
type Planned = Omit<Straight, 'comes'>;

/** How wide a view is once it has come to something, and at which width before that the eye is right over it. */
interface Arrival {
  readonly width: number;
  readonly over?: number;
}

function arrivesAt(
  known: Known,
  { date, width: from }: View,
  { to, width: wide }: GoesTo,
  there: InSpace,
): Arrival {
  const { smallest } = known.release.ruler;
  const own = wide ?? (widthOfArrival(there.whole, date) || from);
  const width = Math.min(widestOn(known, to, date), Math.max(smallest, own));
  const isPlace = there.whole.length > there.way.length;
  return { width, ...(isPlace && { over: Math.max(width, OVER_PLACE * there.radius) }) };
}

/** Where the two things and the eye are as a flight sets off. The ways lead from the first thing. */
interface Setting {
  readonly here: InSpace;
  readonly there: InSpace;
  readonly way: Vector;
  readonly toEye: Vector;
}

/**
 * How many times the distance doubles on the way away from the first thing, and halves on the way to the other one and then
 * down to a place on that. Where the eye is far from the first one and that is not in the way, there is no way away from it.
 * There is nothing where no straight way leads there.
 */
function legsOf(
  { here, there, way, toEye }: Setting,
  { width, over = width }: Arrival,
): { readonly out: number; readonly inward: number; readonly down: number } | undefined {
  const [both, far, last] = [lengthOf(way), lengthOf(toEye), over / inFull()];
  const seenFrom = farFrom(there.radius, last);
  if (!(both >= FAR_OFF * seenFrom) || far <= here.radius) return undefined;
  const down = Math.log2(over / width);
  const toOther = minus(toEye, way);
  const isClear = lengthOf(toOther) > 2 * seenFrom && leadsClearOf(here.radius, toEye, toOther);
  if (CLOSE_BY * far >= both && isClear) {
    return { out: 0, inward: Math.log2(beforeEye(lengthOf(toOther), there.radius) / last), down };
  }
  if (far >= FROM_FAR * both) return undefined;
  const [first, other] = [here, there].map(({ radius }) => 2 * beforeEye(both / 2, radius)) as [
    number,
    number,
  ];
  return {
    out: Math.log2(first / asNear(beforeEye(far, here.radius), first)),
    inward: Math.log2(other / asNear(last, other)),
    down,
  };
}

/** Whether the straight way from an eye leads clear past a ball. The eye is told from its middle, and from the goal. */
function leadsClearOf(radius: number, fromBall: Vector, fromGoal: Vector): boolean {
  const ahead = unit(times(-1, fromGoal));
  const along = Math.min(lengthOf(fromGoal), Math.max(0, -dot(fromBall, ahead)));
  return lengthOf(plus(fromBall, times(along, ahead))) > CLEAR * radius;
}

/** Over how many doublings of its distance the eye comes round a thing by so many degrees. */
function roundIn(degrees: number): number {
  return Math.max(LEAST_ROUND, degrees / turns.degreesADoubling);
}

function degreesBetween(one: Vector, other: Vector): number {
  return (Math.atan2(lengthOf(cross(one, other)), dot(one, other)) * 180) / Math.PI;
}

/**
 * The direction half-way between two. Where the one is as good as opposite to the other, it is the one that is level: at
 * right angles to the first and to what is up. So the eye goes round a thing there, and not over its top.
 */
function halfWay(from: Vector, to: Vector, up: Vector): Vector {
  const sum = plus(from, to);
  if (lengthOf(sum) > OPPOSITE) return unit(sum);
  const level = cross(up, from);
  return unit(lengthOf(level) > OPPOSITE ? level : cross([up[1], up[2], up[0]], from));
}

/** Two directions count as opposite where they are so by less than a degree. */
const OPPOSITE = 0.017;

/** Whether a picture has all of its perspective, and the eye looks straight at what is in its middle. */
function isDeep({ perspective, tilt }: Stand): boolean {
  return tilt === 0 && perspective > inFull() * (1 - 1e-12);
}

/**
 * Whether a picture shows everything on the way to something where it is at the date, from what that way shares with another
 * one on. At so fast a pace that it stands still, it does not. It is asked as well of the ground that is in front.
 */
function goesAsItDoes({ way }: InSpace, shared: number, { rounds, frame }: Stand): boolean {
  const goes = (round: Orbit | Turn) => heldAt(oftenAt(round, rounds.date), rounds) === 0;
  const { turn } = way.at(-1)?.frame ?? {};
  return (
    !rounds.hour &&
    way.every(({ place }, at) => at < shared || !place || !('orbit' in place) || goes(place.orbit)) &&
    (frame !== 'ground' || !turn || goes(turn))
  );
}

/** How the time of a flight goes on: how long all of it takes, how much of that is over, and from which side it comes then. */
interface Onward {
  readonly seconds: number;
  readonly dateIn: DateIn;
  readonly time?: number;
  readonly from?: Vector;
}

/**
 * The end of a straight flight and how it comes there. Both go by the dates to which it leads. There is none where one of
 * the two things is not there all the time, or where the way from the one to the other would swing round with them.
 */
function comingTo(
  known: Known,
  view: View,
  planned: Planned,
  { to, width, over }: { readonly to: Id; readonly width: number; readonly over?: Comes['over'] },
  { seconds, dateIn, time = 0, from }: Onward,
): Pick<StraightFlight, 'end' | 'straight'> | undefined {
  const { away: _, kept: __, picked: ___, roundsBy: ____, ...bare } = view;
  const last: View = { ...bare, chosen: to, pin: { follows: 'body' }, width };
  const dateAt = (share: number) => dateIn(last, Math.max(0, share - time) * seconds);
  const until = over?.share ?? 1;
  // The eye is right over a place some time before the end.
  const [date, end] = [dateAt(timeAt(planned, until)), dateAt(1)];
  const { leaves, doublings, from: setsOff } = planned;
  const [here, there] = [setsOff.thing, to].map((id) => staysTheSame(known, id, view.date, end));
  if (!here || !there) return undefined;
  const seenFrom = farFrom(there.radius, (over?.width ?? width) / inFull());
  const ways = Array.from({ length: LOOKS + 1 }, (_, look) => {
    return wayBetween(here, there, dateAt(time + (look / LOOKS) * (1 - time)));
  });
  const [first] = ways as [Vector];
  if (!ways.every((way) => dot(way, first) > 0 && lengthOf(way) >= FAR_OFF * seenFrom)) return undefined;

  const joins = letsGoAt(planned);
  const comesFrom =
    from ??
    unit(
      leaves
        ? times(-1, wayBetween(here, there, dateAt(joins)))
        : minus(times(setsOff.far, setsOff.side), first),
    );
  const { axes } = there.fixed[Math.max(0, inCommon(here.way, there.way) - 1)] as Fixed;
  const atArrival = { ...last, date };
  const pair = sideOfArrival(known, atArrival, atArrival, { axes, from: sideOf(axes, comesFrom) });
  if (!pair) return undefined;
  const side = outOf(axes, directionOf(pair));
  // Right over a pole, which way is up would go by the way on which the eye comes there.
  if (isPole(sideOf((there.fixed.at(-1) as Fixed).axes, side))) return undefined;
  const angles = sidesOf(known, atArrival, eyeOn(there, times(seenFrom, side)));
  const picture = angles && standOf(known, { ...atArrival, angles, width: over?.width ?? width });
  if (!picture || !isRightOver(picture, there)) return undefined;
  if (!goesAsItDoes(there, inCommon(here.way, there.way), picture)) return undefined;
  const isFrom = Math.max(leaves?.over ?? 0, forwardAt(planned, time));
  const comes: Comes = {
    ...(from && { from }),
    round: Math.min(until, Math.max(isFrom, until - roundIn(degreesBetween(comesFrom, side)) / doublings)),
    via: halfWay(comesFrom, side, axisOf(there)),
    side,
    date,
    ...(picture.frame === 'ground' && { withGround: Math.max(leaves ? joins : 0, time) }),
    ...(over && { over }),
  };
  return { end: { ...last, date: end, angles }, straight: { ...planned, comes } };
}

/** Something in space that is there on both of two dates, and does not go from one phase to another between them. */
function staysTheSame(known: Known, id: Id, from: ExactDate, to: ExactDate): InSpace | undefined {
  const [now, then] = [from, to].map((date) => inSpaceAt(known, id, date));
  const isSame =
    now?.way.length === then?.way.length &&
    now?.ball?.phase === then?.ball?.phase &&
    !now?.ball?.from &&
    !then?.ball?.from;
  return now && then && isSame ? now : undefined;
}

/** Whether a picture has something right in its middle, or the ground of that, and is as deep as one in space. */
function isRightOver(picture: Stand, { way, radius }: InSpace): boolean {
  const { places, width, high } = picture;
  const middle = places[way.length - 1];
  const slip = 1e-12 * width;
  return (
    isDeep(picture) &&
    middle !== undefined &&
    lengthOf(middle) <= slip &&
    Math.abs(high - highOver(radius, width)) <= slip
  );
}
