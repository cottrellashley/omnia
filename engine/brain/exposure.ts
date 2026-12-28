import type { Fall } from '../../contract/crowds.ts';
import { coverAt, coverAtHalf, type Law, shareBelow } from '../../contract/laws.ts';
import type { Focus } from '../plan/plan.ts';
import { coreOf, FAINTEST, FULL, GAS_SEEN, NEAREST, ROOM, skyOf, TOGETHER } from '../plan/space.ts';
import type { Halves } from './shares.ts';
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
  /** The share of their light that is left. */
  readonly left: number;
  /** Where only what lies about so far from the eye shows, in radii of its spread. */
  readonly focus?: Focus;
  /** Whether its members are wisps of the gas in a web. */
  readonly isGas?: boolean;
  /** How far beside the picture its members have to be looked for, in radii of its spread. */
  readonly beside?: number;
}

/** How a picture takes in what the eye sees. */
export interface Taken {
  /** The pixels along its short side. */
  readonly short: number;
  readonly perspective: number;
  /** The angle that it takes in, as a share of all that lies round the eye. */
  readonly share: number;
  /** How far it reaches from its middle to its right side and to its top, in widths. */
  readonly halves: Halves;
}

/** So many points look well in a picture: stars, and what makes up a web, whose threads show only by a great many. */
const STARS = 9000;
const IN_WEB = 24_000;

/** How bright a thing that fills the picture is drawn at the distance from its middle that half of it lies within. */
const FULL_THING = 1;

/** However much gas there is in a picture, all that is seen point by point has this share of the room on the chip. */
const LEAST_ROOM = 0.4;

export interface Exposure {
  /** How bright a light of one watt is drawn that is one metre away. Nothing shines where it is 0. */
  readonly all: number;
  /**
   * How many times brighter than in other swarms a member of this one has to be to be seen. That is more than once where
   * a swarm is drawn so weakly that far more of it would be looked for than anybody could see, and where hardly any of all
   * that the picture shows are its members.
   */
  readonly held: (one: Shining) => number;
  /**
   * How many times its own light something is drawn with. That is more than once for a web behind a bright galaxy. No eye
   * could see the gas of a web beside its galaxies. So that glows as brightly as looks well, however wide the picture is,
   * and changes the light of nothing else.
   */
  readonly times: (one: Shining) => number;
}

/**
 * All swarms of a picture together show as many members as look well, and what glows is no brighter than looks well. Of
 * what is hardly there, or hardly drawn, little counts. So nothing changes the light of all at once as it comes. Where
 * there is none of them, the picture goes by its lamps. Those have an exposure too, or 0 where there are none.
 */
export function exposureOf(all: readonly Shining[], taken: Taken, byLamps: number): Exposure {
  const crowds = all.flatMap((one) => crowdIn(one, taken) ?? []);
  const ofGases = all.reduce((sum, one) => {
    const room = one.isGas ? roomForGas(one, taken) : 0;
    return sum + (gasLeft(room) > 0 ? room : 0);
  }, 0);
  const room = Math.max(LEAST_ROOM, 1 - ofGases);
  const byMembers = byCount(crowds, room);
  const counted = all.reduce((sum, { there, strength }) => sum + strength * Math.min(1, there * SOUGHT), 0);
  const glares = all.map((one) => ({ says: one.there * one.strength, glare: glareOf(one, taken) }));
  const lit = glares.reduce((sum, { says, glare }) => sum + (glare > 0 ? says : 0), 0);
  const dims =
    (byMembers > 0 ? 1 / byMembers : 0) +
    glares.reduce((sum, { says, glare }) => sum + says * glare, 0) +
    // What glows alone in the dark goes out as it goes, and is not made up for by a brighter picture.
    (byLamps > 0
      ? Math.max(0, 1 - counted) / byLamps
      : Math.max(0, 1 - lit) * Math.max(0, ...glares.map(({ says, glare }) => (says > 0 ? glare : 0))));
  const gases = all.filter(({ isGas }) => isGas).map((one) => ofGas(one, taken));
  // Where nothing else shines, the picture goes by its gas.
  const exposure = dims > 0 ? 1 / dims : gases.length > 0 ? Math.min(...gases) : 0;
  const shown = ({ of, seenAt }: Crowd) => of.strength * of.there * seenAt(Math.log(exposure));
  const shownOfAll = crowds.reduce((sum, crowd) => sum + shown(crowd), 0);
  const inWebs = exposure > 0 ? lightInWebs(crowds, Math.log(exposure), room) : { held: 1, times: 1 };
  return {
    all: exposure,
    held: (one) => {
      const crowd = crowds.find(({ of }) => of === one);
      if (!crowd || exposure === 0) return 1;
      const own = shown(crowd);
      const few = own > 0 ? 1 + (HARDLY_ANY * (shownOfAll / own)) ** 2 : MOST_HELD;
      // A plan goes from one thread to another as plain numbers, and none of those is without end.
      return Math.min(
        MOST_HELD,
        few * timesOfPart(crowd, Math.log(exposure)) * (one.focus ? inWebs.held : 1),
      );
    },
    times: (one) => {
      if (one.isGas) return (gasLeft(roomForGas(one, taken)) * ofGas(one, taken)) / exposure;
      return one.focus ? inWebs.times : 1;
    },
  };
}

