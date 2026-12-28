import type { Fall } from '../../contract/crowds.ts';
import { coverAt, coverAtHalf, type Law, shareBelow } from '../../contract/laws.ts';
import type { Focus } from '../plan/plan.ts';
import { FAINTEST, skyOf } from '../plan/space.ts';
import { lengthOf, type Vector } from './vectors.ts';

/*
 * How bright the lights of space are drawn.
 *
 * An eye gets used to what it sees, and so does a picture. It shows as many stars as look well, whether they are the
 * suns round a planet or all the galaxies there are. So there is one number for a picture: how bright a light of one watt
 * is drawn that is one metre away. It follows from where the eye stands, and never from which way it looks. So nothing
 * grows brighter or darker while a picture is turned.
 */

/** Something that shines in a picture, whether it is a great many things or a gas. */
export interface Shining {
  readonly law: Law;
  /** The radius of its spread, in metres. */
  readonly radius: number;
  /** Where the eye stands, along its axes and in shares of its radius. */
  readonly eye: Vector;
  /** The share of it that is there. */
  readonly there: number;
  /** How strongly it is drawn. */
  readonly strength: number;
  /** All of its light, in watts. */
  readonly watts: number;
  /** What its members give, where it has any. */
  readonly members?: Fall;
  /** Where only what lies about so far from the eye shows, in radii of its spread. */
  readonly focus?: Focus;
}

/** How a picture takes in what the eye sees. */
export interface Taken {
  /** The pixels along its short side. */
  readonly short: number;
  readonly perspective: number;
  /** The angle that it takes in, as a share of all that lies round the eye. */
  readonly share: number;
}

/** So many points look well in a picture: stars, and what makes up a web, whose threads show only by a great many. */
const STARS = 9000;
const IN_WEB = 20_000;

/** How bright a thing that fills the picture is drawn at the distance from its middle that half of it lies within. */
const FULL = 1;

export interface Exposure {
  /** How bright a light of one watt is drawn that is one metre away. Nothing shines where it is 0. */
  readonly all: number;
  /** For each thing that has members, the exposure at which it looks well alone. */
  readonly alone: ReadonlyMap<Shining, number>;
}

/**
 * Each swarm has an exposure at which it looks well alone, and so has each thing that glows. The least of these counts the
 * most. What is hardly there, or hardly drawn, counts for less. So nothing changes the light of all at once as it comes.
 * Where there is none of them, the picture goes by its lamps. Those have an exposure too, or 0 where there are none.
 */
export function exposureOf(all: readonly Shining[], taken: Taken, byLamps: number): Exposure {
  const alone = new Map<Shining, number>();
  let [dims, counted] = [0, 0];
  for (const one of all) {
    const byItself = byCount(one, taken);
    if (byItself !== undefined) alone.set(one, byItself);
    const counts = Math.sqrt(Math.min(1, one.there * SOUGHT) * one.strength);
    counted += counts;
    dims += counts * ((byItself === undefined ? 0 : 1 / byItself) + glareOf(one, taken));
  }
  if (byLamps > 0) dims += Math.max(0, 1 - counted) / byLamps;
  return { all: dims === 0 ? 0 : 1 / dims, alone };
}

/**
 * Of a swarm that is only there in part, fainter members are shown, so that there are as many. But no more than so many
 * times as many are ever looked for, because looking for them takes long.
 */
const SOUGHT = 3;

/** The members of a swarm that lie about as far from the eye as each other. */
interface Shell {
  /** How many of them there are, against how many look well in a picture. */
  readonly much: number;
  /** The exposure at which all of them are seen, as a logarithm. */
  readonly all: number;
}

/** The exposure at which a picture shows as many members of a swarm as look well. */
function byCount(one: Shining, taken: Taken): number | undefined {
  const { members, there } = one;
  if (!members || there === 0) return undefined;
  const shells = one.focus ? shellsInFocus(one, members, one.focus, taken) : shellsOf(one, members, taken);
  const most = shells.reduce((sum, { much }) => sum + much, 0);
  if (most === 0) return undefined;
  // Where there are too few of them for a picture, only the greater ones are shown.
  const wanted = Math.min(SOUGHT, (1 - Math.exp(-OF_FEW * most * there)) / there);
  const { least, most: brightest } = members;
  const seenAt = sharesSeen(members);
  let high = Math.max(...shells.map(({ all }) => all));
  let low = Math.min(...shells.map(({ all }) => all)) - Math.log(brightest / least) - 1;
  for (let step = 0; step < HALVINGS; step += 1) {
    const middle = (low + high) / 2;
    let seen = 0;
    for (const { much, all } of shells) seen += much * seenAt(middle - all);
    if (seen > wanted) high = middle;
    else low = middle;
  }
  return Math.exp((low + high) / 2);
}

/** After so many halvings, the exposure is known to a thousandth of what anybody could see. */
const HALVINGS = 24;

/**
 * Which share of the members of a shell is seen at an exposure, by how far that is over the one at which all of them are,
 * as a logarithm. It is the law of the crowd, put so that it takes no more than one power of e.
 */
function sharesSeen({ count, greatest, power }: Fall): (over: number) => number {
  const all = 1 + (count - 1) / greatest;
  // Where all give the same, all of them come into sight nearly at once.
  const times = power < 0 ? Math.min(MOST_AT_ONCE, -1 / power) : MOST_AT_ONCE;
  return (over) => {
    if (over >= 0) return 1;
    return Math.max(0, ((all * Math.exp(times * over) - 1) * greatest) / count);
  };
}

const MOST_AT_ONCE = 40;

/** Of a few, so large a share is shown. The others would only be as bright as those in a crowd by being drawn too bright. */
const OF_FEW = 1 / 3;

