import type { Plan, Spot } from './plan.ts';

/**
 * How a picture sees, in the numbers that every shader is given. `kit/shaders/eye.wgsl` says the same to the chip, and
 * the two have to agree.
 */
export interface Sight {
  /** Half of the picture to the right, and up, in widths of the view. */
  readonly reach: readonly [aside: number, up: number];
  /** The pixels that are drawn, across and down. */
  readonly pixels: readonly [across: number, down: number];
  /** How many widths more the picture takes in for each width that one goes further off. At 0 the view is parallel. */
  readonly perspective: number;
  /** How far the picture has gone from what a camera sees to ink and colour: 0 from space, and 1 close to the ground. */
  readonly drawn: number;
  /** How strong the lines are that a thing close by has on it, from 0 to 1. */
  readonly inked: number;
  /** How many of the windows and lamps are lit: 0 by day, and 1 by night. Without this, none is. */
  readonly lit?: number;
  /** How many of them a theme has lit by day as well, as far as it is drawn. Without this, none is. */
  readonly litByDay?: number;
  /** How many times as much light the eye lets in, where it has got used to a lamp that stands low. Without this, once. */
  readonly used?: number;
  /** Where the pictures of what covers the ground lie. Without this they lie round the middle of the picture. */
  readonly cover?: CoverSeen;
}

/**
 * How the pictures of what covers the ground lie over a picture. They hold that ground as if all of it were level, and as
 * high as the middle of the picture.
 */
export interface CoverSeen {
  /** How far over the middle of the picture their own middle lies, in widths. */
  readonly up: number;
  /** How fine they are up and down, against the picture. It is less than 1 where they would else be too low. */
  readonly fine: number;
}

/** The sight of a plan, drawn in so many pixels. */
export function sightOf(plan: Plan, pixels: Sight['pixels']): Sight {
  const { across, down } = plan.window;
  const short = 2 * Math.min(across, down);
  const { perspective = 0 } = plan.eye ?? {};
  const drawn = drawnAt(plan);
  const used = plan.samples?.used ?? 1;
  return { reach: [across / short, down / short], pixels, perspective, drawn, inked: drawn, used };
}

/** A globe goes over into ink and colour between these two widths, in radii of it. */
const [INKED, NATURAL] = [0.1, 0.3] as const;
/**
 * In front of a wall it goes back between these two, in metres, because a sample of a material is seen in natural light. A
 * theme may paint as at night what stands in the Sun. So this takes four and a half doublings of the width.
 */
const [WALL, SAMPLE] = [2.4, 0.1] as const;

/**
 * How far the change to ink and colour has gone. It follows from the width alone, against the body in the middle of the
 * picture. So it goes the same way in and out, and stands still where the zoom does. On the way in to a wall or to
 * a sample of matter the picture goes back to what a camera sees.
 */
function drawnAt({ centre, things, samples, width }: Plan): number {
  const radius = things.find(({ thing, ball }) => thing === centre?.thing && ball)?.radius ?? 0;
  // A width is felt by how many times it doubles, so the change runs evenly over those.
  const gone = Math.log(NATURAL * radius) / Math.log(NATURAL / INKED);
  const back = Math.log(width / SAMPLE) / Math.log(WALL / SAMPLE);
  // A sample may be larger than a brick, and has the picture go back further out. Of the two, the one that is ahead counts.
  return eased(gone) * Math.min(eased(back), 1 - (samples?.natural ?? 0));
}

function eased(gone: number): number {
  const share = Math.min(1, Math.max(0, gone));
  return share * share * (3 - 2 * share);
}

/**
 * What the picture can tell apart in depth, in widths as they are drawn: so far before its middle, and so far behind it.
 * What lies further off than that shows none the less, and no longer hides what lies further still. With perspective, all
 * that lies behind is drawn within fewer widths than this, so there the order holds however far away something is.
 */
const [BEFORE, BEHIND] = [16, 32] as const;