/** The exposure at which the gas of a web glows as brightly as looks well. */
function ofGas({ radius, focus, watts }: Shining, { short, share, halves: [aside, up] }: Taken): number {
  // The further off a wisp lies, the less of its light arrives, and the more of them does the picture hold. The one makes
  // up for the other, so only the depth that shows counts. All of the gas fills a ball.
  const depth = (focus?.deep ?? 0) * Math.sqrt(Math.PI);
  const arrives = (3 * share * watts * depth) / (4 * Math.PI * radius * radius);
  const pixels = 4 * aside * up * short * short;
  return (GAS_FULL * pixels) / (arrives * 2 * Math.PI * coreOf(short) ** 2);
}

/** So bright is a web all over that holds nothing but gas, if each wisp gives all of its light. */
const GAS_FULL = 0.12;

/** Which share of all the room on the chip the gas of a web takes. */
function roomForGas(one: Shining, { perspective, halves: [aside, up] }: Taken): number {
  const { members, focus, beside = 0, there, strength } = one;
  if (!members || !focus || there * strength === 0) return 0;
  const { away, deep } = focus;
  const wide = 2 * away * perspective;
  const [across, high, thick] = [wide * aside, wide * up, 2 * GAS_DEEP * deep].map((side) => {
    return Math.min(2, side + 2 * beside);
  }) as [number, number, number];
  return (3 * members.count * across * high * thick) / (4 * Math.PI) / (ROOM.eighths * TOGETHER);
}

/** So deep the gas of a web is looked for, to each side of the middle. */
const GAS_DEEP = Math.sqrt(-Math.log(GAS_SEEN));

/**
 * The gas of a web comes in as a view grows narrow enough to hold few of its empty places: from the first of these shares
 * of the room on the chip down to the second.
 */
const GAS_ROOM = [0.5, 0.25] as const;

function gasLeft(room: number): number {
  const [none, all] = GAS_ROOM;
  const share = Math.min(1, Math.max(0, (none - room) / (none - all)));
  return share * share * (3 - 2 * share);
}

/** How many times brighter than elsewhere the members of a crowd have to be that is only there in part. */
function timesOfPart(crowd: Crowd, exposure: number): number {
  if (crowd.seenAt(exposure) <= SOUGHT) return 1;
  return Math.exp(exposure - whereSeen([crowd], ({ seenAt }, at) => seenAt(at), SOUGHT));
}

/**
 * Where something else holds a picture back, such as a galaxy that fills it, more of the webs behind that is shown, and
 * each point of them is fainter. `held` is how many times brighter than elsewhere their members have to be: 1 where nothing
 * holds the picture back, and never more. Where that is not enough, they are drawn so many `times` brighter as well. So the
 * web goes out slowly behind a galaxy that one comes nearer to.
 */
