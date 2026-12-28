import { isThere } from '../../contract/time/life.ts';
import type { View } from '../../contract/view.ts';
import type { Known } from '../plan/known.ts';
import { type Afar, type Ball, type OrbitSeen, SIGN, type Spot, type ThingSeen } from '../plan/plan.ts';
import { type BallAt, lightOf } from './balls.ts';
import { groundAxes, onCircle, sizeAt } from './fixed.ts';
import type { BallSeen, GlobeRead, GlobesRead } from './globe.ts';
import { layersShown, seenAxes } from './layers.ts';
import { type BallLooked, looksOn } from './looks.ts';
import { goneInto, type Here } from './round.ts';
import { fromMiddle, type Halves, inShares, isInPicture } from './shares.ts';
import type { Stand } from './stand.ts';
import { type Axes, eachInto, into } from './vectors.ts';
import { comesOut, GROUND_JOIN, sizeOf, strengthOfOrbit } from './widths.ts';

/* What a plan says of the things in the picture, and of the circles that they go round on. */

/** A body is drawn as a ball from this radius on, in shares of the width: a disc of 2 pixels in a picture 720 high. */
const BALL = 1 / 720;

/** So many things are in detail at once at most. */
const IN_DETAIL = 2;

/**
 * The balls in a picture that the view is so close to that their maps are drawn from tiles, from its middle outward. One
 * that lies wholly behind the ground in front is none of them.
 */
export function ballsCloseBy(
  things: readonly Here[],
  stand: Stand,
  view: View,
  halves: Halves,
): readonly BallSeen[] {
  const { width } = view;
  const ground = lowestOfGround(things, width, halves);
  const close = things.flatMap((here): BallSeen[] => {
    const gone = goneInto(here, width);
    if (!here.ball || gone === 0 || here.shown === 0) return [];
    const [at, radius] = [inShares(here.at, width), here.ball.radius / width];
    if (!isInPicture(at, radius, halves) || at[2] + radius < ground) return [];
    return [{ outside: here.outside, axes: seenAxes(groundAxesSeen(here, stand, view)), at, radius, gone }];
  });
  return close.sort((a, b) => fromMiddle(a.at) - fromMiddle(b.at)).slice(0, IN_DETAIL);
}

/**
 * How deep the ground in front lies at most, where one ball covers the whole picture up to its corners. Whatever lies
 * further from the eye than that is not seen. Where no ball covers the picture, there is no such depth.
 */
function lowestOfGround(things: readonly Here[], width: number, [aside, up]: Halves): number {
  const depths = things.flatMap(({ ball, at, out, shown }): number[] => {
    // What is still coming out, or goes clear, hides nothing.
    if (!ball || out * shown < 1) return [];
    const [[right, above, toward], radius] = [inShares(at, width), ball.radius / width];
    const corner = Math.hypot(Math.abs(right) + aside, Math.abs(above) + up);
    return corner < radius ? [toward + Math.sqrt(radius * radius - corner * corner)] : [];
  });
  return Math.max(Number.NEGATIVE_INFINITY, ...depths);
}

/** The balls in a picture that are large enough for a coarse look, as far as their parents hold them. */
export function ballsWithLooks(
  things: readonly Here[],
  { width }: View,
  halves: Halves,
): readonly BallLooked[] {
  return things.flatMap((here) => {
    const { ball, held, out, shown } = here;
    if (!held || !ball || drawnAs(here, width) !== 'ball' || out * shown === 0) return [];
    if (!isInPicture(inShares(here.at, width), ball.radius / width, halves)) return [];
    return [{ ...held, hasTiles: goneInto(here, width) === 1 }];
  });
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
  const { width, date } = view;
  return things.flatMap((here): ThingSeen[] => {
    const { outside, ball } = here;
    const at = inShares(here.at, width);
    const radius = (ball?.radius ?? sizeAt(outside, date)) / width;
    const tiled = globes.get(outside.id);
    const drawn = tiled ? 'globe' : drawnAs(here, width);
    // What the picture lies in is all round the eye, so it never stands in the way. Its sign can.
    const strength = here.out * (drawn === 'contents' ? 1 : here.shown);
    const sign = signOf(here, drawn, radius, width) * (drawn === 'contents' ? here.shown : 1);
    const reaches = drawn === 'mark' ? SIGN : Math.max(radius, sign > 0 ? SIGN : 0);
    if (strength === 0 || !isInPicture(at, reaches, halves)) return [];
    const isBall = ball && (drawn === 'globe' || drawn === 'ball');
    return [
      {
        thing: outside.id,
        drawn,
        at,
        radius,
        strength,
        sign,
        rank: outside.rank,
        ...(isBall && { ball: ballSeen(known, here, ball, stand, view, tiled) }),
        ...(ball && !isBall && { afar: fromAfar(ball) }),
        marks: view.marks.flatMap(({ thing, style }) => (thing === outside.id ? [style] : [])),
      },
    ];
  });
}

