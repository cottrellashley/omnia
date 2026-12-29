import type { Fall } from '../../contract/crowds.ts';
import { coverAt, coverAtHalf, type Law, measured, shareBelow } from '../../contract/laws.ts';
import { IN_CELL } from '../../contract/members.ts';
import type { Focus } from '../plan/plan.ts';
import { coreOf, FAINTEST, FULL, NEAREST, ROOM, skyOf, TOGETHER } from '../plan/space.ts';
import { mixedOf, type Partly } from './partly.ts';
import type { Halves } from './shares.ts';
import { lengthOf, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

/*
 * How bright the lights of space are drawn.
 *
 * An eye gets used to what it sees, and so does a picture. It shows as many stars as look well, whether they are the
 * suns round a planet or all the galaxies there are. So there is one number for a picture: how bright a light of one watt
 * is drawn that is one metre away. It follows from where the eye stands. What is close beside the picture counts as well, so
 * nothing changes the light of all at once as it comes in from there. What lies well beside it counts for nothing.
 */

/** Something that shines in a picture, whether it is a great many things or a gas. */
export interface Shining {
  /** The thing that it is a part of, if that has several. */
  readonly of?: string;
  readonly law: Law;
  /** The radius of its spread, in metres. */
  readonly radius: number;
  /** Where the eye stands, along its axes and in shares of its radius. */
  readonly eye: Vector;
  /** The share of it that is there. */
  readonly there: number;
  /** Whether that share grows less. */
  readonly goes?: boolean;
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
  /** How far beside the picture its members have to be looked for, in radii of its spread. */
  readonly beside?: number;
  /** The share of its light that lies in a disc, where that is not all of it. The rest looks the same from every side. */
  readonly flat?: number;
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
const IN_WEB = 40_000;

/** How bright a thing that fills the picture is drawn at the distance from its middle that half of it lies within. */
const FULL_THING = 1;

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
   * How many times its own light something is drawn with. That is more than once for a web behind a bright galaxy. It is
   * less than once for what is only there in part, for a gas that the eye stands within among stars, and for a galaxy that is
   * one of many in a picture and would burn out in it.
   */
  readonly times: (one: Shining) => number;
  /**
   * The share of its light that all of a thing is drawn with, so that it is no brighter than looks well. A picture goes by what
   * fills it. So a galaxy that is one of many in it holds itself back, and not all the others.
   */
  readonly timesIn: (of: string) => number;
}

/**
 * A picture is as bright as looks well for what it shows. Something may be so bright that even a little of it changes the
 * light of all at once. So while only a part of it is there, the picture is mixed of the one that has it and the one that
 * has none of it.
 */
export function exposureOf(all: readonly Shining[], taken: Taken, byLamps: number): Exposure {
  const crowds = all.flatMap((one) => crowdIn(one, taken) ?? []);
  const parts = all.map((one): InMix => {
    const crowd = crowds.find(({ of }) => of === one);
    return { ...one, ...partOf(one), ...glareOf(one, taken), crowd };
  });
  // Behind all else lie the web and the lamps. Neither changes while a thing comes or goes.
  const byWebs = byCount(crowdsOf(parts.filter(({ focus }) => focus)));
  const lamps = Math.max(byLamps > 0 ? 1 / byLamps : 0, ...parts.map(asLamp));
  const { exposure, lit } = mixedOf(parts, (has) => {
    const some = parts.filter((_, at) => has[at]);
    return exposureWith(some, byWebs, lamps);
  });
  /** How bright so much of a part would be drawn, against how bright looks well. */
  const glareOfPart = (at: number, there: number) => {
    const { full, outside } = parts[at] as InMix;
    return exposure * (lit[at] ?? 1) * there * full * outside;
  };
  /** The same of each thing, all that it is made of together. */
  const glares = new Map<string, number>();
  for (const [at, { of, there }] of all.entries()) {
    if (of !== undefined) glares.set(of, (glares.get(of) ?? 0) + glareOfPart(at, there));
  }
  const timesIn = (of: string, more = 0) => 1 / Math.max(1, (glares.get(of) ?? 0) + more);
  const litOf = (one: Shining) => {
    const at = all.indexOf(one);
    const light = lit[at] ?? 1;
    if (one.of === undefined) return light;
    // Those of the mix that have a part have more of it than is there yet. It is held back as it is for them, from the
    // first of it on. Otherwise it would be as bright as looks well at once, and stay so while the rest of it comes.
    return light * timesIn(one.of, glareOfPart(at, (parts[at] as InMix).there - one.there));
  };
  const inWebs = exposure > 0 ? lightInWebs(crowds, Math.log(exposure)) : 1;
  const melts = new Map(crowds.map((crowd) => [crowd.of, heldBack(crowd, crowds, exposure)]));
  /** The exposure that a crowd is seen at, as a logarithm. Behind a galaxy, a web is drawn brighter than its own light. */
  const seenBy = ({ of }: Crowd) => {
    const drawn = exposure * of.left * (melts.get(of) ?? 1) * litOf(of);
    return Math.log(drawn) + (of.focus ? Math.log(inWebs) : 0);
  };
  const shown = (crowd: Crowd) => crowd.of.strength * crowd.of.there * crowd.seenAt(seenBy(crowd));
  const shownOfAll = crowds.reduce((sum, crowd) => sum + shown(crowd), 0);
  const starless = starlessIn(crowds.map(({ of }) => of));
  return {
    all: exposure,
    held: (one) => {
      const crowd = crowds.find(({ of }) => of === one);
      if (!crowd || exposure === 0) return 1;
      const own = shown(crowd);
      const few = own > 0 ? 1 + (HARDLY_ANY * (shownOfAll / own)) ** 2 : MOST_HELD;
      // A plan goes from one thread to another as plain numbers, and none of those is without end.
      return Math.min(MOST_HELD, few * timesOfPart(crowd, seenBy(crowd)));
    },
    times: (one) => {
      const times = (one.focus ? inWebs : 1) * (melts.get(one) ?? 1) * litOf(one);
      return one.members ? times : times * inFog(glareOf(one, taken), starless, exposure * times);
    },
    timesIn,
  };
}

/**
 * The share of its light that a gas is drawn with at an exposure. From outside that is all of it. An eye within it would see
 * nothing but a fog, far brighter than all the stars, so there it is drawn as a faint one. Where no stars are, the fog is all
 * there is to see: the young universe glows on every side of an eye within it.
 */
function inFog({ full, outside }: Glare, starless: number, exposure: number): number {
  const most = outside + (1 - outside) * FOG ** (1 - starless);
  return (1 + ((exposure * full) / most) ** 4) ** (-1 / 4);
}

/** How bright a gas is drawn at the most for an eye that stands within it, as a share of what is borne from outside. */
const FOG = 0.02;

/** Something that shines, as those parts of the mix see it that have it. So much of it as they have is there for them. */
interface InMix extends Shining, Partly, Glare {
  readonly goes: boolean;
  readonly crowd: Crowd | undefined;
}

/**
 * As much of the mix has a cloud as is there of it, and has all of it. The members of a swarm come one by one, the greatest
 * first. So the mix goes over only until a tenth of them is there, and from then on all of it has as many as there are. A
 * web comes in point by point from the first, behind whatever else there is.
 */
function partOf({ there, goes = false, members, focus }: Shining): Partly & Pick<Shining, 'there'> {
  if (focus) return { share: 1, goes, there };
  const least = members ? A_TENTH : 1;
  return { share: Math.min(1, there / least), goes, there: Math.max(there, least) };
}

const A_TENTH = 0.1;

/**
 * All swarms of a picture together show as many members as look well, and what glows is no brighter than looks well. Of
 * what is hardly there, or hardly drawn, little counts. So nothing changes the light of all at once as it comes.
 *
 * What lies in a web counts by how large it looks. A galaxy has a million times as many stars as fill a picture, and of the web
 * behind it hardly any galaxies may lie in one. So as a galaxy looks smaller, the web takes over by even steps of how many
 * times brighter that makes the picture. Where there is no swarm at all, the picture goes by its lamps in the same way.
 *
 * An eye within a gas goes by the stars that it sees there, and by the gas itself where there are none. While stars come, the
 * picture goes over from the one to the other by even steps too.
 */
function exposureWith(all: readonly InMix[], byWebs: number, lamps: number): number {
  const largest = Math.max(0, ...all.map(({ focus, strength, fills }) => (focus ? 0 : strength * fills)));
  if (byWebs > 0 && largest === 0) return byWebs;
  const weighed = all.map((one) => {
    return one.focus || byWebs === 0 ? one : { ...one, strength: (one.strength * one.fills) / largest };
  });
  const byMembers = byCount(crowdsOf(weighed));
  const starless = starlessIn(all.filter(({ crowd }) => crowd));
  const by = (glareOf: (one: InMix) => number) => {
    const glows = weighed.map((one) => ({ much: one.there * one.strength, glare: glareOf(one) }));
    const glares = glows.reduce((sum, { much, glare }) => sum + much * glare, 0);
    const dims = (byMembers > 0 ? 1 / byMembers : 0) + glares;
    const byThings = (dims: number) => (dims > 0 ? evenly(byWebs, 1 / dims, Math.min(1, largest)) : 0);
    if (lamps > 0) return evenly(1 / (lamps + glares), byThings(dims), Math.min(1, counted(all)));
    if (byWebs > 0) return byThings(dims);
    // What glows alone in the dark goes out as it goes, and is not made up for by a brighter picture.
    const shines = glows.reduce((sum, { much, glare }) => sum + (glare > 0 ? much : 0), 0);
    const brightest = Math.max(0, ...glows.map(({ much, glare }) => (much > 0 ? glare : 0)));
    return byThings(dims + Math.max(0, 1 - shines) * brightest);
  };
  return evenly(
    starless < 1 ? by(({ full, outside }) => full * outside) : 0,
    starless > 0 ? by(({ full }) => full) : 0,
    starless,
  );
}

/** Goes over from one exposure to another by even steps of how many times brighter that is. Of 0, there is none. */
function evenly(from: number, to: number, share: number): number {
  return from === 0 || to === 0 ? from || to : from ** (1 - share) * to ** share;
}

/** The crowds of some parts of a mix, with as much say as is there of each. */
function crowdsOf(all: readonly InMix[]): readonly Crowd[] {
  return all.flatMap(({ crowd, strength, there, left }) => {
    return crowd ? [{ ...crowd, says: strength * there * left }] : [];
  });
}

/**
 * How bright a small disc is as a lamp, for each unit of exposure: as bright as a star that gives as much, but where it takes
 * many pixels no brighter than looks well.
 */
function asLamp({ left, watts, radius, eye, bare }: InMix): number {
  return left === 0 ? Math.min(bare, watts / (4 * Math.PI * (radius * lengthOf(eye)) ** 2)) : 0;
}

/** The share of a picture that has no crowds of stars to show. Of a crowd that is hardly there, little counts. */
function starlessIn(crowds: readonly Shining[]): number {
  return Math.max(0, 1 - counted(crowds));
}

/** How much of a picture has something of all this to show. */
function counted(all: readonly Shining[]): number {
  return all.reduce(
    (sum, { there, strength, left }) => sum + strength * Math.min(1, there * left * SOUGHT),
    0,
  );
}

/**
 * How many times fainter than by its own light a web is drawn while it melts away. The picture grows brighter for the next
 * web as that comes, and what goes is then drawn no brighter than it would be by itself. So its last few crowds go out
 * quietly, and never as a string of blinding ones.
 */
function heldBack({ of }: Crowd, crowds: readonly Crowd[], exposure: number): number {
  const { focus, left } = of;
  if (!focus || left > WHOLE || exposure === 0) return 1;
  const web = crowds.filter((other) => other.of.focus?.deep === focus.deep);
  const byItself = byCount(web.map((crowd) => ({ ...crowd, says: crowd.says / crowd.of.left })));
  return Math.min(1, byItself / exposure);
}

/** What has more than this left of its light does not melt yet. */
const WHOLE = 0.999;

/** How many times brighter than elsewhere the members of a crowd have to be that is only there in part. */
function timesOfPart(crowd: Crowd, exposure: number): number {
  if (crowd.seenAt(exposure) <= SOUGHT) return 1;
  return Math.exp(exposure - whereSeen([crowd], ({ seenAt }, at) => seenAt(at), SOUGHT));
}

/**
 * How many times brighter than by their own light the webs are drawn. That is more than once where something else holds a
 * picture back, such as a galaxy that fills it.
 *
 * The web goes out as the eye comes in among the stars of a galaxy. Whoever is there sees none of it, and nobody looks for it.
 */
function lightInWebs(crowds: readonly Crowd[], exposure: number): number {
  const [webs, others] = [crowds.filter(({ of }) => of.focus), crowds.filter(({ of }) => !of.focus)];
  if (webs.length === 0) return 1;
  const looksWell = whereSeen(webs, (web, at) => web.says * web.fillAt(at), 1);
  const hasRoom = whereSeen(webs, (web, at) => web.says * web.laidAt(at), 1);
  const asked = Math.exp(exposure - Math.min(looksWell, hasRoom));
  const times = Math.min(MOST_TIMES, Math.max(1, asked ** -SLOWLY));
  const round = countedAt(others, (crowd, at) => crowd.says * amid(crowd.of) * crowd.seenAt(at), exposure);
  const amidStars = round / (round + A_FEW);
  const left = Math.min(1, Math.max(0, (GOES_OUT.none - amidStars) / (GOES_OUT.none - GOES_OUT.all)));
  return times * softly(left);
}

/** A web gets so many powers of ten brighter for each one that the picture gets darker than looks well for the web. */
const SLOWLY = 0.85;

/** It is never drawn more than so many times brighter. */
const MOST_TIMES = 200;

/** How far the eye has come in among the members of a swarm: 0 for one that sees it from outside, and 1 well within. */
function amid({ eye }: Shining): number {
  const [within, outside] = AMID;
  return 1 - softly(Math.min(1, Math.max(0, (lengthOf(eye) - within) / (outside - within))));
}

/** So many radii from the middle of a swarm the eye is well within it, and outside. */
const AMID = [0.4, 1.6] as const;

/** The eye is half among stars where it has so many round it, as a share of as many as look well in a picture. */
const A_FEW = 0.04;

/** All of a web is left up to the first of these shares, and none from the second up. */
const GOES_OUT = { all: 0.35, none: 0.7 } as const;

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
  /** How much say it has in how bright a picture is: as much as is there of it, is drawn, and has not melted away. */
  readonly says: number;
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
  const { members, there, strength, left } = one;
  const says = strength * there * left;
  if (!members || says === 0) return undefined;
  const shells = one.focus ? shellsInFocus(one, members, one.focus, taken) : shellsOf(one, members, taken);
  const most = shells.reduce((sum, { much }) => sum + much, 0);
  if (most === 0) return undefined;
  const { least, most: brightest, greatest } = members;
  const { all: seen, times, light } = whatIsSeen(members);
  const inOrder = shells.toSorted((a, b) => a.all - b.all);
  const first = (inOrder[0] as Shell).all;
  const whole = one.focus && wholeCells(one, one.focus, taken);
  const sum = (weight: (shell: Shell) => number) => sumOver(inOrder, weight, seen, times, members);
  const [much, laid] = [sum(({ much }) => much), sum(({ laid }) => laid)];
  const glows = one.focus ? glowInWeb(taken) : 0;
  return {
    of: one,
    says,
    most,
    seenAt: (exposure) => much(exposure, 0),
    fillAt: (exposure) => much(exposure, TOO_BRIGHT),
    laidAt: (exposure) => {
      const brighter = Math.max(0, Math.min(seen, seen + times * (exposure - first)));
      return laid(exposure, 0) * (whole?.(greatest * (Math.exp(brighter) - 1)) ?? 1);
    },
    glowAt: (exposure) => {
      return glows && shells.reduce((sum, { much, all }) => sum + glows * much * light(exposure - all), 0);
    },
    low: first - Math.log(brightest / least) - 1,
    high: (inOrder.at(-1) as Shell).all,
  };
}

