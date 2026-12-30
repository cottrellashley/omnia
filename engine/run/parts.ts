import type { NameEntry, TimeEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Release, Ruler } from '../../contract/release.ts';
import type { ExactDate, Span } from '../../contract/time/dates.ts';
import type { Pace } from '../../contract/time/pace.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Goal, Hand, PlaceToSee } from '../act/actions.ts';
import type { AboutLine, Around, LineOfTime, Named, StateOfChosen, Surface } from '../act/notices.ts';
import type { Size } from '../act/threads.ts';
import type { PaceNow } from '../brain/changing.ts';
import type { Run } from '../brain/clock.ts';
import type { Flight, OnFlight } from '../brain/flight.ts';
import type { SteppedIn, Widened } from '../brain/moves.ts';
import type { Aim, Aimed } from '../brain/pointer.ts';
import type { Moved, PlaceTakenUp } from '../brain/time.ts';
import type { Loops } from '../draw/loops.ts';
import type { Painted } from '../shared/theme.ts';
import type { Often } from './loop.ts';

/**
 * What the loop asks of the other parts of the engine. The wiring fills it with the loader and the brain, and a test
 * with the oracles. Nothing in it waits: what nobody knows yet is given as nothing, and is asked for again later.
 */
export interface Parts {
  /**
   * Takes in whatever came since the last turn, and says whether there was anything. So it does while something that came
   * earlier has not come out in full.
   */
  takeIn(): boolean;
  /** What has become of the line over which the pages come, as soon as anybody can tell. */
  readonly line?: AboutLine | undefined;
  /** What the root of the release says of all of it, once it is here. */
  readonly release: Omit<Release, 'clocks'> | undefined;
  /** What took place in the block, or the most important of it, once that is here. */
  readonly happened?: readonly TimeEntry[] | undefined;
  /**
   * The outside of each thing on the way to another, from the root of the tree down to that one. The way is empty where
   * the release has no such thing.
   */
  wayTo(id: Id): readonly Outside[] | undefined;
  readonly moves: Moves;
  /**
   * How many pixels a picture for a window of this size is drawn with. It may be fewer than the window has, and fewer
   * still while something moves on a chip that is too slow. Without `isMoving` it follows from the window alone.
   */
  drawnAt(size: Size, isMoving?: boolean): Size;
  /** How often pictures are to come, by the time that the chip has. */
  readonly often?: Often;
  /** Told of a picture that came late while something moved. */
  late?(): void;
  /** Asked when a picture is due: whether it is left out, because the chip has too many others to work out still. */
  leavesOut?(refreshes: number): boolean;
  /** Whether the last picture took something over from the one before. It comes once more when nothing moves. */
  readonly leansBack?: boolean;
  /**
   * Works out one picture and draws it in a theme, and says how much of what it shows is here. `goesOn` is for a view that
   * has moved on from that of the picture before, and has not jumped away from it.
   */
  show(view: View, window: Window, painted: Painted, goesOn?: boolean): Held;
  /** Whether all is built that the themes of the picture ask for that was shown last. Without a word on it, all is. */
  readonly canPaint?: boolean;
  /** Some terrain in the picture is waiting for a retry, even if the picture has settled. */
  readonly terrainDegraded?: boolean;
  /** How the picture that was shown last goes on moving on the beat, or nothing where all of it stands still. */
  readonly loops?: Loops | undefined;
  /** What has a name in the picture that was shown last. */
  readonly names?: readonly Named[];
  /** Reference ellipsoid for explanatory graphics above raised terrain. Ignores local occlusion. */
  readonly referenceSurface?: Surface | undefined;
  /** Where the mapped globe lies in that same picture, while places on it still lie on a sphere. */
  readonly surface?: Surface | undefined;
  /** What goes by a name, the best first. Nothing, while a piece of the index is not here yet that may hold some of it. */
  found(typed: string): readonly NameEntry[] | undefined;
  /**
   * Told at the end of each turn whether the view is moving, and whether it went somewhere else at once. While a flight is
   * under way, it is told the view at which that ends.
   */
  moved(isMoving: boolean, hasJumped: boolean, end?: View): void;
}