function lightInWebs(
  crowds: readonly Crowd[],
  exposure: number,
  room: number,
): { readonly held: number; readonly times: number } {
  const webs = crowds.filter(({ of }) => of.focus);
  if (webs.length === 0) return { held: 1, times: 1 };
  const says = ({ of }: Crowd) => of.strength * of.there;
  const looksWell = whereSeen(webs, (web, at) => says(web) * web.fillAt(at), 1);
  const hasRoom = whereSeen(webs, (web, at) => says(web) * web.laidAt(at), room);
  const asked = Math.exp(exposure - Math.min(looksWell, hasRoom));
  const least = FAINTEST.star / FAINTEST.inWeb;
  return { held: Math.min(1, Math.max(least, asked)), times: Math.max(1, (least / asked) ** SLOWLY) };
}

/** A web gets so many powers of ten brighter for each one that the picture gets darker past what fainter points make up for. */
const SLOWLY = 0.7;

/**
 * Looking for the few galaxies that stand among the stars of a sky would take longer than all of its stars. So where a
 * swarm has a smaller share than this of all that a picture shows, only its brightest are looked for, and soon none.
 */
const HARDLY_ANY = 0.003;

/** Nothing is left of a swarm whose members have to be so many times brighter. */
const MOST_HELD = 1e12;

/**
 * Of a swarm that is only there in part, fainter members are shown, so that there are as many. But no more than so many
 * times as many are ever looked for, because looking for them takes long.
 */
const SOUGHT = 3;

/** The members of a swarm, by how many of them a picture shows. */
interface Crowd {
  readonly of: Shining;
  /** How many there are in the picture, against how many look well in one, and how many of those are seen. */
  readonly most: number;
  readonly seenAt: (exposure: number) => number;
  /** The same, where those that are brighter than they need be count for more than one each. */
  readonly fillAt: (exposure: number) => number;
  /** How many have to be laid out for that, against how many there is room for. */
  readonly laidAt: (exposure: number) => number;
  /** How bright they make all of the picture together, against how bright looks well. */
  readonly glowAt: (exposure: number) => number;
  /** The exposures between which all of them come into sight, as logarithms. */
  readonly low: number;
  readonly high: number;
}

/** The members of a swarm that lie about as far from the eye as each other. */
interface Shell {
  /** How many of them there are, against how many look well in a picture. */
  readonly much: number;
  /** The exposure at which all of them are seen, as a logarithm. */
  readonly all: number;
  /** How many have to be laid out to find them, against how many there is room for. */
  readonly laid: number;
}

function crowdIn(one: Shining, taken: Taken): Crowd | undefined {
  const { members, there, strength, isGas } = one;
  if (!members || isGas || there * strength === 0) return undefined;
  const shells = one.focus ? shellsInFocus(one, members, one.focus, taken) : shellsOf(one, members, taken);
  const most = shells.reduce((sum, { much }) => sum + much, 0);
  if (most === 0) return undefined;
  const { least, most: brightest } = members;
  const { share, light } = whatIsSeen(members);
  const glows = one.focus ? glowInWeb(taken) : 0;
  return {
    of: one,
    most,
    seenAt: (exposure) => shells.reduce((sum, { much, all }) => sum + much * share(exposure - all), 0),
    fillAt: (exposure) => {
      const fills = (over: number) => share(over) + TOO_BRIGHT * Math.max(0, over);
      return shells.reduce((sum, { much, all }) => sum + much * fills(exposure - all), 0);
    },
    laidAt: (exposure) => shells.reduce((sum, { laid, all }) => sum + laid * share(exposure - all), 0),
    glowAt: (exposure) => {
      return glows && shells.reduce((sum, { much, all }) => sum + glows * much * light(exposure - all), 0);
    },
    low: Math.min(...shells.map(({ all }) => all)) - Math.log(brightest / least) - 1,
    high: Math.max(...shells.map(({ all }) => all)),
  };
}

