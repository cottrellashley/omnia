import type { PageName } from '../../contract/pages.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { type Afar, type Ball, type OrbitSeen, SIGN, type Spot, type ThingSeen } from '../plan/plan.ts';
import { type BallAt, lightOf } from './balls.ts';
import { climateSeen, climateShownOn } from './climate.ts';
import { coarseOn } from './coarse.ts';
import { farAt, groundAxes, onItsOrbit, sizeAt } from './fixed.ts';
import type { BallSeen, GlobeRead, GlobesRead } from './globe.ts';
import { layersShown, pictureOn, seenAxes } from './layers.ts';
import { type BallLooked, looksOn } from './looks.ts';
import { pastIn } from './past.ts';
import { depthAt, type Extent, fromMiddle } from './perspective.ts';
import { aliveAt, goneInto, type Here, picturedOnBall } from './round.ts';
import { whirls } from './rounds.ts';
import { type Halves, inShares, isInPicture, isOrbitInPicture, isSignInPicture } from './shares.ts';
import type { Stand } from './stand.ts';
import { type Axes, eachInto, into } from './vectors.ts';
import {
  comesOut,
  GROUND_JOIN,
  goneFrom,
  inFull,
  sizeOf,
  softly,
  strengthOfOrbit,
  widthThatShows,
} from './widths.ts';

/* What a plan says of the things in the picture, and of the orbits that they go round on. */

/** A body is drawn as a ball from this radius on, in shares of the width at it: a disc of 2 pixels in a picture 720 high. */
const BALL = 1 / 720;

/** So many things are in detail at once at most. */
const IN_DETAIL = 2;

/**
 * The balls in a picture that the view is so close to that anything on them is drawn from tiles: first those with their
 * maps, and then those with nothing but the picture of their ground, each from the middle outward. One that lies wholly
 * behind the ground in front is none of them.
 */
export function ballsCloseBy(
  things: readonly Here[],
  stand: Stand,
  date: ExactDate,
  halves: Halves,
): readonly BallSeen[] {
  const { width, perspective } = stand;
  const ground = lowestOfGround(things, stand, halves);
  const close = things.flatMap((here): BallSeen[] => {
    const gone = goneInto(here);
    const pictured = picturedOnBall(here) * cameOver(here, stand, date);
    // An eye that is inside a ball sees nothing of its ground.
    if (!here.ball || gone + pictured === 0 || here.shown === 0 || here.width <= 0) return [];
    const [at, radius] = [inShares(here.at, width), here.ball.radius / width];
    if (!isInPicture(at, radius, halves, perspective) || frontOf(at, radius) < ground) return [];
    const axes = seenAxes(groundAxesSeen(here, stand));
    const [wide, metre] = [here.width / width, 1 / width];
    return [{ outside: here.outside, axes, at, radius, perspective, wide, metre, gone, pictured }];
  });
  const extent = { width: 1, perspective };
  close.sort((a, b) => fromMiddle(extent, a.at) - fromMiddle(extent, b.at));
  return [...close.filter(({ gone }) => gone > 0), ...close.filter(({ gone }) => gone === 0)].slice(
    0,
    IN_DETAIL,
  );
}

/**
 * How much there is at a date of the picture of a ball's ground. One that begins or ends while the ball stays comes and
 * goes softly while time runs.
 */
function cameOver({ outside }: Here, { rounds }: Stand, date: ExactDate): number {
  const map = pictureOn(outside, date);
  if (!map) return 0;
  if (!map.life) return 1;
  // A dated entrance already applies to both the parent and the tiles in comeIn.
  // Fading the tiles again at speed would expose the coarse map on pressing Play.
  if (map.picture?.takes) return map.life.end ? aliveAt({ end: map.life.end }, rounds) : 1;
  return aliveAt(map.life, rounds);
}

/**
 * How deep the ground in front lies at most, where one ball covers the whole picture up to its corners. Whatever lies
 * further from the eye than that is not seen. Where no ball covers the picture, there is no such depth.
 */
function lowestOfGround(things: readonly Here[], extent: Extent, [aside, up]: Halves): number {
  const { width } = extent;
  const corners = [aside, -aside].flatMap((right) => [up, -up].map((above) => [right, above] as const));
  const depths = things.flatMap(({ ball, at, out, shown }): number[] => {
    // What is still coming out, or goes clear, hides nothing.
    if (!ball || out * shown < 1) return [];
    const found = corners.flatMap((corner) => depthAt(extent, corner, at, ball.radius) ?? []);
    // No place on a ball is nearer than its front. Close to the ground, what is rounded off would say that one is.
    const front = frontOf(inShares(at, width), ball.radius / width);
    return found.length === corners.length ? [Math.min(front, ...found.map((deep) => deep / width))] : [];
  });
  return Math.max(Number.NEGATIVE_INFINITY, ...depths);
}

