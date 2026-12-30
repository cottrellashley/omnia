import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import { isThere, type Life } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { type BallAt, ballAt } from './balls.ts';
import { type Fixed, farAt, fixedIn, fromParent } from './fixed.ts';
import type { HeldBall } from './looks.ts';
import { placeOnGround } from './over.ts';
import { eyeOverPlace, inTheWay, widthAt } from './perspective.ts';
import { spotOn } from './places.ts';
import { byAll, goneIntoRing, type Rounds } from './rounds.ts';
import { type GroundSeen, groundSeen, type Stand, seenIn } from './stand.ts';
import { groundUnder } from './tree.ts';
import { into, NO_WAY, plus, type Vector } from './vectors.ts';
import { type Along, staysInSight } from './ways.ts';
import {
  apartFrom,
  cameOut,
  crossedInto,
  flatWith,
  fromAbove,
  lightComesOut,
  picturedOn,
  shownInFront,
  softly,
} from './widths.ts';

/* What is there in a picture: everything on the ways that it is planned along, and everything beside them. */

/** A thing that is there at the date. Nobody has asked yet whether the picture shows it. */
export interface Here {
  readonly outside: Outside;
  readonly fixed: Fixed;
  /** Where its middle is seen, in metres from the middle of the picture. */
  readonly at: Vector;
  /** How wide the view is at it, or at the body on whose ground it lies. What it shows of itself goes by that. */
  readonly width: number;
  /** How wide the view is at what it lies in. How far it has come out of the mark of that goes by this. */
  readonly widthRound: number;
  /** The ball that it is at the date. */
  readonly ball?: BallAt;
  /** How much still shows of all that lies in its parent: more than 0, and up to 1. */
  readonly share: number;
  /**
   * How far it has come out of the mark of its parent, by that share: more than 0, and up to 1. What lies on a ground
   * fades as well before it goes behind the edge of the globe.
   */
  readonly out: number;
  /**
   * How much of it still shows where it stands in front of the middle of the picture or in the way of the eye, from 0 up
   * to 1. What lies on a ground goes clear with the body.
   */
  readonly shown: number;
  /** How far it has become its ring, because it goes round too fast: from 0 up to 1. */
  readonly whirl: number;
  /**
   * How much there is of its mark, its line and its light where it begins or ends while time runs, from 0 up to 1. As far as
   * it lies on the way to what a view is about, it is there in full from its first tick to its last. So is any ball that
   * shows its size.
   */
  readonly alive: number;
  /** The way that it lies on. Of a thing beside the ways, nobody knows what lies in it. */
  readonly along?: Along;
  /** How much shows of all that lies in it, where it lies on a way: more than 0, and up to 1. */
  readonly opened?: number;
  /** The record that its parent holds of it, and the page that this is on. */
  readonly held?: HeldBall;
}

/** The page that holds all that lies in a thing on a way. */
export interface PageInside {
  readonly page: PageName;
  readonly along: Along;
  /** How deep on that way the thing lies. */
  readonly depth: number;
  readonly isHeld: boolean;
}

export interface Round {
  /** From the top of the tree down, along one way after the other. */
  readonly things: readonly Here[];
  /**
   * The balls in space with how far their light has come out, also while their marks have not. A sun is a star among the
   * stars, from much further away than any of its planets is seen. A moon is a faint point close to its planet.
   */
  readonly lights: readonly Here[];
  /** The pages that the picture asks for. What lies in a thing is not asked for while the thing itself is not seen yet. */
  readonly pages: readonly PageInside[];
}

