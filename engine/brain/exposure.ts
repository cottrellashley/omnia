import type { Range } from '../../contract/amounts.ts';
import { coverAt, type Law, measured, shareBelow } from '../../contract/laws.ts';
import { type Crowd, howManyOver } from '../../contract/members.ts';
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
  /** How much of it is drawn: the share that is there, and how strong. */
  readonly shown: number;
  /** All of its light, in watts. */
  readonly watts: number;
  /** What its members give, where it has any, and how many they are. */
  readonly members?: Members;
  /** Where only what lies about so far from the eye shows, in radii of its spread. */
  readonly focus?: Focus;
}

export interface Members extends Crowd {
  readonly watts: Range;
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

/**
 * How bright a light of one watt is drawn that is one metre away. Nothing shines where it is 0. Each swarm has an exposure
 * at which it looks well alone, and so has each thing that glows. The least of these counts the most.
 */
export function exposureOf(all: readonly Shining[], taken: Taken): number {
  const dimmed = all.reduce((sum, one) => {
    const alone = byCount(one, taken);
    return sum + (alone === undefined ? 0 : 1 / alone) + glareOf(one, taken);
  }, 0);
  return dimmed === 0 ? 0 : 1 / dimmed;
}

/** The members of a swarm that lie about as far from the eye as each other. */
interface Shell {
  /** How many of them there are, against how many look well in a picture. */
  readonly much: number;
  /** The exposure at which all of them are seen, as a logarithm. */
  readonly all: number;
}

/** The exposure at which a picture shows as many members of a swarm as look well. */
function byCount(one: Shining, taken: Taken): number | undefined {
  const { members } = one;
  if (!members || one.shown === 0) return undefined;
  const shells = one.focus ? shellsInFocus(one, members, one.focus, taken) : shellsOf(one, members, taken);
  const most = shells.reduce((sum, { much }) => sum + much, 0);
  if (most === 0) return undefined;
  // Where there are too few of them for a picture, only the greater ones are shown.
  const wanted = 1 - Math.exp(-OF_FEW * most);
  const { least, most: brightest } = members.watts;
  let high = Math.max(...shells.map(({ all }) => all));
  let low = Math.min(...shells.map(({ all }) => all)) - Math.log(brightest / least) - 1;
  for (let step = 0; step < 32; step += 1) {
    const middle = (low + high) / 2;
    let seen = 0;
    for (const { much, all } of shells) seen += much * shareSeen(members, middle - all);
    if (seen > wanted) high = middle;
    else low = middle;
  }
  return Math.exp((low + high) / 2);
}

/** Which share of the members of a shell is seen at an exposure, by how far that is over the one at which all of them are. */
function shareSeen({ watts, ...crowd }: Members, over: number): number {
  if (over >= 0) return 1;
  // Where all give the same, all of them come into sight nearly at once.
  if (watts.least === watts.most) return Math.exp(40 * over);
  return howManyOver(watts, crowd, watts.least * Math.exp(-over)) / crowd.count;
}

/** Of a few, so large a share is shown. The others would only be as bright as those in a crowd by being drawn too bright. */
const OF_FEW = 1 / 3;

/** So many shells are laid round the eye. Each is so many times larger than the one before. */
const SHELLS = 24;

function shellsOf({ law, radius, eye, shown }: Shining, { watts, count }: Members, taken: Taken): Shell[] {
  const from = lengthOf(eye);
  // Nearer than this there is hardly ever one.
  const near = Math.max(from - 1, 0.1 * Math.cbrt(1 / count));
  const wider = ((from + 1) / near) ** (1 / SHELLS);
  const much = (count * shown * inPicture(from, taken)) / STARS;
  return Array.from({ length: SHELLS }, (_, at) => {
    const inner = near * wider ** at;
    const middle = inner * Math.sqrt(wider);
    const held = shareAt(law, eye, from, middle) * inner * (wider - 1);
    const all = Math.log((4 * Math.PI * FAINTEST.star * (middle * radius) ** 2) / watts.least);
    return { much: much * held, all };
  });
}

/** The same where only what lies about as deep as the middle of the picture shows. */
function shellsInFocus(
  { law, radius, eye, shown }: Shining,
  { watts, count }: Members,
  { away, deep }: Focus,
  taken: Taken,
): Shell[] {
  const from = lengthOf(eye);
  const near = Math.max(0, away - 2 * deep);
  const thick = (away + 2 * deep - near) / SHELLS;
  const much = (count * shown * inPicture(from, taken)) / IN_WEB;
  return Array.from({ length: SHELLS }, (_, at) => {
    const middle = near + (at + 0.5) * thick;
    const off = (middle - away) / deep;
    const held = shareAt(law, eye, from, middle) * thick;
    const all = Math.log((4 * Math.PI * FAINTEST.inWeb * (middle * radius) ** 2) / watts.least) + off * off;
    return { much: much * held, all };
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
function glareOf({ law, radius, eye, shown, watts }: Shining, { short, perspective }: Taken): number {
  if (law.sort === 'web' || watts === 0) return 0;
  const over = heightOver(law, eye);
  // Whoever stands in the middle of it sees its stars, and not a disc.
  const outside = (over * over) / (over * over + 0.15 ** 2);
  // Against half of the picture.
  const wide = 2 / (perspective * lengthOf(eye));
  const fills = (wide * wide) / (wide * wide + 0.05 ** 2);
  const all = (watts * shown * skyOf(short, perspective)) / (4 * Math.PI * radius * radius);
  return (outside * fills * all * thickOf(law)) / FULL;
}

/** How far the eye stands from a disc, or from the inner part of a ball, in radii. */
function heightOver(law: Law, [x, y, z]: Vector): number {
  if (law.sort !== 'disc') return Math.max(0, lengthOf([x, y, z]) - INNER);
  return Math.hypot(z, Math.max(0, Math.hypot(x, y) - INNER));
}

const INNER = 0.7;

/** How much of all lies behind a unit of the picture, at the distance from the middle that half of it lies within. */
function thickOf(law: Law): number {
  const half = measured(law, 0, 1 / 2);
  return law.sort === 'disc' ? coverAt(law, half * half) : 0.12 / (half * half);
}
