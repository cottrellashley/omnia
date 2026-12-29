import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import type { Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { AxesSeen, Spot } from '../plan/plan.ts';
import type { Cut, CutFrom, LabelSeen, Opening, SampleSeen, SamplesSeen } from '../plan/samples.ts';
import type { ThrownBack } from '../plan/shapes.ts';
import { halvesOf } from './shares.ts';
import {
  type Axes,
  asLongitude,
  eachInto,
  into,
  lengthOf,
  lookingFrom,
  NO_WAY,
  plain,
  plus,
  shorterWay,
  times,
  turnedLeft,
  UPRIGHT,
  type Vector,
} from './vectors.ts';
import { goneFrom, inFull, softly } from './widths.ts';

/*
 * What a view shows of matter from within, by decision note D-0112. It follows from the way down, from the width and from
 * the side that a visitor has turned to, and from nothing else. So a zoom shows the same going in and coming out.
 *
 * Each step of a way down lies in the one before it. The first lies in the surface of something, and whoever draws that
 * says how it is seen.
 */

const { opensAtReaches: OPENS, blockOpensAtReaches: BLOCK, hidesAtReaches: HIDES } = limits.pictures.sample;

/** How the surface is seen that the first sample lies in. */
export interface FromOutside extends FromSide {
  /** The way to the light that falls on it, where any does. It is 1 long. */
  readonly lamp?: Spot;
  /** The colour of that very surface in white light, where it is known. The first sample keeps it. */
  readonly colour?: ThrownBack;
}

/** How an eye looks at something. */
export interface FromSide {
  /** The side that it looks from, along the axes of the ground: east, north and up. In space they are those of the thing. */
  readonly side: Pair;
  /** How far the picture is turned to the left from where the up of that side is at its top, in degrees. */
  readonly turned?: number;
}

/** How a picture sees matter from within. The side is the one that a visitor has turned to. */
export interface ViewWithin extends FromSide {
  /** How wide the picture is at the first sample, in metres. */
  readonly width: number;
  /** Where that is drawn: so far to the right of the middle of the picture and so far up, in widths. Without this, there. */
  readonly at?: readonly [right: number, up: number];
  /** How the samples lie on the ground: the way along the surface, the way up along it, and the way out of it. */
  readonly lies?: Axes;
  /** How the surface is seen. What floats in space lies in none, and comes out of the dark. */
  readonly outside?: FromOutside;
  /** How much perspective the picture has round it. Without this, as much as any has in space. */
  readonly perspective?: number;
  /**
   * How much of the samples shows at all, from 0 to 1. Without this, all of them do. They come and go with what a click has
   * chosen, and as a hand takes them out of the picture.
   */
  readonly share?: number;
}

/** The way to the lamp once nothing of the surface is left: from the left, from above, and from before. */
const LAMP: Spot = scaledTo1([-0.48, 0.62, 0.62]);

/*
 * The way into the first sample, in its reaches. A block that was cut out looks as the surface round it does. So that takes
 * on its fine look, from the middle of its face outward. Then the surface sinks back round the block, and the block comes
 * out of it. Of any other sample the face comes in where nothing can be told on it yet, and grows until all of it shows.
 * Where the surface looks like such a heap by itself, it covers the heap until then.
 *
 * The surface goes into the dusk round both, from the edges of the picture inward. The sample goes over to a light of its
 * own, seen as a camera sees what is close. Once as good as nothing is left of the surface, a visitor can turn it.
 */
const FINE = [BLOCK, 9] as const;
const SPREADS = [BLOCK, 11] as const;
const SINKS = [7, 2.7] as const;
const PARTS = [6, 4.2] as const;
const SHOWS = [OPENS, 28] as const;
const RISES = [16, 8] as const;
const GROWS = [12, 6] as const;
const DARKENS = [15, 4] as const;
const CLOSES = [9, 3] as const;
const LEFT = [3.9, 2.6] as const;
const LIT_ALONE = [4.6, 2.4] as const;
const TURNS = [3, 1.8] as const;
/** The width at which that begins, as a share of the one at which the sample begins to show. */
export const TURNS_FROM = TURNS[0] / OPENS;
/** What is drawn in ink and colour round it goes over to what a camera sees. */
const TURNS_NATURAL = [36, 8] as const;
/** A light that stands lower over the surface than this counts for less, as a sine. From behind it does not count at all. */
const GRAZES = 0.2;
/** How far the face shows from its middle, before and after it has grown. */
const FACE = [0.5, 3] as const;
/** How far the fine look of the sample shows over the surface from there: at first, and once it is all over the picture. */
const SPREAD = [8, 60] as const;
/** How far the surface lies over the face at first, and how deep under it at the end, in reaches. */
const SUNK = [-0.004, 1] as const;
/** How far above that it lies over a heap that it looks like, before that rises. Then the heap comes out thing by thing. */
const LIFTED = [0.3, 0] as const;
/** How far from the middle of the face the light on the surface reaches: before the dusk comes in, and at the end, in widths. */
const LIGHT = [1.3, 0.36] as const;

/** The middle of the picture goes from the middle of a sample to its pin between these widths, in its reaches. */
const SLIDES = [HIDES, 0.5] as const;

/** What a sample is made of has come in after this part of the way in to it. */
const THINGS_IN = 0.38;
/** What fills it comes in between these two parts of the way, */
const FILLS_IN = [0.5, 0.8] as const;
/** and the colours of the whole picture go over between these two. */
const GOES_OVER = [0.4, 0.9] as const;
/**
 * What floats in space may open into a glow. So the opening is all dark in its middle, and no wider than the sample, before it
 * goes out to the corners.
 */
const FLOATS_FREE = [0.36, 0.66] as const;
const FLOATS_WIDE = [0.6, 1] as const;
/** How far that opening goes out before, in reaches. It is half gone where the sample ends. */
const FLOATS_FIRST = 1.6;
/** Up to this part of its radius an opening is quite open. From there on it thins out. */
const QUITE_OPEN = 0.25;

/** How far down a view has come: which step it shows, and how far that one has opened in the one before it. */
interface Depth {
  readonly at: number;
  /** From 0 to 1. At 1 nothing is left of the one before it. */
  readonly opened: number;
}

/** Which steps a view shows: the deepest that it has come to, and the one before it for as long as that is not hidden. */
export function stepsAt(
  steps: readonly StepDown[],
  width: number,
): { readonly from: number; readonly to: number } | undefined {
  const depth = depthAt(steps, width);
  return depth && { from: depth.opened < 1 && depth.at > 0 ? depth.at - 1 : depth.at, to: depth.at };
}

/** What a view shows of a way down, or nothing where it is still too wide for the first step. */
export function samplesIn(way: WayDown, view: ViewWithin, window: Window): SamplesSeen | undefined {
  const { steps } = way;
  const [depth, seenSteps] = [depthAt(steps, view.width), stepsAt(steps, view.width)];
  if (!depth || !seenSteps) return undefined;
  const { from, to } = seenSteps;
  const axes = axesFor(steps, view);
  const alone = litAlone(steps, view);
  const flat = perspectiveOf(steps, view);
  const cutFrom = from === 0 ? cutFromIn(way, view) : undefined;
  const shown = steps.slice(from, to + 1).map((step, nth): SampleSeen => {
    return {
      specimen: step.specimen,
      page: step.page,
      at: placed(axes, view, pinFrom(steps, from + nth, view.width)),
      reach: step.reach / view.width,
      axes: axesSeen(axes),
      ...(nth === 0 && cutFrom && { cutFrom }),
    };
  });
  const opening = from < to ? openingOf(steps, depth, view, window, axes, flat) : undefined;
  const cut = alone < 1 ? cutOf(way, view, axes, alone) : laidOver(way, depth, view, window);
  const natural = naturalIn(steps, view);
  return {
    samples: shown,
    ...(opening && { opening }),
    ...(cut && { cut }),
    perspective: flat,
    lamp: lampFor(view, axes, alone),
    natural,
    used: usedTo(view, natural),
  };
}

/** How far the picture has gone from ink and colour to what a camera sees. It has before the surface goes dark. */
function naturalIn(steps: readonly StepDown[], { width, share = 1 }: ViewWithin): number {
  const { reach } = steps[0] as StepDown;
  const [from, to] = TURNS_NATURAL;
  return share * softly(goneFrom(Math.min(from * reach, opensAt(steps, 0)), to * reach, width));
}

/**
 * How many times as much light the eye lets in. A drawn ground is as light at every hour of the day, and one that a camera sees
 * is not. So where the lamp stands low, snow would go grey as the one goes over into the other, and white again by the lamp of
 * the sample. An eye gets used to a low lamp instead. It does not turn night into day.
 */
function usedTo({ outside, lies }: ViewWithin, natural: number): number {
  if (!outside?.lamp) return 1;
  // No hand turns the surface, so this looks at it as it lies there.
  const rise = dot(outside.lamp, seen(axesSeenFrom(outside.side, outside.turned, lies), [0, 0, 1]));
  const times = Math.max(1, USED_TO / Math.max(rise, LOWEST));
  return 1 + natural * softly(partOf(rise, 0, LOWEST)) * (times - 1);
}
/** How high a lamp stands whose light an eye takes as it is, and the lowest one that it gets used to in full. Both are sines. */
const [USED_TO, LOWEST] = [0.7, 0.12] as const;

/** How much perspective the picture has. A sample that lies in a flat view of the ground is as flat, until it stands alone. */
function perspectiveOf(steps: readonly StepDown[], view: ViewWithin): number {
  const { outside, perspective = outside ? 0 : inFull() } = view;
  if (!outside) return perspective;
  const alone = litAlone(steps, view);
  return perspective + (inFull() - perspective) * alone;
}

/** The way to the lamp: to that of the surface at first, and to its own once the sample stands alone. */
function lampFor({ outside }: ViewWithin, axes: Axes, alone: number): Spot {
  const { lamp } = outside ?? {};
  if (!lamp || alone === 1) return LAMP;
  const falls = softly(partOf(dot(lamp, seen(axes, [0, 0, 1])), 0, GRAZES));
  return between(LAMP, lamp, falls * (1 - alone));
}

/** The words that a view shows, each at its place in the picture. */
export function wordsIn(steps: readonly StepDown[], view: ViewWithin): LabelSeen[] {
  const depth = depthAt(steps, view.width);
  if (!depth) return [];
  const axes = axesFor(steps, view);
  const flat = perspectiveOf(steps, view);
  const { words, reach } = steps[depth.at] as StepDown;
  return words.flatMap(({ names, at, widest = HIDES * reach, narrowest = 0 }) => {
    // They come and go within half a doubling of the width at either end.
    const comes = goneFrom(widest, widest / EDGE, view.width);
    const goes = narrowest > 0 ? goneFrom(narrowest * EDGE, narrowest, view.width) : 0;
    const strength = softly(comes) * (1 - softly(goes)) * depth.opened * (view.share ?? 1);
    const middle = middleFrom(steps, depth.at, view.width);
    const place = placed(axes, view, plus(middle, times(1 / view.width, at)));
    const near = 1 - flat * place[2];
    if (strength <= 0 || near <= 0) return [];
    return [{ names, at: [place[0] / near, place[1] / near], strength }];
  });
}

const EDGE = Math.SQRT2;

/** The deepest step that a view has come to, and how far that one has opened. */
export function depthAt(steps: readonly StepDown[], width: number): Depth | undefined {
  const at = steps.findLastIndex((_, at) => width < opensAt(steps, at));
  if (at < 0) return undefined;
  return { at, opened: goneFrom(opensAt(steps, at), hidesAt(steps, at), width) };
}

/** The width at which a step begins to show. It waits until the one that it lies in has hidden the one before. */
function opensAt(steps: readonly StepDown[], at: number): number {
  const { reach, isBlock } = steps[at] as StepDown;
  if (at > 0) return Math.min(OPENS * reach, hidesAt(steps, at - 1));
  return (isBlock ? BLOCK : OPENS) * reach;
}

/**
 * How far a zoom leads into the first sample and nowhere else. It does not before that begins to show, and it does in full at
 * half that width.
 */
export function ledInto(steps: readonly StepDown[], width: number): number {
  const opens = opensAt(steps, 0);
  return softly(goneFrom(opens, opens / 2, width));
}

function hidesAt(steps: readonly StepDown[], at: number): number {
  return HIDES * (steps[at] as StepDown).reach;
}

function openingOf(
  steps: readonly StepDown[],
  { at, opened }: Depth,
  view: ViewWithin,
  window: Window,
  axes: Axes,
  flat: number,
): Opening {
  const [right, up, toward] = placed(axes, view, middleFrom(steps, at, view.width));
  const near = 1 - flat * toward;
  return {
    middle: [right / near, up / near],
    radius: openTo((steps[at] as StepDown).reach / view.width, partOf(opened, FILLS_IN[0], 1), view, window),
    things: softly(partOf(opened, 0, THINGS_IN)),
    fills: softly(partOf(opened, ...FILLS_IN)),
    mixed: softly(partOf(opened, ...GOES_OVER)),
  };
}

/**
 * How far out a step has opened that reaches so many widths, after a part of the way that this takes. At the end it is quite
 * open past the corners of the picture.
 */
function openTo(reach: number, gone: number, view: ViewWithin, window: Window, first = 1): number {
  const widest = (HIDES * toTheCorners(view, window)) / QUITE_OPEN;
  return reach * (first + (widest - first) * softly(gone));
}

/** How the first sample still lies in the surface that it is cut from. */
function cutOf(way: WayDown, view: ViewWithin, axes: Axes, alone: number): Cut {
  const { steps } = way;
  const { width, share = 1 } = view;
  const { reach, top = 0, isBlock } = steps[0] as StepDown;
  const gone = ([from, to]: readonly [number, number]) => softly(goneFrom(from * reach, to * reach, width));
  const between = ([from, to]: readonly [number, number], share: number) => {
    return (reach / width) * (from + (to - from) * share);
  };
  return {
    middle: placed(axes, view, plus(middleFrom(steps, 0, width), [0, 0, top / width])),
    out: seen(axes, [0, 0, 1]),
    radius: between(FACE, gone(GROWS)),
    spread: between(SPREAD, gone(isBlock ? SPREADS : SHOWS)),
    shows: share * gone(isBlock ? FINE : SHOWS),
    dusk: share * gone(DARKENS),
    lit: LIGHT[0] * (LIGHT[1] / LIGHT[0]) ** gone(CLOSES),
    rest: 1 - share * gone(LEFT),
    kept: 1 - alone,
    sunk: between(SUNK, gone(SINKS)),
    ...(!isBlock && { lifted: between(LIFTED, gone(RISES)) }),
    stays: 1 - gone(PARTS),
    ...ownColour(way),
  };
}

/** What the first sample keeps of the surface that it is cut from. What floats in space is cut from none. */
function cutFromIn({ outside }: WayDown, view: ViewWithin): CutFrom | undefined {
  if (!outside || !view.outside) return undefined;
  const { colour } = view.outside;
  return { wash: outside.wash, ...(colour && { colour }) };
}

/**
 * How the first sample is laid over all else where no surface is left that it is cut from. What floats in space lies in
 * none from the start. It opens out of its middle into whatever is there, such as a glow that fills everything, as each
 * further sample does in the one before it.
 */
function laidOver(way: WayDown, depth: Depth, view: ViewWithin, window: Window): Cut | undefined {
  const { width, at: [right, up] = IN_THE_MIDDLE, outside, share = 1 } = view;
  const opened = outside || depth.at > 0 ? 1 : depth.opened;
  if (opened === 1 && share === 1) return undefined;
  const { reach } = way.steps[0] as StepDown;
  return {
    // As if the surface went through its middle, and faced the eye.
    middle: [right, up, 0],
    out: [0, 0, 1],
    radius: openTo(reach / width, partOf(opened, ...FLOATS_WIDE), view, window, FLOATS_FIRST),
    shows: share * softly(partOf(opened, 0, THINGS_IN)),
    dusk: outside ? share : 0,
    lit: LIGHT[1],
    rest: 1 - share * softly(partOf(opened, ...FLOATS_FREE)),
    kept: 0,
    ...ownColour(way),
  };
}

const IN_THE_MIDDLE = [0, 0] as const;

/** How far the furthest corner of the picture lies from where the samples are drawn, in widths. */
function toTheCorners({ at = IN_THE_MIDDLE }: ViewWithin, window: Window): number {
  const [aside, above] = halvesOf(window);
  return Math.hypot(aside + Math.abs(at[0]), above + Math.abs(at[1]));
}

function ownColour({ outside }: WayDown): Pick<Cut, 'wash' | 'rough'> {
  return { wash: outside?.wash ?? '#808080', rough: outside?.rough ?? 1 };
}

function partOf(gone: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (gone - from) / (to - from)));
}