/** The axes of the ground of a body. Those of the ground under the subject are known already. */
function groundAxesSeen({ outside, fixed }: Here, { eye, ground }: Stand, { date }: View): Axes {
  return ground?.body.id === outside.id ? ground.axes : eachInto(eye, groundAxes(outside, fixed, date));
}

function drawnAs({ outside, ball, along }: Here, width: number): 'ball' | 'mark' | 'contents' {
  if (ball) return ball.radius >= BALL * width ? 'ball' : 'mark';
  return along && width < GROUND_JOIN * sizeOf(outside) ? 'contents' : 'mark';
}

/** How strong the sign of a thing is still drawn beside what it is drawn as. */
function signOf({ outside, along }: Here, drawn: ThingSeen['drawn'], radius: number, width: number): number {
  if (drawn === 'mark') return 1;
  if (drawn === 'contents') return 1 - (along?.share ?? 0) * comesOut(sizeOf(outside), width);
  return radius < SIGN ? 1 : 0;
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
  const axes = tiled?.globe.axes ?? seenAxes(groundAxesSeen(here, stand, view));
  const isCovered = tiled?.isWhole === true && tiled.globe.gone === 1;
  const layers = held && isCovered ? [] : layersShown({ outside, axes }, view);
  const looks = layers.length === 0 ? [] : held && looksOn(known, held, layers, view);
  return {
    ...fromAfar(ball),
    material,
    ...(state !== undefined && { state }),
    axes,
    areLooksHeld: looks !== undefined,
    layers: looks ?? [],
  };
}

/** What a ball shows of itself however far off it is. */
function fromAfar(ball: BallAt): Afar {
  const { phase, from, share: gone } = ball;
  const { look } = phase;
  const light = lightOf(ball);
  return {
    look,
    ...(from && from.look !== look && { from: { look: from.look, gone } }),
    ...(light && { light }),
  };
}

/** The circles in the picture that things go round on, where a recipe asks for their lines. */
export function orbitsSeen(
  things: readonly Here[],
  { eye }: Stand,
  { width, date }: View,
  halves: Halves,
): readonly OrbitSeen[] {
  return things.flatMap(({ outside, fixed, ball, at: spot, share }): OrbitSeen[] => {
    const { track } = outside;
    const strength = track ? share * strengthOfOrbit(fixed.distance, width) : 0;
    if (!track || strength === 0 || !isThere(date, track.life ?? outside.life)) return [];
    const [out, along] = onCircle(outside, fixed, date).map((way) => inShares(into(eye, way), width)) as [
      Spot,
      Spot,
    ];
    const at = inShares(spot, width);
    if (!isCircleInPicture(at, out, along, halves)) return [];
    const afar = ball && { afar: fromAfar(ball) };
    return [{ of: outside.id, look: track.look, ...afar, at, out, along, strength }];
  });
}

/** Whether a picture shows any part of the box round a circle, which the eye sees as an ellipse. */
function isCircleInPicture(at: Spot, out: Spot, along: Spot, halves: Halves): boolean {
  return ([0, 1] as const).every((way) => {
    return Math.abs(at[way] - out[way]) - Math.hypot(out[way], along[way]) <= halves[way];
  });
}