/**
 * Adds up which share of the members of each shell is seen at an exposure, times what the shell weighs. Once all of a
 * shell are seen, it counts for `over` more for every time that the exposure grows by a factor of e.
 *
 * A search asks this some fifty times for each picture. From where the first member of a shell is seen to where all are,
 * the share grows as a power of the exposure. So what the shells come to together is worked out once, and nobody goes
 * through all of them again.
 */
function sumOver(
  shells: readonly Shell[],
  weight: (shell: Shell) => number,
  seen: number,
  times: number,
  { count, greatest }: Fall,
): (exposure: number, over: number) => number {
  const many = shells.length;
  const at = shells.map(({ all }) => all);
  /** What the shells before each of them weigh, and that times the exposures at which all of those are seen. */
  const [before, moments] = [[0], [0]];
  /** What each and those after it come to at the exposure at which all of its own are seen. Behind the last is nothing. */
  const from = [0];
  for (const [shell, one] of shells.entries()) {
    before.push((before[shell] as number) + weight(one));
    moments.push((moments[shell] as number) + weight(one) * one.all);
  }
  for (let shell = many - 1; shell >= 0; shell -= 1) {
    const further = shell + 1 < many ? (at[shell + 1] as number) - (at[shell] as number) : 0;
    from.push(weight(shells[shell] as Shell) + Math.exp(-times * further) * (from.at(-1) as number));
  }
  from.reverse();
  return (exposure, over) => {
    let whole = 0;
    while (whole < many && (at[whole] as number) <= exposure) whole += 1;
    let some = whole;
    while (some < many && (at[some] as number) < exposure + seen / times) some += 1;
    const full = before[whole] as number;
    // An exposure of nothing at all is a logarithm without end, and that times nothing is no number.
    const more = whole > 0 ? over * (exposure * full - (moments[whole] as number)) : 0;
    if (some === whole) return full + more;
    const first = at[whole] as number;
    const beyond =
      some < many ? Math.exp(-times * ((at[some] as number) - first)) * (from[some] as number) : 0;
    const grown = Math.exp(seen + times * (exposure - first)) * ((from[whole] as number) - beyond);
    return full + more + (greatest / count) * (grown - ((before[some] as number) - full));
  };
}