/** How far the first sample has gone over from the light of the surface to its own. */
function litAlone(steps: readonly StepDown[], view: ViewWithin): number {
  return outOfSurface(steps, view, LIT_ALONE);
}

/** How far the turning of a visitor counts. Where a surface still shows, the sample lies in it as it was cut. */
export function turnsFreely(steps: readonly StepDown[], view: ViewWithin): number {
  return outOfSurface(steps, view, TURNS);
}

function outOfSurface(
  [first]: readonly StepDown[],
  { width, outside }: ViewWithin,
  [from, to]: readonly [number, number],
): number {
  return outside && first ? softly(goneFrom(from * first.reach, to * first.reach, width)) : 1;
}

/** The side from which every step is seen. On the way in from a surface it goes over to that of the visitor. */
export function sideSeen(steps: readonly StepDown[], view: ViewWithin): Pair {
  const { side, outside } = view;
  if (!outside) return side;
  const free = turnsFreely(steps, view);
  const [longitude, latitude] = outside.side;
  return [
    asLongitude(longitude + free * shorterWay(side[0] - longitude)),
    latitude + free * (side[1] - latitude),
  ];
}

/** Right, up and the way to the eye, along the axes of the samples. */
function axesFor(steps: readonly StepDown[], view: ViewWithin): Axes {
  const { outside, turned = 0, lies } = view;
  const free = turnsFreely(steps, view);
  const left = outside ? (1 - free) * (outside.turned ?? 0) + free * turned : turned;
  return axesSeenFrom(sideSeen(steps, view), left, lies);
}

