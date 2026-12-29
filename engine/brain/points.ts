import { dot } from '../../contract/directions.ts';
import type { Light } from '../../contract/parts.ts';
import type { Lamp, PointSeen } from '../plan/plan.ts';
import { NO_LAMP } from '../plan/space.ts';
import { type BallAt, lightOf } from './balls.ts';
import type { Extent } from './perspective.ts';
import type { Here, Round } from './round.ts';
import { evened } from './rounds.ts';
import { type Halves, inShares, isInPicture } from './shares.ts';
import type { Stand } from './stand.ts';
import { into, lengthOf, minus, type Vector } from './vectors.ts';
import { GROUND_JOIN, goneFrom, softly } from './widths.ts';

/*
 * Bodies as points of light. A star among stars, or a planet from as far away as another one, is too small to show a
 * disc. It is seen all the same, by the light that it gives or throws back.
 */

type BallHere = Here & { readonly ball: BallAt };

type Seen = Pick<Round, 'things' | 'lights'>;

function ballsIn(here: readonly Here[]): readonly BallHere[] {
  return here.filter((one): one is BallHere => one.ball !== undefined && one.out * one.shown > 0);
}

/** A body in the light of another throws so much of it back as a white disc of the same size would. */
const THROWN_BACK = 0.3;

/** While a picture narrows from the first of these to the second, in radii of a body that gives no light, its point goes. */
const [AS_POINT, AS_BALL] = [720, 240];

/** What is fainter than this leaves no trace in a picture: it is the light of the first step above black on a screen. */
const NO_TRACE = 1 / 3300;

/** So far beside a picture a lamp may lie, in widths, and its glare still reach in. */
const GLARES = 0.3;
const SHINES = 0.02;

/** Every body that shows as a point, and what a lamp would give that is seen as bright. */
export function pointsIn(
  seen: Seen,
  lamps: readonly Lamp[],
  { width, perspective }: Extent,
  exposure: number,
  halves: Halves,
): readonly PointSeen[] {
  if (exposure === 0) return [];
  return ballsIn(seen.lights).flatMap(({ outside, ball, at: place, out, shown, alive }): PointSeen[] => {
    const at = inShares(place, width);
    const away = 1 - perspective * at[2];
    if (away <= 0) return [];
    const [radius, light] = [ball.radius / width, lightOf(ball)];
    const wide = radius + (light ? GLARES : SHINES) * away;
    if (!isInPicture(at, wide, halves, perspective)) return [];
    // How far it has gone over from its point to its ball. A lamp keeps its point, because of the glare round it.
    const gone = light ? 0 : softly(goneFrom(AS_POINT, AS_BALL, away / radius));
    if (gone === 1) return [];
    const eye: Vector = [0, 0, 1 / perspective];
    const gives = light ?? thrownBack(outside.id, at, radius, eye, lamps);
    if (!gives) return [];
    const far = width * lengthOf(minus(eye, at));
    const full = (exposure * gives.watts) / (4 * Math.PI * far ** 2);
    const bright = light ? full : Math.min(full, NO_LAMP);
    const strength = lightOut(out * shown * alive * (1 - gone));
    if (bright * strength <= NO_TRACE) return [];
    return [{ of: outside.id, at, radius, ...gives, isLamp: light !== undefined, strength }];
  });
}

/**
 * Which part of its light a point shows that has come out so far, from 0 to 1. An eye tells dark tones apart more finely
 * than bright ones, nearly as their roots lie, and so does a screen. So the root of the light grows evenly. A share that
 * begins and ends without a jerk is undone for that, or a bright point would be there in full after a few pictures.
 */
function lightOut(share: number): number {
  const evenly = 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, share)) / 3);
  return evenly ** AS_SEEN;
}
const AS_SEEN = 2.2;

/** What a body throws back toward the eye of the light of the lamp that is the brightest there. */
function thrownBack(
  of: string,
  at: Vector,
  radius: number,
  eye: Vector,
  lamps: readonly Lamp[],
): Light | undefined {
  const all = lamps.flatMap((lamp) => {
    if (lamp.thing === of) return [];
    const far = Math.max(lengthOf(minus(lamp.at, at)), lamp.radius);
    const turned = Math.acos(facing(at, lamp.at, eye));
    // How much of an evenly rough ball the eye sees lit, against one that is lit from right behind the eye.
    const lit = (Math.sin(turned) + (Math.PI - turned) * Math.cos(turned)) / Math.PI;
    return [{ watts: lamp.watts * THROWN_BACK * (radius / far) ** 2 * lit, kelvin: lamp.kelvin }];
  });
  return all.reduce<Light | undefined>((a, b) => (a && a.watts > b.watts ? a : b), undefined);
}