export function roundOf(known: Known, ways: readonly [Along, ...Along[]], view: View): Round {
  const { date } = view;
  const [{ stand: picture }] = ways;
  const { rounds } = picture;
  const things: Here[] = [];
  const lights: Here[] = [];
  const pages: PageInside[] = [];
  /** What lies on a way is read as it stands there, also where another page speaks of it as well. */
  const onWayOf = thingsOn(ways);
  const onWays = [...onWayOf.values()];
  const stays = staysInSight(known, view, picture);
  const flat = flatWith(picture.perspective);
  /** What the picture shows of something in space whose middle is seen at some place. */
  const inSpace = ({ id }: Outside, at: Vector, ball: BallAt | undefined): Seen => {
    const isClear = ball ? inTheWay(picture, at, ball.radius) : 0;
    const shows = shownInFront(at[2], picture.width, flat) * (1 - isClear);
    return {
      width: widthAt(picture, at, ball?.radius ?? 0),
      shown: Math.max(stays.get(id) ?? 0, shows),
    };
  };
  /** The same for each of those on a way that has come out of the mark of what it lies in. */
  const seenOf = new Map<Id, Seen>();
  const { subject, fixed } = picture;
  const [root] = subject.way;
  if (root && isThere(date, root.life)) {
    const at = seenIn(picture, 0) ?? NO_WAY;
    const ball = ballAt(root, date);
    const seen = inSpace(root, at, ball);
    const along = { along: ways[0], opened: 1 };
    const lies = { outside: root, fixed: fixed[0] as Fixed, at, widthRound: seen.width, ...along };
    const here = { ...lies, ...seen, share: 1, out: 1, whirl: 0, alive: 1, ...(ball && { ball }) };
    things.push(here);
    if (ball) lights.push(here);
    seenOf.set(root.id, seen);
  }
  for (const along of ways) {
    const { stand } = along;
    for (const [depth, parent] of stand.subject.way.entries()) {
      const { along: first, opened: share = 0 } = onWayOf.get(parent.id) ?? {};
      if (first !== along) continue;
      const round = seenOf.get(parent.id);
      // Where a thing is not there, neither is anything in it.
      if (round === undefined) break;
      const { inside: page } = parent;
      const children = page === undefined ? undefined : known.children(page);
      if (page !== undefined) pages.push({ page, along, depth, isHeld: children !== undefined });
      const spot = spotsIn(stand, depth, date);
      // What lies on a way is known, even while the page with all that lies beside it is not here.
      for (const child of children ?? onWays.filter(({ outside }) => outside.parent === parent.id)) {
        const onWay = onWayOf.get(child.outside.id);
        const { outside } = onWay ?? child;
        const further = onWay?.along;
        if (!isThere(date, outside.life)) continue;
        const lies = fixedIn(stand.fixed[depth], outside, parent);
        const far = farAt(outside, lies, date);
        const meant = meantBy(further);
        const out = share * cameOut(parent, outside, far, round.width, meant);
        const lit = share * litOf(outside, apartFrom(parent, outside, far), round.width);
        if (out === 0 && lit === 0) continue;
        const spotted = spot(outside, lies, further === along);
        const ball = ballAt(outside, date);
        const own = spotted && spotted.high === undefined ? inSpace(outside, spotted.at, ball) : round;
        // What has neither a place nor a ball of its own lies in the middle of its parent, so the view is as wide at it.
        const seen = outside.place || ball ? own : { ...own, width: round.width };
        const { place } = outside;
        const whirl = place && 'orbit' in place ? goneIntoRing(outside.id, place.orbit, rounds) : 0;
        if (further && out > 0) seenOf.set(outside.id, seen);
        if (!spotted) continue;
        const { at, high } = spotted;
        const held = page !== undefined && 'looks' in child && { held: { child, page } };
        const here = {
          outside,
          fixed: lies,
          at,
          ...seen,
          shown: seen.shown * (1 - whirl),
          whirl,
          alive: 1 - (1 - meant) * (1 - aliveAt(outside.life, rounds)),
          widthRound: round.width,
          ...(ball && { ball }),
          share,
          out: high === undefined ? out : out * fromAbove(high),
          ...(onWay && { along: onWay.along, opened: onWay.opened }),
          ...held,
        };
        if (out > 0) things.push(here);
        if (ball && high === undefined && lit > 0) lights.push({ ...here, out: lit });
      }
    }
  }
  return { things, lights, pages };
}

/** Something that lies on a way, the first way that leads to it, and how much shows of what lies in it. */
interface OnWay {
  readonly outside: Outside;
  readonly along: Along;
  readonly opened: number;
}

/** Everything that some ways lead to. Where two lead to one thing, it opens as far as either of them says. */
function thingsOn(ways: readonly Along[]): ReadonlyMap<Id, OnWay> {
  const things = new Map<Id, OnWay>();
  for (const along of ways) {
    for (const outside of along.stand.subject.way.slice(along.from)) {
      const { opened = 0, ...first } = things.get(outside.id) ?? { outside, along };
      things.set(outside.id, { ...first, opened: Math.max(opened, along.share) });
    }
  }
  return things;
}

/**
 * How much something counts as lying on the way to what a view is about. A place that has only opened because the middle of
 * the picture lies in it does not, so it comes out no sooner than the others of its size.
 */
