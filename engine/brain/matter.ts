import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import type { Window } from '../../contract/view.ts';
import type { StepDown, WayDown } from '../../contract/way-down.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { AxesSeen, Spot } from '../plan/plan.ts';
import type { Cut, LabelSeen, Opening, SampleSeen, SamplesSeen } from '../plan/samples.ts';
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

const { opensAtReaches: OPENS, hidesAtReaches: HIDES } = limits.pictures.sample;

/** How the surface is seen that the first sample lies in. */
export interface FromOutside extends FromSide {
  /** The way to the light that falls on it, where any does. It is 1 long. */
  readonly lamp?: Spot;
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
 * The way into the first sample, in its reaches. Its face comes in where it is still small and nothing can be told on it.
 * It grows until all of it shows, and the surface goes dark round it. The sample goes over to a light of its own, seen as
 * a camera sees what is close. Once as good as nothing is left of the surface, a visitor can turn it.
 */
const SHOWS = [OPENS, 28] as const;
const GROWS = [10, 4.4] as const;
const DARKENS = [9, 3.2] as const;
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
/** How far the surface is lit at the end, in widths. */
const LAST_LIT = 0.5;

/** The middle of the picture goes from the middle of a sample to its pin between these widths, in its reaches. */
const SLIDES = [HIDES, 0.5] as const;

/** What a sample is made of has come in after this part of the way in to it. */
const THINGS_IN = 0.38;
/** What fills it comes in between these two parts of the way, */
const FILLS_IN = [0.5, 0.8] as const;
/** and the colours of the whole picture go over between these two. */
const GOES_OVER = [0.4, 0.9] as const;
/** Up to this part of its radius an opening is quite open. From there on it thins out. The same of a face, and of a light. */
const QUITE_OPEN = 0.25;
const QUITE_LIT = 0.35;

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
  const shown = steps.slice(from, to + 1).map((step, nth): SampleSeen => {
    return {
      specimen: step.specimen,
      page: step.page,
      at: placed(axes, view, pinFrom(steps, from + nth, view.width)),
      reach: step.reach / view.width,
      axes: axesSeen(axes),
    };
  });
  const opening = from < to ? openingOf(steps, depth, view, window, axes, flat) : undefined;
  const cut = alone < 1 ? cutOf(way, view, window, axes, alone) : laidOver(way, view, window);
  return {
    samples: shown,
    ...(opening && { opening }),
    ...(cut && { cut }),
    perspective: flat,
    lamp: lampFor(view, axes, alone),
    natural: naturalIn(steps, view),
  };
}

/** How far the picture has gone from ink and colour to what a camera sees. It has before the surface goes dark. */
function naturalIn(steps: readonly StepDown[], { width, share = 1 }: ViewWithin): number {
  const { reach } = steps[0] as StepDown;
  const [from, to] = TURNS_NATURAL;
  return share * softly(goneFrom(from * reach, to * reach, width));
}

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
  const { reach } = steps[at] as StepDown;
  return at === 0 ? OPENS * reach : Math.min(OPENS * reach, hidesAt(steps, at - 1));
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
  const reach = (steps[at] as StepDown).reach / view.width;
  // At the end the part that is quite open reaches past the corners of the picture.
  const widest = (HIDES * toTheCorners(view, window)) / QUITE_OPEN;
  return {
    middle: [right / near, up / near],
    radius: reach * (1 + (widest - 1) * softly(partOf(opened, FILLS_IN[0], 1))),
    things: softly(partOf(opened, 0, THINGS_IN)),
    fills: softly(partOf(opened, ...FILLS_IN)),
    mixed: softly(partOf(opened, ...GOES_OVER)),
  };
}

/** How the first sample still lies in the surface that it is cut from. */
function cutOf(way: WayDown, view: ViewWithin, window: Window, axes: Axes, alone: number): Cut {
  const { steps } = way;
  const { width, share = 1 } = view;
  const { reach, top = 0 } = steps[0] as StepDown;
  const gone = ([from, to]: readonly [number, number]) => softly(goneFrom(from * reach, to * reach, width));
  const [small, whole] = FACE;
  return {
    middle: placed(axes, view, plus(middleFrom(steps, 0, width), [0, 0, top / width])),
    out: seen(axes, [0, 0, 1]),
    radius: (reach / width) * (small + (whole - small) * gone(GROWS)),
    shows: share * gone(SHOWS),
    lit: litAround(view, window, share * gone(DARKENS)),
    rest: 1 - share * gone(LEFT),
    kept: 1 - alone,
    ...ownColour(way),
  };
}

/**
 * How the first sample is laid over all else where no surface is left that it is cut from. What floats in space lies in
 * none from the start. So all of it lies open in a light of its own, and comes out of the dark as the rest goes into it.
 */
function laidOver(way: WayDown, view: ViewWithin, window: Window): Cut | undefined {
  const { width, at: [right, up] = IN_THE_MIDDLE, outside, share = 1 } = view;
  const { reach } = way.steps[0] as StepDown;
  const shows = share * (outside ? 1 : softly(goneFrom(SHOWS[0] * reach, SHOWS[1] * reach, width)));
  if (shows === 1) return undefined;
  return {
    // As if the surface lay behind all of it, and faced the eye.
    middle: [right, up, -reach / width],
    out: [0, 0, 1],
    radius: OPEN_TO_ALL,
    shows,
    lit: litAround(view, window, outside ? share : 0),
    rest: 1 - shows,
    kept: 0,
    ...ownColour(way),
  };
}

/** How far round the first sample the rest is still lit, in widths. At first that reaches past the corners of the picture. */
function litAround(view: ViewWithin, window: Window, darkened: number): number {
  const widest = toTheCorners(view, window) / QUITE_LIT;
  return widest * (LAST_LIT / widest) ** darkened;
}

const IN_THE_MIDDLE = [0, 0] as const;
/** So far from the middle of a face there is nothing of a sample any more, in widths. */
const OPEN_TO_ALL = 1e3;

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
  const eye = turnedLeft(lookingFrom(sideSeen(steps, view)), left);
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