/** The exposure at which a picture shows as many members of some crowds together as look well, or 0 where it has none. */
function byCount(crowds: readonly Crowd[]): number {
  if (crowds.length === 0) return 0;
  const all = crowds.reduce((sum, { says, most }) => sum + says * most, 0);
  // Beside others, what is hardly there or hardly drawn has little say, however long looking for it takes.
  const drawn = Math.max(...crowds.map(({ says }) => says));
  // Where there are too few of them for a picture, only the greater ones are shown.
  const wanted = 1 - Math.exp(-OF_FEW * all);
  let at = whereSeen(crowds, ({ says, fillAt }, at) => says * fillAt(at), wanted);
  /** Goes down to where so many are counted, if there are more. */
  const noMoreThan = (counted: Counted, most: number, over = 0) => {
    if (countedAt(crowds, counted, at - over) > most) at = whereSeen(crowds, counted, most) + over;
  };
  noMoreThan(({ says, seenAt }, at) => (says / drawn) * seenAt(at), SOUGHT);
  noMoreThan(({ says, laidAt }, at) => (says / drawn) * laidAt(at), 1, Math.log(BRIGHTER));
  noMoreThan(({ says, glowAt }, at) => says * glowAt(at), 1);
  return Math.exp(at);
}

/**
 * How bright a picture is all over that shows as many members of a web as look well, each just bright enough to be seen.
 * It is counted against how bright looks well.
 */