/**
 * The exposure at which a picture shows as many members of all swarms together as look well, or 0 where it has none. They
 * have so large a share of all the room on the chip.
 */
function byCount(crowds: readonly Crowd[], room: number): number {
  if (crowds.length === 0) return 0;
  const all = crowds.reduce((sum, { of, most }) => sum + of.strength * of.there * most, 0);
  // Beside others, what is hardly there or hardly drawn has little say, however long looking for it takes.
  const drawn = Math.max(...crowds.map(({ of }) => of.strength * of.there));
  const says = ({ of }: Crowd) => (of.strength * of.there) / drawn;
  // Where there are too few of them for a picture, only the greater ones are shown.
  const wanted = 1 - Math.exp(-OF_FEW * all);
  let at = whereSeen(crowds, ({ of, fillAt }, at) => of.strength * of.there * fillAt(at), wanted);
  /** Goes down to where so many are counted, if there are more. */
  const noMoreThan = (counted: Counted, most: number, over = 0) => {
    if (countedAt(crowds, counted, at - over) > most) at = whereSeen(crowds, counted, most) + over;
  };
  noMoreThan((crowd, at) => says(crowd) * crowd.seenAt(at), SOUGHT);
  noMoreThan((crowd, at) => says(crowd) * crowd.laidAt(at), room, Math.log(BRIGHTER));
  noMoreThan(({ of, glowAt }, at) => of.strength * of.there * glowAt(at), 1);
  return Math.exp(at);
}

/**
 * How bright a picture is all over that shows as many members of a web as look well, each just bright enough to be seen.
 * It is counted against how bright looks well.
 */
function glowInWeb({ short, halves: [aside, up] }: Taken): number {
  const pixels = 4 * aside * up * short * short;
  return (IN_WEB * FAINTEST.inWeb * SHOWS * 2 * Math.PI * coreOf(short) ** 2) / pixels / IN_WEB_FULL;
}

/** One that is only just bright enough does not show yet. So many times brighter, it shows in half of its light. */
const SHOWS = (1 + FULL.inWeb) / 2;

/** A web is made up of points on black, so all of it together is no brighter than this. */
const IN_WEB_FULL = 0.12;

/**
 * Where there is no room on the chip for as many as look well, the others are drawn so many times brighter, and those that
 * would then come into sight are left out.
 */
const BRIGHTER = 4;

/** What is counted of a crowd at an exposure, which is told as a logarithm. It never gets less as that goes up. */
type Counted = (crowd: Crowd, exposure: number) => number;

function countedAt(crowds: readonly Crowd[], counted: Counted, exposure: number): number {
  return crowds.reduce((sum, crowd) => sum + counted(crowd, exposure), 0);
}

/** The exposure at which so many of some crowds are counted, as a logarithm. That is where all are if there are fewer. */
function whereSeen(crowds: readonly Crowd[], counted: Counted, wanted: number): number {
  let low = Math.min(...crowds.map((crowd) => crowd.low));
  let high = Math.max(...crowds.map((crowd) => crowd.high));
  let [atLow, atHigh] = [countedAt(crowds, counted, low), countedAt(crowds, counted, high)];
  if (atHigh <= wanted) return high;
  for (let step = 0; step < HALVINGS; step += 1) {
    const middle = (low + high) / 2;
    const there = countedAt(crowds, counted, middle);
    if (there > wanted) [high, atHigh] = [middle, there];
    else [low, atLow] = [middle, there];
  }
  // What is left is so short that it is as good as straight.
  return atHigh > atLow ? low + ((high - low) * Math.max(0, wanted - atLow)) / (atHigh - atLow) : low;
}

const HALVINGS = 13;

/**
 * Which share of the members of a shell is seen at an exposure, by how far that is over the one at which all of them are,
 * as a logarithm. And how much light all of those give together, against that of as many of the faintest as there are in
 * the shell, at the exposure at which all are seen. It is the law of the crowd, put so that it takes few powers of e.
 */