/**
 * How far before the middle of the picture something lies at most that stands so high over the ground there, in widths.
 * Somebody who looks at a single brick has its whole house before that middle, and that is hundreds of widths.
 */
export function nearestOver({ centre, things }: Plan, { reach }: Sight, high: number): number {
  const { at = [0, 0, 0] } = things.find(({ thing }) => thing === centre?.thing) ?? {};
  const far = Math.hypot(...at);
  // From afar the middle of the picture is that of a body. Nothing stands there, and no way from there is up.
  if (far === 0) return 0;
  const [aside, up, toward] = at.map((part) => -part / far) as [number, number, number];
  return (high + Math.abs(aside) * reach[0] + Math.abs(up) * reach[1]) / Math.max(toward, 0.2);
}

/** The numbers of a sight as the chip reads them. Something in the picture lies so far before its middle. */
export function numbersOf(
  { reach, pixels, perspective, drawn, inked, lit = 0, litByDay = 0, used = 1, cover = IN_THE_MIDDLE }: Sight,
  nearest = 0,
): Float32Array<ArrayBuffer> {
  const depths = depthsFor(perspective, nearest);
  const { up, fine } = cover;
  const others = [perspective, drawn, inked, lit, litByDay, up, fine, used];
  // A chip takes them four by four.
  return new Float32Array([...reach, ...pixels, ...depths, ...others, 0, 0]);
}

const IN_THE_MIDDLE: CoverSeen = { up: 0, fine: 1 };

/** How deep the picture holds its own middle, and how fast that grows toward the eye. */
function depthsFor(perspective: number, nearest = 0): readonly [middle: number, grows: number] {
  const [before, behind] = [Math.max(BEFORE, nearest), Math.min(BEHIND, 1 / perspective)];
  const [all, middle] = [before + behind, behind / (before + behind)];
  // Where the last number is 0, no digit is lost however far away something is. So a rounding must not stand there.
  return [middle, behind < BEHIND ? 0 : (1 - behind * perspective) / all];
}

/** The depth of something that lies so far toward the eye from the middle: 1 for the nearest that the picture shows. */
export function depthOf(toward: number, { perspective }: Sight): number {
  const [middle, grows] = depthsFor(perspective);
  const away = 1 - perspective * toward;
  return away > 0 ? Math.min(1, (middle + grows * toward) / away) : 1;
}

/** The size of those numbers in bytes. */
export const SIGHT_BYTES = 64;

/** A box in the picture: from its left and its bottom to its right and its top, in widths from the middle. */
export type Box = readonly [left: number, bottom: number, right: number, top: number];

/** The box round a ball as the picture shows it, or nothing where the picture shows no part of it. */
export function boxRound(
  [right, up, toward]: Spot,
  radius: number,
  { reach, perspective }: Sight,
): Box | undefined {
  const away = 1 - perspective * toward;
  // Where a ball reaches as near as the eye, it may show anywhere.
  if (away <= -perspective * radius) return undefined;
  if (away <= perspective * radius) return [-reach[0], -reach[1], reach[0], reach[1]];
  const [left, rightmost] = sidesOf(right, away, radius, perspective);
  const [bottom, top] = sidesOf(up, away, radius, perspective);
  const box = [
    Math.max(left, -reach[0]),
    Math.max(bottom, -reach[1]),
    Math.min(rightmost, reach[0]),
    Math.min(top, reach[1]),
  ] as const;
  return box[0] < box[2] && box[1] < box[3] ? box : undefined;
}

/**
 * How far a ball reaches to both sides along one line of the picture. In perspective, the two ways that just touch it do
 * not lie evenly round its middle.
 */
function sidesOf(at: number, away: number, radius: number, perspective: number): [number, number] {
  const over = away * away - (radius * perspective) ** 2;
  const reach =
    radius * Math.sqrt(Math.max(0, away * away + perspective * perspective * (at * at - radius * radius)));
  return [(at * away - reach) / over, (at * away + reach) / over];
}