/** Those of the small discs that the picture shows any part of, or of the glare round them. */
export function discsIn(
  discs: readonly PointSeen[],
  { perspective }: Extent,
  halves: Halves,
): readonly PointSeen[] {
  return discs.filter(({ at, radius, strength }) => {
    const away = 1 - perspective * at[2];
    return strength > 0 && away > 0 && isInPicture(at, radius + SHINES * away, halves, perspective);
  });
}

/** The exposure at which the brightest lamp of a picture without any swarm looks like a bright star, or 0 without one. */
export function byBrightest({ lights }: Seen, { width, perspective }: Extent): number {
  const eye: Vector = [0, 0, width / perspective];
  const brightest = ballsIn(lights).reduce((most, { ball, at }) => {
    const light = lightOf(ball);
    return light ? Math.max(most, light.watts / (4 * Math.PI * lengthOf(minus(eye, at)) ** 2)) : most;
  }, 0);
  return brightest === 0 ? 0 : 1 / brightest;
}

/**
 * Which share of a picture is taken by balls in the light, or by what gives it. Where day and night go by fast over the
 * ground in front, the light on that counts as it does in the mean over a whole day.
 */
export function litShare(
  { things }: Seen,
  lamps: readonly Lamp[],
  stand: Stand,
  [aside, up]: Halves,
): number {
  const { width, perspective, frame, ground, rounds } = stand;
  const [lamp] = lamps;
  if (!lamp) return 0;
  const eye: Vector = [0, 0, 1 / perspective];
  const even = frame === 'ground' && ground ? evened(rounds) * nearness(ground.ball, width) : 0;
  const shares = ballsIn(things).map(({ at: place, ball, out, shown, outside }) => {
    const at = inShares(place, width);
    const [right, above, toward] = at;
    const away = 1 - perspective * toward;
    if (away <= 0) return 0;
    // As a square that is as large as the disc.
    const half = ((ball.radius / width) * Math.sqrt(Math.PI)) / 2 / away;
    const over = (middle: number, reach: number) => {
      return Math.max(0, Math.min(middle + half, reach) - Math.max(middle - half, -reach)) / (2 * reach);
    };
    const covered = over(right / away, aside) * over(above / away, up) * out * shown;
    if (outside.id === lamp.thing || covered === 0) return covered;
    const now = facing(at, lamp.at, eye);
    if (even === 0 || outside.id !== ground?.body.id) return (covered * (1 + now)) / 2;
    return (covered * (1 + now + even * (overDay(at, lamp.at, eye, stand) - now))) / 2;
  });
  return Math.min(
    1,
    shares.reduce((sum, share) => sum + share, 0),
  );
}

/**
 * How far a ground is in front, from 0 at the width where it comes there up to 1 at half of that. Beyond, the globe turns
 * and the lamp stands still, so the light on it stays the same all day.
 */
function nearness({ radius }: BallAt, width: number): number {
  return Math.max(0, Math.min(1, (GROUND_JOIN * radius) / width - 1));
}

/** The same as `facing` in the mean over a day, in which the lamp goes once round over the ground. */
function overDay(at: Vector, lamp: Vector, eye: Vector, { rounds: { day }, eye: axes }: Stand): number {
  if (!day) return facing(at, lamp, eye);
  const about = into(axes, day.axis);
  const [toLamp, toEye] = [lamp, eye].map((to) => {
    const way = minus(to, at);
    return dot(way, about) / lengthOf(way);
  }) as [number, number];
  return toLamp * toEye;
}

/** The cosine of the angle at a place between the ways to two others: 1 where the eye stands before the lamp. */
function facing(at: Vector, lamp: Vector, eye: Vector): number {
  const [toLamp, toEye] = [minus(lamp, at), minus(eye, at)];
  const cosine = dot(toLamp, toEye) / (lengthOf(toLamp) * lengthOf(toEye));
  return Math.min(1, Math.max(-1, cosine));
}