function whatIsSeen({ count, greatest, least, most, power }: Fall): {
  readonly share: (over: number) => number;
  readonly light: (over: number) => number;
} {
  const all = Math.log(1 + (count - 1) / greatest);
  // Where all give the same, all of them come into sight nearly at once.
  const times = power < 0 ? Math.min(MOST_AT_ONCE, -1 / power) : MOST_AT_ONCE;
  /** The logarithm of 1 and how many times the greatest there are of those that are seen. */
  const seen = (over: number) => Math.max(0, Math.min(all, all + times * over));
  const rises = Math.abs(1 + power) < 1e-3 ? 1e-3 : 1 + power;
  return {
    share: (over) => (over >= 0 ? 1 : ((Math.exp(seen(over)) - 1) * greatest) / count),
    light: (over) => {
      const given = (most * greatest * (Math.exp(rises * seen(over)) - 1)) / (rises * count);
      return Math.exp(over) * (given / least);
    },
  };
}

const MOST_AT_ONCE = 40;

/** Of a few, so large a share is shown. The others would only be as bright as those in a crowd by being drawn too bright. */
const OF_FEW = 1 / 3;

/**
 * Once all members about as far away as each other are in sight, each of them counts for so much more for every time that
 * the exposure grows by a factor of e. So a full picture is not drawn far too bright for the sake of a few more.
 */
const TOO_BRIGHT = 0.4;

/** So many shells are laid round the eye. Each is so many times larger than the one before. */
const SHELLS = 24;

function shellsOf({ law, radius, eye, left }: Shining, { least, count }: Fall, taken: Taken): Shell[] {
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
    const all = Math.log((4 * Math.PI * FAINTEST.star * (middle * radius) ** 2) / (least * left));
    return { much: much * held, all, laid: 0 };
  });
}

/**
 * The same where only what lies about as deep as the middle of the picture shows. It goes by how closely its members lie,
 * as if the eye stood amid them. So whoever looks past a web sees nothing, and no picture is drawn brighter for that.
 */
function shellsInFocus(
  { radius, left, beside = 0 }: Shining,
  { least, count }: Fall,
  { away, deep }: Focus,
  { share, perspective, halves: [aside, up] }: Taken,
): Shell[] {
  const near = Math.max(0, away - 2 * deep);
  const range = away + 2 * deep - near;
  const thick = range / SHELLS;
  // They are looked for before it and behind it too.
  const around = (3 * count * thick * (1 + (2 * beside) / range)) / (4 * Math.PI);
  return Array.from({ length: SHELLS }, (_, at) => {
    const middle = near + (at + 0.5) * thick;
    const off = (middle - away) / deep;
    const much = (count * share * 3 * middle * middle * thick) / IN_WEB;
    const seenFrom = Math.max(middle, NEAREST * away) * radius;
    const all = Math.log((4 * Math.PI * FAINTEST.inWeb * SHOWS * seenFrom ** 2) / (least * left));
    // All of its members would fill a ball with radius 1.
    const [across, high] = [2 * middle * perspective * aside, 2 * middle * perspective * up];
    const laid = around * (across + 2 * beside) * (high + 2 * beside);
    return { much, all: all + off * off, laid: laid / (ROOM.eighths * TOGETHER) };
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
  // One that takes a twentieth of the picture counts half. A smaller one may burn out, as a star does.
  const fills = wide ** 4 / (wide ** 4 + 0.05 ** 4);
  const all = (watts * skyOf(short, perspective)) / (4 * Math.PI * radius * radius);
  return (outside * fills * all * coverAtHalf(law)) / FULL_THING;
}

/** How far the eye stands from a disc, or from the inner part of a ball, in radii. */
function heightOver(law: Law, [x, y, z]: Vector): number {
  if (law.sort !== 'disc') return Math.max(0, lengthOf([x, y, z]) - INNER);
  return Math.hypot(z, Math.max(0, Math.hypot(x, y) - INNER));
}

const INNER = 0.7;