function meantBy(along: Along | undefined): number {
  return !along || along.isUnder ? 0 : along.share;
}

/**
 * How much there is of a thing that begins or ends while time runs, from 0 up to 1. It comes over the first half a second of
 * watching, and goes over the last. So many things that begin or end one after another do not flicker, and one that is
 * over in a moment leaves next to no trace. At rest it is there in full, from its first tick to its last. While another pace
 * comes in, it is there by both, and by each of them for its share. A map from above and a piece of ground with dates of
 * their own go by this as well. Leave out a boundary when a recipe already specifies its transition.
 */
export function aliveAt({ start, end }: Partial<Life>, rounds: Rounds): number {
  return byAll(rounds, (pace) => {
    const aSecond = Math.abs(inSeconds(pace));
    if (aSecond === 0) return 1;
    const since = start ? inSeconds(spanBetween(start.date, rounds.date)) : Number.POSITIVE_INFINITY;
    const left = end ? inSeconds(spanBetween(rounds.date, end.date)) : Number.POSITIVE_INFINITY;
    return softly(Math.min(1, Math.min(since, left) / aSecond / COMES_AND_GOES));
  });
}

/** So many seconds of watching the mark of a thing takes to come, and to go. */
const COMES_AND_GOES = limits.fastTime.comesAndGoes.seconds;

/** How far the light of a thing has come out, from 0 up to 1. What gives light at any date is seen from anywhere. */
function litOf({ body }: Outside, apart: number, width: number): number {
  if (!body) return 0;
  return body.phases.some(({ light }) => light) ? 1 : lightComesOut(apart, width);
}

/** What a picture shows of a thing: how wide the view is at it, and how much of it still shows where it stands. */
type Seen = Pick<Here, 'width' | 'shown'>;

/**
 * How far the crossing into a thing has gone. It goes with the width, and back again as what a click has kept wears off.
 * Beside the ways there is none, because nobody knows what lies there.
 */
export function goneInto({ outside, opened = 0, width }: Here): number {
  return opened === 0 ? 0 : opened * crossedInto(outside, width);
}

/** How far the picture of its ground has come out on a ball, in the same way. */
export function picturedOnBall({ outside, opened = 0, width }: Here): number {
  return opened === 0 ? 0 : opened * picturedOn(outside, width);
}

/** Where a thing is seen, and the sine of how high the eye stands over the ground that it lies on. In space there is none. */
interface SpotSeen {
  readonly at: Vector;
  readonly high?: number;
}

type SpotOf = (thing: Outside, fixed: Fixed, isNext: boolean) => SpotSeen | undefined;

/** Says where the things in one thing on a way are seen. What lies on the far side of a globe is not. */
function spotsIn(stand: Stand, depth: number, date: ExactDate): SpotOf {
  const own = placeOnGround(stand.subject.way.slice(0, depth + 1));
  let ground: GroundSeen | undefined;
  return (thing, fixed, isNext) => {
    const { place } = thing;
    const onGround = place ? 'ground' in place && place : own;
    if (onGround) {
      ground ??= groundAt(stand, depth, date);
      const spot = ground && spotOn(ground, onGround, date);
      const high = spot ? eyeOverPlace(stand, spot) : 0;
      return spot && high > 0 ? { at: spot.at, high } : undefined;
    }
    const exact = isNext ? seenIn(stand, depth + 1) : undefined;
    const beside = () => {
      return plus(seenIn(stand, depth) ?? NO_WAY, into(stand.eye, fromParent(thing, fixed, stand.rounds)));
    };
    return { at: exact ?? beside() };
  };
}

/** The ground that lies under what is in a thing on the way: that of the subject, or that of a body further up. */
function groundAt(stand: Stand, depth: number, date: ExactDate): GroundSeen | undefined {
  const { subject, fixed, rounds, eye, ground, width } = stand;
  if (ground && depth >= ground.depth) return ground;
  const at = seenIn(stand, depth);
  const under = groundUnder(subject.way.slice(0, depth + 1), date);
  return under && at && groundSeen(under, fixed, at, eye, rounds, width);
}

/** Where the middle of what a picture is about is seen. It is nowhere while the ground that it lies on is not there. */
export function middleOfSubject(stand: Stand, date: ExactDate): Vector | undefined {
  const { subject, places, ground } = stand;
  const place = placeOnGround(subject.way);
  return place && ground ? spotOn(ground, place, date).at : seenIn(stand, places.length - 1);
}