function glowInWeb({ short, halves: [aside, up] }: Taken): number {
  const pixels = 4 * aside * up * short * short;
  return (IN_WEB * FAINTEST * SHOWS * 2 * Math.PI * coreOf(short) ** 2) / pixels / IN_WEB_FULL;
}

/** One that is only just bright enough does not show yet. So many times brighter, it shows in half of its light. */
const SHOWS = (1 + FULL) / 2;

/** A web is made up of points on black, so all of it together is no brighter than this. */
const IN_WEB_FULL = 0.08;

/**
 * Where there is no room on the chip for as many as look well, the others are drawn so many times brighter, and those that
 * would then come into sight are left out.
 */
const BRIGHTER = 2;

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
 * What is seen of the members of a shell, by how far the exposure is over the one at which all of them are, as a logarithm.
 * Seen are those of which there are as many as the greatest, times e to a power, less 1. That power is `all` where all are
 * seen, and goes down by `times` the logarithm. `light` is how much light those give together, against that of as many of
 * the faintest as there are in the shell, at the exposure at which all are seen. It is the law of the crowd, put so that
 * it takes few powers of e.
 */
function whatIsSeen({ count, greatest, least, most, power }: Fall): {
  readonly all: number;
  readonly times: number;
  readonly light: (over: number) => number;
} {
  const all = Math.log(1 + (count - 1) / greatest);
  // Where all give the same, all of them come into sight nearly at once.
  const times = power < 0 ? Math.min(MOST_AT_ONCE, -1 / power) : MOST_AT_ONCE;
  const rises = Math.abs(1 + power) < 1e-3 ? 1e-3 : 1 + power;
  return {
    all,
    times,
    light: (over) => {
      const seen = Math.max(0, Math.min(all, all + times * over));
      const given = (most * greatest * (Math.exp(rises * seen) - 1)) / (rises * count);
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

/**
 * Members are laid out by whole cells, and one that only touches the picture is laid out whole. The brighter its members
 * are, the wider is a cell. This says how many times as many are laid out for that, by how many members the swarm has that
 * are as bright as those that are seen.
 */
function wholeCells(
  { beside = 0 }: Shining,
  { away, deep }: Focus,
  { perspective, halves: [aside, up] }: Taken,
): (many: number) => number {
  const [a, b, c] = [
    2 * (away * perspective * aside + beside),
    2 * (away * perspective * up + beside),
    4 * deep + 2 * beside,
  ];
  const [room, sides, edges] = [a * b * c, a * b + b * c + c * a, a + b + c];
  return (many) => {
    const cells = Math.max(1, many / IN_CELL);
    const wide = CELL / Math.cbrt(cells);
    // All that the cells reach over, from the widest to the narrowest, against what is looked at.
    return 1 + (1.5 * wide * sides + 3 * wide ** 2 * edges + wide ** 3 * Math.log(cells)) / room;
  };
}

/** How wide the first cell of a web looks, in radii of its spread. It may be seen from any side, or from a corner. */
const CELL = 2.2;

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
    const all = Math.log((4 * Math.PI * FAINTEST * (middle * radius) ** 2) / least);
    return { much: much * held, all, laid: 0 };
  });
}

