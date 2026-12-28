import { cross, directionOf } from '../../contract/directions.ts';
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
  UPRIGHT,
  type Vector,
} from './vectors.ts';
import { goneFrom, softly } from './widths.ts';

/*
 * What a view shows of matter from within, by decision note D-0112. It follows from the way down, from the width and from
 * the side that a visitor has turned to, and from nothing else. So a zoom shows the same going in and coming out.
 *
 * Each step of a way down lies in the one before it. The first lies in the surface of something, and whoever draws that
 * says how it is seen.
 */

const { sample, perspective } = limits.pictures;
const { opensAtReaches: OPENS, hidesAtReaches: HIDES } = sample;

/** How the surface is seen that the first sample lies in. */
export interface FromOutside {
  /** The side from which the ground is seen there. */
  readonly side: Pair;
  /** The way to the light that falls on it. */
  readonly lamp: Spot;
}

export interface ViewWithin {
  /** How wide the view is, in metres. */
  readonly width: number;
  /** The side that a visitor has turned to, along the axes of the ground: east, north and up. */
  readonly side: Pair;
  /** How the samples lie on that ground: the way along the surface, the way up along it, and the way out of it. */
  readonly lies?: Axes;
  readonly outside?: FromOutside;
}

/** The way to the lamp once nothing of the surface is left: from the left, from above, and from before. */
const LAMP: Spot = scaledTo1([-0.48, 0.62, 0.62]);

/** How many widths more a picture takes in for each width that something lies further off. */
const PERSPECTIVE = 2 * Math.tan((perspective.degrees * Math.PI) / 360);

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

/** What a view shows of a way down, or nothing where it is still too wide for the first step. */
export function samplesIn(way: WayDown, view: ViewWithin, window: Window): SamplesSeen | undefined {
  const { steps } = way;
  const depth = depthAt(steps, view.width);
  if (!depth) return undefined;
  const { at, opened } = depth;
  const axes = axesFor(steps, view);
  const alone = litAlone(steps, view);
  const from = opened < 1 && at > 0 ? at - 1 : at;
  const flat = PERSPECTIVE * alone;
  const shown = steps.slice(from, at + 1).map((step, nth): SampleSeen => {
    return {
      specimen: step.specimen,
      page: step.page,
      at: seen(axes, pinFrom(steps, from + nth, view.width)),
      reach: step.reach / view.width,
      axes: axesSeen(axes),
    };
  });
  const opening = from < at ? openingOf(steps, depth, view, window, axes, flat) : undefined;
  const cut = alone < 1 ? cutOf(way, view.width, window, axes, alone) : undefined;
  return {
    samples: shown,
    ...(opening && { opening }),
    ...(cut && { cut }),
    perspective: flat,
    lamp: view.outside && alone < 1 ? between(view.outside.lamp, LAMP, alone) : LAMP,
  };
}

/** The words that a view shows, each at its place in the picture. */
export function wordsIn(steps: readonly StepDown[], view: ViewWithin): LabelSeen[] {
  const depth = depthAt(steps, view.width);
  if (!depth) return [];
  const axes = axesFor(steps, view);
  const flat = PERSPECTIVE * litAlone(steps, view);
  const { words, reach } = steps[depth.at] as StepDown;
  return words.flatMap(({ names, at, widest = HIDES * reach, narrowest = 0 }) => {
    // They come and go within half a doubling of the width at either end.
    const comes = goneFrom(widest, widest / EDGE, view.width);
    const goes = narrowest > 0 ? goneFrom(narrowest * EDGE, narrowest, view.width) : 0;
    const strength = softly(comes) * (1 - softly(goes)) * depth.opened;
    const place = seen(axes, plus(middleFrom(steps, depth.at, view.width), times(1 / view.width, at)));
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
  const [right, up, toward] = seen(axes, middleFrom(steps, at, view.width));
  const near = 1 - flat * toward;
  const reach = (steps[at] as StepDown).reach / view.width;
  const [aside, above] = halvesOf(window);
  // At the end the part that is quite open reaches past the corners of the picture.
  const widest = (HIDES * Math.hypot(aside, above)) / QUITE_OPEN;
  return {
    middle: [right / near, up / near],
    radius: reach * (1 + (widest - 1) * softly(partOf(opened, FILLS_IN[0], 1))),
    things: softly(partOf(opened, 0, THINGS_IN)),
    fills: softly(partOf(opened, ...FILLS_IN)),
    mixed: softly(partOf(opened, ...GOES_OVER)),
  };
}

/** How the first sample still lies in the surface that it is cut from. */
function cutOf({ steps, outside }: WayDown, width: number, window: Window, axes: Axes, alone: number): Cut {
  const { reach, top = 0 } = steps[0] as StepDown;
  const gone = ([from, to]: readonly [number, number]) => softly(goneFrom(from * reach, to * reach, width));
  // At first the light reaches past the corners of the picture.
  const widest = Math.hypot(...halvesOf(window)) / QUITE_LIT;
  const [small, whole] = FACE;
  return {
    middle: seen(axes, plus(middleFrom(steps, 0, width), [0, 0, top / width])),
    out: seen(axes, [0, 0, 1]),
    radius: (reach / width) * (small + (whole - small) * gone(GROWS)),
    shows: gone(SHOWS),
    lit: widest * (LAST_LIT / widest) ** gone(DARKENS),
    rest: 1 - gone(LEFT),
    kept: 1 - alone,
    wash: outside?.wash ?? '#808080',
    rough: outside?.rough ?? 1,
  };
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
  const eye = lookingFrom(sideSeen(steps, view));
  return view.lies ? eachInto(view.lies, eye) : eye;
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

/** A place in widths along the axes of the samples, as the eye sees it. */
function seen([right, up, toEye]: Axes, place: Vector): Spot {
  return plain(into([right, up, toEye], place));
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