/** How deep the front of a ball lies. No place on it is nearer to the eye than that. */
function frontOf([, , toward]: Spot, radius: number): number {
  return toward + radius;
}

/** The balls in a picture that are large enough to show anything of their ground. */
export function ballsThatShow(
  things: readonly Here[],
  { width, perspective }: Stand,
  halves: Halves,
): readonly BallHere[] {
  return things.flatMap((here) => {
    const { ball, out, shown } = here;
    if (!ball || drawnAs(here) !== 'ball' || out * shown === 0) return [];
    if (!isInPicture(inShares(here.at, width), ball.radius / width, halves, perspective)) return [];
    return [{ ...here, ball }];
  });
}

/** A ball that is there at the date. */
interface BallHere extends Here {
  readonly ball: BallAt;
}

/** Those of them that have a coarse look, as far as their parents hold them. */
export function ballsWithLooks(balls: readonly BallHere[]): readonly BallLooked[] {
  return balls.flatMap((here) => (here.held ? [{ ...here.held, hasTiles: goneInto(here) === 1 }] : []));
}

/** The pages with the climates that they show. */
export function climatesAsked(balls: readonly BallHere[], view: View): readonly PageName[] {
  return [...new Set(balls.flatMap(({ outside }) => climateShownOn(outside, view) ?? []))];
}

/** The things in the picture. */
export function thingsSeen(
  known: Known,
  things: readonly Here[],
  stand: Stand,
  view: View,
  halves: Halves,
  { globes }: GlobesRead,
): readonly ThingSeen[] {
  const { width, perspective } = stand;
  const { date } = view;
  const past = pastIn(things);
  return things.flatMap((here): ThingSeen[] => {
    const { outside, ball, opened = 0 } = here;
    const marks = view.marks.flatMap(({ thing, style }) => (thing === outside.id ? [style] : []));
    const at = inShares(here.at, width);
    const radius = (ball?.radius ?? sizeAt(outside, date)) / width;
    const tiled = globes.get(outside.id);
    const drawn = tiled ? 'globe' : drawnAs(here);
    // What the picture lies in is all round the eye, so it never stands in the way. Its sign can.
    const shown = drawn === 'contents' ? 1 : here.shown;
    // Whatever somebody has picked or marked keeps its mark, and so does all that lies on the way.
    const stays = outside.id === view.picked || marks.length > 0 ? 1 : opened;
    const left = drawn === 'mark' ? here.alive * (1 - (1 - stays) * past(outside.parent)) : 1;
    const strength = here.out * shown * left;
    if (strength === 0) return [];
    const sign = signOf(here, drawn) * (drawn === 'contents' ? here.shown : 1);
    const isSeen =
      (drawn !== 'mark' && isInPicture(at, radius, halves, perspective)) ||
      (sign > 0 && isSignInPicture(at, halves, perspective));
    if (!isSeen) return [];
    const isBall = ball && (drawn === 'globe' || drawn === 'ball');
    return [
      {
        thing: outside.id,
        drawn,
        at,
        radius,
        strength,
        sign,
        ...overGround(here, stand),
        rank: outside.rank,
        ...(isBall && { ball: ballSeen(known, here, ball, stand, view, tiled) }),
        ...(ball && !isBall && { afar: fromAfar(here, ball, date) }),
        marks,
      },
    ];
  });
}

/**
 * How far over the ground that it lies on the sign of a thing is drawn. Whatever comes before all of that ground, as a moon
 * does, still hides it.
 */
function overGround(
  { outside: { place } }: Here,
  { ground, perspective, width }: Stand,
): Pick<ThingSeen, 'over'> {
  if (!ground || perspective > 0 || !place || !('ground' in place)) return {};
  return { over: (HIGHEST * ground.ball.radius) / width };
}

/** Nothing that stands on a ball is higher than this share of its radius. */
export const HIGHEST = 1e-3;

/** The axes of the ground of a body. Those of the ground under the subject are known already. */
function groundAxesSeen({ outside, fixed }: Here, { eye, ground, rounds }: Stand): Axes {
  return ground?.body.id === outside.id ? ground.axes : eachInto(eye, groundAxes(outside, fixed, rounds));
}