function axesSeenFrom(side: Pair, turned = 0, lies?: Axes): Axes {
  const eye = turnedLeft(lookingFrom(side), turned);
  return lies ? eachInto(lies, eye) : eye;
}

/** Where the middle of a step lies from the middle of the picture, in widths, along the axes of the samples. */
function middleFrom(steps: readonly StepDown[], at: number, width: number): Vector {
  // What the picture has left behind is so far away in widths that nothing could be counted from there. So each step on
  // the way adds only what the middle of the picture still has to go to it.
  let middle = NO_WAY;
  for (const [nth, step] of steps.entries()) {
    const slid = slidIn(step, width);
    if (nth < at) middle = plus(middle, times((1 - slid) / width, nextOf(step)));
    else middle = plus(middle, times(-slid / width, nextOf(step)));
    if (nth === 0 && step.top !== undefined)
      middle = plus(middle, times(-(1 - slid) / width, [0, 0, step.top]));
  }
  return middle;
}

/** Where the pin of a step lies, which is where the way goes on. The last one has it in its middle. */
function pinFrom(steps: readonly StepDown[], at: number, width: number): Vector {
  return plus(middleFrom(steps, at, width), times(1 / width, nextOf(steps[at] as StepDown)));
}

function nextOf({ next = NO_WAY }: StepDown): Vector {
  return next;
}

