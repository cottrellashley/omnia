import type { Axes } from '../../contract/axes.ts';
import type { NameEntry, TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Fault } from '../../contract/reading.ts';
import type { Release, Ruler } from '../../contract/release.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Flow } from '../../contract/time/flow.ts';
import type { Pace } from '../../contract/time/pace.ts';
import type { Intent, Quality, View } from '../../contract/view.ts';
import type { Action, Tracking } from './actions.ts';

/** What the engine tells a page, as plain data. */
export type Notice = Opened | Happened | Shown | Found | Refused | AboutChip | AboutLine | Broken;

/** A lookup result is temporary. Save the visitor's choice for a link or a worker restart. */
export function requestedTracking(status: Shown['tracking']): Tracking | undefined {
  return status === 'pending' || status === 'unavailable' ? 'land' : status;
}

/** The root of the release is here. This holds for all that is shown from now on. */
export interface Opened {
  readonly opened: Omit<Release, 'clocks'>;
}

/**
 * What took place in the block, in order of date. Where that is a great deal, it is what matters most of all. It comes
 * once, soon after the first picture, and a page can name some of it on a line of time.
 */
export interface Happened {
  readonly happened: readonly TimeEntry[];
}

/**
 * What one picture shows. It leaves after the picture. Whoever falls behind gets the last one, and none of those that
 * lay between. What was done in those is named in the last one as well, so that everybody hears what became of an action.
 */
export interface Shown {
  /**
   * The number of the picture. It grows by one in each picture's time, so a picture that was left out has a number as
   * well. What a view shows after a run of time follows from these numbers.
   */
  readonly picture: number;
  /** It names the release too. */
  readonly view: View;
  /** While only the whole is available, zoom stays within this dated part of the ruler. */
  readonly wholeRuler?: Ruler;
  /** Include with the visible view when copying this visit or recovering it after a breakdown. */
  readonly intent?: Intent;
  /** The saved place needs a plate outline before time can move. This status stays out of links. */
  readonly intentPending?: boolean;
  /** A link used a former destination that this release now shows at a distance. */
  readonly redirected?: 'parent' | 'selection';
  readonly quality: Quality;
  readonly chosen: StateOfChosen;
  /** How much of the block's time passes in a second of watching. Where the view runs by the flow, the flow says it. */
  readonly pace: Pace;
  readonly settled: Settled;
  /** Some terrain detail is unavailable and will be retried. The picture can still settle in the meantime. */
  readonly terrainDegraded?: boolean;
  /** The requested mode, including on the way back to the ground, or why land has no plate. */
  readonly tracking?: Tracking | 'pending' | 'unavailable';
  /** What has a name in the picture, the most important first. */
  readonly names: readonly Named[];
  /** Reference ellipsoid for explanatory graphics above raised terrain. Ignores local occlusion. */
  readonly referenceSurface?: Surface;
  /** The round, mapped globe in front, while its ground has yet to rise into hills and streets. */
  readonly surface?: Surface;
  /**
   * What lies round the thing that the picture is about, from the root of the tree down to that thing itself. Then comes what
   * a zoom in leads into over a ground.
   */
  readonly around: readonly Around[];
  /** The line of time of what is in front. It is missing while nobody knows yet what that is. */
  readonly time?: LineOfTime;
  /** The actions that this picture is the first to show, by their numbers and in the order in which they were done. */
  readonly done: readonly number[];
}

/** How the globe lies in this picture, for a caller with places of its own to show. See D-0275. */
export interface Surface {
  readonly thing: Id;
  /** The centre of the globe, in widths of the picture from its middle. A width is its short side. */
  readonly at: readonly [right: number, up: number, toward: number];
  readonly radius: number;
  /** The directions of longitude 0 and 90 on its equator and of its north pole, as the eye sees them. */
  readonly axes: Axes;
  /** Divide right and up by (1 - perspective * toward) to place a point. Zero gives a parallel view. */
  readonly perspective: number;
}

/** What has become of the chosen thing at the date of the view. */
export interface StateOfChosen {
  readonly state: 'there' | 'not there yet' | 'gone' | 'became another';
  /** What the picture is about: the chosen thing itself, or what stands in for it. */
  readonly about: Id;
}

/**
 * A thing in the picture, and what it is called at the date. The page writes the name beside it, and a click that hits the
 * one or the other can pick it. Whatever a ball hides is left out.
 */
export interface Named {
  readonly thing: Id;
  readonly name: string;
  /** Where its middle is drawn: so far to the right of the middle of the picture, and so far up, in widths of the picture. */
  readonly at: readonly [right: number, up: number];
  /** How far it reaches from there as it is drawn: the disc of a ball, or the ring of a mark. */
  readonly radius: number;
  /** How strong it is drawn: more than 0, and up to 1. Its name is to be as strong. */
  readonly strength: number;
}

/** Something that the picture lies in, or comes to on the way in, or the thing that it is about. */
export interface Around {
  readonly thing: Id;
  readonly name: string;
  /** How wide the view is that shows it whole, in metres. A flight to that width leads there. */
  readonly width: number;
  /**
   * Whether it is not in a picture so wide: a town on the other side of the globe in front, or the planet of a moon. Then
   * only a flight to the thing itself leads there.
   */
  readonly isElsewhere?: true;
  /** Whether it lies on the ground of a ball, as a town does. */
  readonly isOnGround?: true;
}

/**
 * How time runs for what is in front, from the first date of its life in the release to the last. A page that gives each
 * second of watching the same room can draw a line of time by it: decision note D-0027.
 */
export interface LineOfTime {
  /** The thing whose time this is. */
  readonly of: Id;
  /** What that lies in, from the root of the tree down. */
  readonly within: readonly Id[];
  readonly from: ExactDate;
  readonly to: ExactDate;
  readonly flow: Flow;
}

/**
 * Whether the picture is the one that its view shows for good, and if not, why. A glide or a flight can be under way,
 * or a hand can just have moved the view. While time runs the next picture is another one. It is coarse while something
 * finer is on its way, and before that there may be nothing to show at all.
 */
export type Settled = 'yes' | 'on its way' | 'time runs' | 'still coarse' | 'not here yet';

/** What goes by a name that somebody asked for, the best first. It comes once all of the index that says so is here. */
export interface Found {
  /** Each says where it leads, in space and in time. A flight to `at` shows it, on a date between `from` and `until`. */
  readonly found: readonly NameEntry[];
  /** What was asked for, and the number of that action. */
  readonly typed: string;
  readonly number: number;
}

/**
 * An action that changed nothing, and why. No fault is named where nothing was wrong with it: something else was opened
 * or chosen before its turn came, or the engine broke.
 */
export interface Refused {
  readonly refused: Action;
  readonly number: number;
  readonly why: readonly Fault[];
}

/** What has become of the chip. While there is none, no picture is drawn. */
export type AboutChip =
  { readonly chip: 'open' } | { readonly chip: 'lost' | 'missing' | 'misused'; readonly why: string };

/**
 * What has become of the line over which the pages come. While it is dead, what is here can still be moved about in, and
 * the engine goes on trying by itself. It counts as sound again once it brings something, or once nothing is missing.
 */
export type AboutLine = { readonly line: 'sound' } | { readonly line: 'dead'; readonly why: string };

/** Something in the engine itself broke. The mistake is in the engine, and not in the machine or in what a person did. */
export interface Broken {
  readonly broken: string;
}