function drawnAs({ outside, ball, along, width }: Here): 'ball' | 'mark' | 'contents' {
  if (ball) return ball.radius >= BALL * width ? 'ball' : 'mark';
  return along && width < GROUND_JOIN * sizeOf(outside) ? 'contents' : 'mark';
}

/**
 * How strong the sign of a thing is still drawn beside what it is drawn as.
 *
 * A town needs none once the whole picture lies in it. In space nothing else would show that a thing is there, so a sign
 * stays until what lies in the thing has come out of it.
 */
function signOf({ outside, opened = 0, ball, width }: Here, drawn: ThingSeen['drawn']): number {
  if (ball) return drawn === 'mark' || ball.radius < SIGN * width ? 1 : 0;
  const [{ place }, size] = [outside, sizeOf(outside)];
  if (place && 'ground' in place) {
    const filled = widthThatShows(size);
    return 1 - softly(goneFrom(filled, filled / 2, width));
  }
  return drawn === 'contents' ? 1 - opened * comesOut(size, width) : 1;
}

/**
 * A body as its parent holds it. The coarse looks of its ground are left out where tiles cover the whole of it, and the
 * crossing from the ball to the globe is over.
 */
function ballSeen(
  known: Known,
  here: Here,
  ball: BallAt,
  stand: Stand,
  view: View,
  tiled: GlobeRead | undefined,
): Ball {
  const { outside, held } = here;
  const { material, state } = ball.phase;
  // Places on its ground are counted on a round ball. So it becomes one as the view flattens, when its edge is out of sight.
  const flat = ball.flat * Math.min(1, stand.perspective / inFull());
  const axes = tiled?.globe.axes ?? seenAxes(groundAxesSeen(here, stand));
  const isCovered = tiled?.isWhole === true && tiled.globe.gone === 1;
  const layers = held && isCovered ? [] : layersShown({ outside, axes }, view);
  const looks = layers.length === 0 ? [] : held && looksOn(known, held, layers, view);
  const page = climateShownOn(outside, view);
  const climate = page === undefined ? undefined : climateSeen(known, page, view.date);
  const { coarse } = coarseOn(here, view.date);
  return {
    ...fromAfar(here, ball, view.date),
    material,
    ...(state !== undefined && { state }),
    axes,
    ...(flat > 0 && { flat }),
    areLooksHeld: looks !== undefined,
    layers: looks ?? [],
    ...(climate && { climate }),
    ...(coarse && { coarse }),
  };
}

/** What a ball shows of itself however far off it is. */
function fromAfar(here: Here, ball: BallAt, date: ExactDate): Afar {
  const { phase, from, share: gone } = ball;
  const { look } = phase;
  const light = lightOf(ball);
  const { tone } = coarseOn(here, date);
  return {
    look,
    ...(from && from.look !== look && { from: { look: from.look, gone } }),
    ...(light && { light }),
    ...(tone && { tone }),
  };
}

/**
 * The orbits in the picture that things go round on, where a recipe asks for their lines. Whatever goes round too fast to
 * be followed becomes the line of its orbit, whether a recipe asks for that or not.
 */
export function orbitsSeen(
  things: readonly Here[],
  { eye, width, perspective, rounds }: Stand,
  { date }: View,
  halves: Halves,
): readonly OrbitSeen[] {
  return things.flatMap((here): OrbitSeen[] => {
    const { outside, fixed, ball, at: spot, share, whirl, alive, widthRound } = here;
    const { id: of, life, place, track } = outside;
    if (!place || !('orbit' in place)) return [];
    const isAsked = track !== undefined && isThere(date, track.life ?? life);
    const far = farAt(outside, fixed, date);
    const strength = share * alive * (isAsked ? 1 : whirl) * strengthOfOrbit(far, widthRound, width);
    if (strength === 0) return [];
    const on = onItsOrbit(outside, fixed, rounds);
    if (!on) return [];
    const [out, along] = [on.out, on.along].map((way) => inShares(into(eye, way), width)) as [Spot, Spot];
    const at = inShares(spot, width);
    if (!isOrbitInPicture(at, out, along, halves, perspective)) return [];
    const afar = ball && { afar: fromAfar(here, ball, date) };
    const even = whirls(place.orbit, rounds);
    const look = track?.look ?? RING;
    return [{ of, look, ...afar, at, out, along, strength, ...(even > 0 && { even }) }];
  });
}

/** The look of a ring that no recipe has asked for. */
const RING = 'orbit';