/** So many shells are laid round the eye. Each is so many times larger than the one before. */
const SHELLS = 24;

function shellsOf({ law, radius, eye }: Shining, { least, count }: Fall, taken: Taken): Shell[] {
  const from = lengthOf(eye);
  // Nearer than this there is hardly ever one.
  const near = Math.max(from - 1, 0.1 * Math.cbrt(1 / count));
  const wider = ((from + 1) / near) ** (1 / SHELLS);
  const shells = Array.from({ length: SHELLS }, (_, at) => {
    const inner = near * wider ** at;
    const middle = inner * Math.sqrt(wider);
    return { middle, held: shareAt(law, eye, from, middle) * inner * (wider - 1) };
  });
  // From far away, a thin disc may fall between two shells. It then lies about as far from the eye as its middle.
  const held = shells.reduce((sum, { held }) => sum + held, 0);
  const found = held > 0 ? shells : [{ middle: from, held: 1 }];
  const much = (count * inPicture(from, taken)) / STARS / (held || 1);
  return found.map(({ middle, held }) => {
    const all = Math.log((4 * Math.PI * FAINTEST.star * (middle * radius) ** 2) / least);
    return { much: much * held, all };
  });
}

/**
 * The same where only what lies about as deep as the middle of the picture shows. It goes by how closely its members lie,
 * as if the eye stood amid them. So whoever looks past a web sees nothing, and no picture is drawn brighter for that.
 */
function shellsInFocus(
  { radius }: Shining,
  { least, count }: Fall,
  { away, deep }: Focus,
  { share }: Taken,
): Shell[] {
  const near = Math.max(0, away - 2 * deep);
  const thick = (away + 2 * deep - near) / SHELLS;
  return Array.from({ length: SHELLS }, (_, at) => {
    const middle = near + (at + 0.5) * thick;
    const off = (middle - away) / deep;
    const much = (count * share * 3 * middle * middle * thick) / IN_WEB;
    const all = Math.log((4 * Math.PI * FAINTEST.inWeb * (middle * radius) ** 2) / least) + off * off;
    return { much, all };
  });
}

/**
 * Which share of a swarm lies in the picture, whichever way that looks. The middle of the swarm is so many of its radii
 * away. From within, its members lie all round the eye. From far outside, the picture holds all of them.
 */
function inPicture(away: number, { share }: Taken): number {
  const round = away <= 1 ? 1 - (away * away) / 2 : (1 - Math.sqrt(1 - 1 / (away * away))) / 2;
  return share / (share + round);
}

/** The share of all that lies at a distance from the eye, for each unit of that distance. */
export function shareAt(law: Law, eye: Vector, from: number, away: number): number {
  if (law.sort === 'disc') return shareInDisc(law, eye, away);
  // All of it that lies at a distance from the middle is spread evenly over a sphere. The eye's own sphere cuts a ring out
  // of each of those.
  const core = law.sort === 'ball' ? law.core : 0;
  const near = Math.max(from, 1e-6);
  const within = heldBy(core, Math.min(1, near + away)) - heldBy(core, Math.min(1, Math.abs(near - away)));
  return ((2 * Math.PI * away) / near) * within;
}

/** What comes together, from the middle of a ball outward, of its fullness times the distance from the middle. */
function heldBy(core: number, distance: number): number {
  if (core === 0) return (3 * distance * distance) / (8 * Math.PI);
  const [u, wide] = [distance + core, (1 + core) ** 2];
  const falls = -1 / (2 * u * u);
  const inner = falls + (2 * core) / (3 * u ** 3) - core ** 2 / (4 * u ** 4);
  return ((core * wide) / Math.PI) * (falls - wide * inner);
}

/** So many places are looked at on each circle in which a sphere round the eye cuts a disc. */
const ON_CIRCLE = 8;

function shareInDisc(law: Extract<Law, { sort: 'disc' }>, [x, y, z]: Vector, away: number): number {
  const across = shareBelow(law, z + away) - shareBelow(law, z - away);
  if (across <= 0) return 0;
  const out = Math.hypot(x, y);
  const level = Math.sqrt(Math.max(0, away * away - z * z));
  // Only so much of the circle lies over the disc.
  const [both, square] = [2 * out * level, out * out + level * level];
  const outer =
    both === 0 ? (square < 1 ? Math.PI : 0) : Math.acos(Math.min(1, Math.max(-1, (square - 1) / both)));
  let sum = 0;
  for (let at = 0; at < ON_CIRCLE; at += 1) {
    const round = (outer * (at + 0.5)) / ON_CIRCLE;
    sum += coverAt(law, square - both * Math.cos(round));
  }
  return 2 * away * across * outer * (sum / ON_CIRCLE);
}

/** How bright a thing is where it fills the picture, for each unit of exposure and against how bright it may be. */
function glareOf({ law, radius, eye, watts }: Shining, { short, perspective }: Taken): number {
  if (law.sort === 'web' || watts === 0) return 0;
  const over = heightOver(law, eye);
  // Whoever stands in the middle of it sees its stars, and not a disc.
  const outside = (over * over) / (over * over + 0.15 ** 2);
  // Against half of the picture.
  const wide = 2 / (perspective * lengthOf(eye));
  const fills = (wide * wide) / (wide * wide + 0.05 ** 2);
  const all = (watts * skyOf(short, perspective)) / (4 * Math.PI * radius * radius);
  return (outside * fills * all * coverAtHalf(law)) / FULL;
}

/** How far the eye stands from a disc, or from the inner part of a ball, in radii. */
function heightOver(law: Law, [x, y, z]: Vector): number {
  if (law.sort !== 'disc') return Math.max(0, lengthOf([x, y, z]) - INNER);
  return Math.hypot(z, Math.max(0, Math.hypot(x, y) - INNER));
}

const INNER = 0.7;