export type Held = 'all' | 'still coarse' | 'not here yet';

/** What each move makes of a view. Each is a plain function, and stops at the ends of the release. */
export interface Moves {
  aboutAt(view: View): StateOfChosen;
  /** How much of the block's time passes in a second of watching, whether a person set that or the flow says it. */
  paceOf(view: View): Pace;
  /** What lies round the thing that the view is about, from the root of the tree down to that thing itself. */
  aroundAt(view: View): readonly Around[];
  /** The flow of what is in front, by which a page draws its line of time. Nothing, while nobody knows what is in front. */
  timeAt(view: View): LineOfTime | undefined;
  /** Nothing, while a page is not here yet that says where the thing is at the date, or what stands in for it. */
  chosen(view: View, id: Id): View | undefined;
  turned(view: View, hand: Hand, size: Size): View;
  /** Nothing, while a page is not here yet that says what the view is about. */
  zoomed(view: View, width: number): View | undefined;
  /** The range of widths that follow the whole as it grows on this date. */
  wholeRuler(view: View): Ruler;
  /** A system with a distant body at its centre stops at the handover to that body. */
  nearestWidth?(view: View): number | undefined;
  /**
   * On the way the pin can take up the place under the eye. Which plate carries that is asked apart. It gives nothing
   * while a page is not here yet that says what the view is about on the way to the date. With a doubt it goes to the date
   * near by on which the light is as at speed, under the eye or over some other place.
   */
  dated(view: View, date: ExactDate, doubt?: Span, over?: PlaceToSee): Moved | undefined;
  /** The view after a run of its date, at its pace. It gives nothing where another date does not. */
  ran(view: View, run: Run): Moved | undefined;
  /** The run that brings time to the pace of a view from the one at which it runs until now, so that nothing flickers. */
  toPace(view: View, now: PaceNow, aSecond: number): Run;
  /** The run that brings it to rest on an end of the release. Nothing, while there is still some way to go to that. */
  intoEnd(view: View, speed: Pace, aSecond: number): Run | undefined;
  /**
   * The view once its date has moved from another one: as wide as it is, but for where the whole of the release is of
   * another size by then. `inFull` is what this gave with the view before. It gives nothing where another zoom does not.
   */
  widened(view: View, from: ExactDate, inFull?: number): Widened | undefined;
  /** Whether a ground is in front, so a hand can take up a place on it. */
  overGround(view: View): boolean;
  /** Among the stars, keep the explicitly chosen ground point facing the eye at the new date. */
  facingPlace(view: View): View;
  /** The view once it is known which plate carries a place that its pin took up. Nothing, while no page here says so. */
  riding(view: View, place: PlaceTakenUp): View | undefined;
  /**
   * A step of a hand further in. It goes to what a click has picked, where that is near enough, and to a ball that lies in
   * the middle of what is chosen. Nothing, while a page is not here yet that says what the view is about.
   */
  steppedIn(view: View, width: number): SteppedIn | undefined;
  /** What a zoom in at a spot is for, from where a view stands. From far off it is for nothing that lies there. */
  aimedFrom(view: View, aim: Aim): Aim;
  /** A zoom at a spot of the picture. Nothing, where it goes into the middle like every other one. */
  zoomedAt(view: View, width: number, aim: Aim, size: Size): Aimed | undefined;
  /**
   * The flight to a thing or to a width, by the run of the date that is under way. Nothing, while a page is not here yet
   * that says where a thing lies.
   */
  flightTo(view: View, goal: Goal, run?: Run): Flight | undefined;
  /**
   * The view after another part of a flight, from one share of its time to another. The date has moved already. Nothing,
   * while a page is not here yet that says where a thing lies.
   */
  flownOn(flight: Flight, view: View, before: number, now: number): View | undefined;
  /**
   * The same flight at the pace of the view and by another run of the date, once a share of its time is over. It may be
   * another one that begins there, so it says as well which share of its time is over.
   */
  flightAtPace(flight: Flight, view: View, gone: number, run?: Run): OnFlight | undefined;
}