/**
 * The same where only what lies about as deep as the middle of the picture shows. It goes by how closely its members lie,
 * as if the eye stood amid them. So whoever looks past a web sees nothing, and no picture is drawn brighter for that.
 */
function shellsInFocus(
  { radius, beside = 0 }: Shining,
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
    const all = Math.log((4 * Math.PI * FAINTEST * SHOWS * seenFrom ** 2) / least);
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

interface Glare {
  /** How bright a thing is where it fills the picture, for each unit of exposure and against how bright it may be. */
  readonly full: number;
  /** From 0 for an eye that stands in the middle of it to 1. Whoever stands there sees its stars, and not a disc. */
  readonly outside: number;
  /** The same however small the thing looks. */
  readonly bare: number;
  /** How much the picture goes by it, by how large it looks. */
  readonly fills: number;
}

function glareOf({ law, radius, eye, watts, flat = 1 }: Shining, { short, perspective }: Taken): Glare {
  if (law.sort === 'web' || watts === 0) return { full: 0, outside: 1, bare: 0, fills: 1 };
  const over = heightOver(law, eye);
  const outside = (over * over) / (over * over + 0.15 ** 2);
  const all = (watts * skyOf(short, perspective)) / (4 * Math.PI * radius * radius);
  const bare = (all * coverAtHalf(law) * (1 + flat * (asideOf(law, eye) - 1))) / FULL_THING;
  const wide = 2 / (perspective * lengthOf(eye));
  return {
    full: bare * halfway(wide / BURNS_OUT, 4),
    outside,
    bare,
    fills: halfway(wide / FILLS, 2),
  };
}

/** 0 for nothing, half for 1, and all for what is many times that. The higher the power, the sooner it goes over. */
function halfway(times: number, power: number): number {
  return times ** power / (times ** power + 1);
}

/**
 * How many times brighter a disc looks from where the eye stands than from above. From its side a line of sight goes through
 * more of it. The dust in it hides some of that, so its brightness grows as the root of how much more there is.
 */
function asideOf(law: Law, eye: Vector): number {
  if (law.sort !== 'disc') return 1;
  return Math.hypot(eye[2] / lengthOf(eye), law.high / measured(law, 0, 1 / 2)) ** (-1 / 2);
}

/** A thing that looks half as large as this or less may burn out, as a star does. It is a share of the picture's short side. */
const BURNS_OUT = 0.01;

/** The picture goes half by a thing that looks as large as this, and by all that is around it for the other half. */
const FILLS = 0.15;

/** How far the eye stands from a disc, or from the inner part of a ball, in radii. */
function heightOver(law: Law, [x, y, z]: Vector): number {
  if (law.sort !== 'disc') return Math.max(0, lengthOf([x, y, z]) - INNER);
  return Math.hypot(z, Math.max(0, Math.hypot(x, y) - INNER));
}

const INNER = 0.7;