/** How far the middle of the picture has gone from the middle of a step to its pin. */
function slidIn({ reach, next }: StepDown, width: number): number {
  if (!next) return 0;
  const [from, to] = SLIDES;
  return softly(goneFrom(from * reach, to * reach, width));
}

/** A way along the axes of the samples, as the eye sees it. */
function seen(axes: Axes, way: Vector): Spot {
  return plain(into(axes, way));
}

/** Where a place is seen that is told along the axes of the samples, from where the picture shows the first of them. */
function placed(axes: Axes, { at: [right, up] = IN_THE_MIDDLE }: ViewWithin, place: Vector): Spot {
  return plain(plus([right, up, 0], into(axes, place)));
}

function axesSeen(axes: Axes): AxesSeen {
  return [seen(axes, [1, 0, 0]), seen(axes, [0, 1, 0]), seen(axes, [0, 0, 1])];
}

/** On the shorter way from one direction to another, both 1 long. */
function between(from: Spot, to: Spot, share: number): Spot {
  return scaledTo1(plus(times(1 - share, from), times(share, to)));
}

function scaledTo1(way: Vector): Spot {
  return times(1 / lengthOf(way), way);
}

/** A drag over a sample turns it by so many degrees for each width that the hand goes. */
const A_WIDTH = 180;

/** The side that a visitor has turned to after a drag. Near the surface the hand does as little as the turn counts. */
export function turnedBy(
  [longitude, latitude]: Pair,
  [right, up]: readonly [right: number, up: number],
): Pair {
  return [asLongitude(longitude - right * A_WIDTH), Math.min(90, Math.max(-90, latitude - up * A_WIDTH))];
}

/**
 * How samples lie in a surface, from the way out of it, all along the axes of the ground: east, north and up. The way up
 * along the surface is theirs too. On level ground that is north.
 */
export function liesIn(out: Vector): Axes {
  const level = Math.hypot(out[0], out[1]);
  if (level < LEVEL)
    return out[2] > 0
      ? UPRIGHT
      : [
          [1, 0, 0],
          [0, -1, 0],
          [0, 0, -1],
        ];
  const along: Vector = [-out[1] / level, out[0] / level, 0];
  return [along, cross(out, along), out];
}

/** A surface that leans by less than this, as a share, is level. */
const LEVEL = 1e-6;

/** For whoever says how a surface is seen: the way to a light in the picture, from the axes of the ground. */
export function lampSeen(side: Pair, light: Pair): Spot {
  return seen(lookingFrom(side), directionOf(light));
}
