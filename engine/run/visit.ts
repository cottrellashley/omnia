import type { Id } from '../../contract/names.ts';
import { faultsOnWay } from '../../contract/opened.ts';
import type { Fault, Reading } from '../../contract/reading.ts';
import type { Release } from '../../contract/release.ts';
import type { ByFlow, Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Glided, Goal, Move, ToDate, Tracking } from '../act/actions.ts';
import type { Refused, Shown } from '../act/notices.ts';
import type { Asked, Size } from '../act/threads.ts';
import { beforeBranch, isDistant, isWaiting, onlyWhole } from '../brain/access.ts';
import { stoppedAt } from '../brain/changing.ts';
import { type Glide, turnOn, zoomOn } from '../brain/glide.ts';
import { withoutPick } from '../brain/moves.ts';
import { carriedBy, carry } from '../brain/over.ts';
import { withGroundPair } from '../brain/showing.ts';
import { isOnGround } from '../brain/tree.ts';
import {
  afterTime,
  altered,
  byRun,
  type During,
  flown,
  type Going,
  glided,
  landed,
  movedTo,
  riding,
  runningNow,
  takingLand,
} from './going.ts';
import type { PictureTime } from './loop.ts';
import { afterZoom, atBoundary } from './navigation.ts';
import type { Moves, Parts } from './parts.ts';
import { DISTANT, linkChange, opened, UNBORN } from './reopen.ts';

/** Where a visit stands between two pictures. It is a plain value, and the next follows from it and from what is asked. */
export interface Visit extends Omit<Going, 'view'> {
  /** There is none before the release is here, nor while the first thing to open waits for its pages. */
  readonly view?: View;
  /** The number of the last picture. */
  readonly picture: number;
  /** The picture at which a person last did something. */
  readonly touched: number;
  /**
   * What waits for a page that is not here yet. Once there is a view, that is one thing at most: to open, to choose or to
   * fly to. All else goes on meanwhile. Only while it is not known what the view is about do all of its moves wait, in
   * their order.
   */
  readonly waits: readonly Asked<Move>[];
  /** The latest scrub waiting on an explicit land lookup. A new destination or choice of pin can supersede it. */
  readonly pendingDate?: Asked<ToDate>;
}

/** What came between two pictures. */
export interface Between extends PictureTime {
  readonly asked: readonly Asked<Move>[];
  readonly size: Size;
}

export interface Next {
  readonly visit: Visit;
  /** The numbers of the actions that were done, in their order. */
  readonly done: readonly number[];
  readonly refused: readonly Refused[];
  /** Whether another view or another date was opened at once. */
  readonly hasJumped: boolean;
  readonly redirected?: NonNullable<Shown['redirected']>;
}

/** What the next view follows from, beside what was asked. */
type Known = Pick<Parts, 'wayTo' | 'moves'> & { readonly release: Omit<Release, 'clocks'> };

const WHOLE = [{ path: [], said: 'This destination is not available yet. Choose a later date.' }];

const TOO_LATE = [
  {
    path: [],
    said: 'Something was done since the picture that this answers. Answer what is shown now.',
  },
];

/**
 * Where a visit stands at its next picture. What goes on by itself does so up to the picture before it. Then all that was
 * asked is done, and whatever that sets going begins with the time of this one picture, also where the picture came late.
 * So what a visit shows follows from the numbers of the pictures in which something was asked.
 */
export function nextVisit(visit: Visit, between: Between, known: Known): Next {
  const { moves, release } = known;
  const during: During = { ...between, passed: 1, moves };
  const picture = visit.picture + between.passed;
  const done: number[] = [];
  let redirected: Shown['redirected'];
  const refused: Refused[] = [];
  // A replacement that arrives in the same turn as an outline wins over a pending scrub.
  const previous = visit.pendingDate;
  const replaced =
    previous &&
    between.asked.some(
      ({ action, answers }) => replacesDate(action) && (answers === undefined || answers >= visit.touched),
    );
  if (replaced) refuse(previous, []);
  const line = [...visit.waits, ...(previous && !replaced ? [previous] : []), ...between.asked];
  let pendingDate: Asked<ToDate> | undefined;
  let { touched } = visit;
  const going = goingIn(visit);
  let now = going && riding(going, moves);
  if (now && between.passed > 1) now = goneOn(now, { ...during, passed: between.passed - 1 }, known);
  let [waits, hasJumped]: [readonly Asked<Move>[], boolean] = [[], false];

  if (!now) {
    // Of all that was opened before anything is shown, the last that is ready counts.
    const ready = line.findLastIndex(({ action }) => 'open' in action && opened(action, known)?.value);
    for (const one of line.splice(0, Math.max(0, ready))) refuse(one, []);
  }
  for (const [at, one] of line.entries()) {
    const { action, number, answers } = one;
    if (answers !== undefined && answers < touched) {
      refuse(one, TOO_LATE);
      continue;
    }
    if ('date' in action && (now?.place?.latest || now?.dormant?.place?.latest)) {
      if (pendingDate) refuse(pendingDate, []);
      pendingDate = { ...one, action };
      continue;
    }
    if (!now && !('open' in action))
      [now, hasJumped] = [atBoundary({ view: release.firstView }, known), true];
    const reading = 'open' in action ? opened(action, known) : now && after(now, action, during, known);
    if (reading === undefined && (!now || !mayWait(action))) {
      waits = [...waits, ...line.slice(at)];
      break;
    }
    if (reading?.faults) {
      refuse(one, reading.faults);
      continue;
    }
    if (mayWait(action)) {
      // Whoever asks for something else no longer waits for what was asked before.
      for (const other of waits) refuse(other, []);
      waits = reading ? [] : [one];
    }
    if (pendingDate && replacesDate(action)) {
      refuse(pendingDate, []);
      pendingDate = undefined;
    }
    if (!reading) continue;
    now = reading.value;
    if ('open' in action) {
      redirected = linkChange(action, release);
      // A successful link can open on a different subject while the requested place waits.
      // Install its choice before the next command can move time, even in the same picture.
      const target = now.dormant ?? now;
      const { pin } = target.view;
      const choice =
        action.intent?.tracking ??
        action.tracking ??
        (action.source === 'link' && pin.follows === 'place'
          ? pin.rides
            ? 'land'
            : 'coordinates'
          : undefined);
      if (choice) {
        const tracked = following(target, choice, known);
        now = now.dormant ? { ...now, dormant: tracked } : tracked;
      }
    }
    done.push(number);
    if (answers === undefined && number > 0) touched = picture;
    if ('open' in action || 'date' in action) hasJumped = true;
  }
  if (!now && waits.length === 0) [now, hasJumped] = [atBoundary({ view: release.firstView }, known), true];
  const next = now && goneOn(now, during, known);
  return {
    visit: { ...next, picture, touched, waits, ...(pendingDate && { pendingDate }) },
    done,
    refused,
    hasJumped,
    ...(redirected && { redirected }),
  };

  function refuse({ action, number }: Asked<Move>, why: readonly Fault[]): void {
    refused.push({ refused: action, number, why });
  }
}

function replacesDate(action: Move): boolean {
  return mayWait(action) || 'date' in action || ('follow' in action && action.follow === 'coordinates');
}

/** Whether an action waits by itself for a page, while all else that is asked for goes on. */
function mayWait(action: Move): boolean {
  return 'open' in action || 'choose' in action || 'fly' in action;
}

function goingIn({
  view,
  picture: _,
  touched: __,
  waits: ___,
  pendingDate: ____,
  ...rest
}: Visit): Going | undefined {
  return view && { ...rest, view };
}

/** First a glide goes on, then the time, and then a flight, which goes by the date of the picture. */
function goneOn(going: Going, during: During, known: Known): Going {
  const whole =
    going.glide?.width !== undefined && onlyWhole(known.release.navigation, going.view)
      ? known.moves.wholeRuler(going.view)
      : undefined;
  let here = afterZoom(going, glided(going, during, whole), known);
  if (
    here.view.chosen !== going.view.chosen &&
    (isDistant(known.release.navigation, here.view.chosen) ||
      isWaiting(known.release.navigation, here.view.chosen, here.view))
  ) {
    const { glide: _, aim: __, ...stopped } = going;
    here = stopped;
  }
  if (here.dormant && here.view.chosen !== going.view.chosen) {
    const { dormant: _, ...selected } = here;
    here = selected;
  }
  const timed = atBoundary(afterTime(here, during), known, here);
  let next = timed ? afterZoom(timed, flown(timed, during), known) : here;
  // On the way back in time a later branch can close while the eye is still flying towards it.
  if (timed?.flight && next.view.chosen !== timed.view.chosen) {
    next = atBoundary(next, known) ?? timed;
  }
  // A saved link can name the parent at any width. The page that tells what lies in its middle can arrive
  // later, or that body can appear as the date advances. Apply the same limit as an inward step once known.
  const { navigation } = known.release;
  if (navigation) {
    // A pick can close while a different branch remains in view. It must not break the next saved link.
    const { picked, kept } = next.view;
    const closedPick = picked && isWaiting(navigation, picked, next.view);
    const closedKept = kept && isWaiting(navigation, kept.thing, next.view);
    if (closedPick || closedKept) {
      const { picked: _, kept: __, ...rest } = next.view;
      next = {
        ...next,
        view: { ...rest, ...(picked && !closedPick && { picked }), ...(kept && !closedKept && { kept }) },
      };
    }
    const least = during.moves.nearestWidth?.(next.view);
    if (least !== undefined && next.view.width < least) {
      const wider = during.moves.zoomed(next.view, least);
      if (wider) next = altered(next, wider, during.moves);
    }
  }
  // The page of a plate may have been here all along.
  return riding(next, during.moves);
}

/** Install the policy as part of a successful open, or when the visitor changes it in flight. */
function following(visited: Going, tracking: Tracking, { wayTo, moves }: Known): Going {
  const { view } = visited;
  const way = wayTo(view.chosen);
  const body = way?.at(-1);
  const { ground, sample } = view.angles;
  if (!way || !body?.body || sample || isOnGround(way)) return visited;
  // After a turn in space there is no ground pin. Leave the stars alone until descent selects a point.
  if (!ground || (view.pin.follows === 'body' && !moves.overGround(view))) return { ...visited, tracking };
  const { rides, ...pin } = view.pin;
  if (tracking === 'land' && rides) return { ...visited, tracking };
  const { place: _, aim: __, ...rest } = visited;
  const here: View = { ...view, pin: { ...pin, follows: 'place' } };
  if (tracking === 'coordinates') {
    const at = carry(ground, carriedBy(rides, body, view.date));
    return { ...rest, tracking, view: withGroundPair(here, at) };
  }
  const held = { ...rest, tracking, view: here };
  // A pole has no unique longitude. Remember the choice until a drag reaches ordinary ground.
  return Math.abs(ground[1]) === 90 ? held : takingLand(held, moves);
}

/**
 * Where a visit stands after an action, or what is wrong with that. Nothing, while a page that says so is not here yet.
 *
 * A glide goes on whatever else is done. A flight goes on where somebody picks a thing or sets a pace, and all else ends it.
 */
function after(
  visited: Going,
  action: Exclude<Move, { open: View }>,
  { size, aSecond }: During,
  known: Known,
): Reading<Going> | undefined {
  const { moves } = known;
  const { view } = visited;
  // A hand can adjust the visible surroundings without losing a waiting destination.
  const selects =
    'choose' in action ||
    ('pick' in action && action.pick !== 'nothing') ||
    ('fly' in action && ('to' in action.fly || 'place' in action.fly));
  if (onlyWhole(known.release.navigation, view)) {
    if (selects) return { faults: WHOLE };
    // Ruler clicks and double clicks normally fly towards something. Here there is
    // only one subject. Treat their widths as absolute destinations of the same glide.
    const target = wholeZoom(visited, action);
    if (target !== undefined) {
      const { smallest, largest } = moves.wholeRuler(view);
      // Limit the target before adding the next tick, so a reversal works at either end.
      const width = Math.max(smallest, Math.min(largest, target));
      const { aim: _, glide, ...rest } = visited;
      if ('zoom' in action) return moved(rest, moves.zoomed(view, width));
      const turn = glide?.turn;
      if (!turn && width === view.width) return { value: rest };
      return { value: { ...rest, glide: { width, ...(turn && { turn }) } } };
    }
  }
  if (selects && visited.dormant) {
    const { dormant: _, ...rest } = visited;
    visited = rest;
  }
  const { aim, ...going } = visited;
  if ('follow' in action) {
    // A place can be waiting for its outline while the visitor sees only its surroundings.
    // Choosing coordinates must also release that lookup before the next seek.
    if (visited.dormant?.tracking) {
      const dormant = following(visited.dormant, action.follow, known);
      return { value: { ...visited, dormant } };
    }
    return { value: following(visited, action.follow, known) };
  }
  if ('pick' in action) return picked(visited, action.pick, known);
  if ('pace' in action) return { value: atPace(visited, action.pace, moves) };
  if ('fly' in action) return setOff(going, action.fly, known);
  if ('choose' in action) {
    const faults = faultsOfChoice(view, action.choose, known);
    if (!faults || faults.length > 0) return faults && { faults };
    const { flight: _, ...rest } = going;
    return moved(rest, moves.chosen(view, action.choose));
  }

  if ('glide' in action) {
    const { glide: more } = action;
    if ('pace' in more) return { value: atPace(visited, more.pace, moves, aSecond) };
    const here = landed(going, moves);
    const isFor = 'zoom' in more && aim;
    return { value: { ...here, ...(isFor && { aim }), glide: glidingOn(here, more) } };
  }

  const here = landed(going, moves);
  if ('zoom' in action) {
    const { zoom, at } = action;
    const width = here.view.width * zoom;
    const aimed = at && moves.zoomedAt(here.view, width, { at }, size);
    const next = aimed ? aimed.view : moves.zoomed(here.view, width);
    return moved(here, next, { target: aimed?.aim.on });
  }
  if ('turn' in action) return moved(here, moves.turned(here.view, action.turn, size));
  const { date, doubt, over } = action;
  const faults = over ? faultsOfChoice(here.view, over.on, known) : [];
  if (!faults || faults.length > 0) return faults && { faults };
  const next = moves.dated(here.view, date, doubt, over);
  if (!next) return undefined;
  // The run counts its pictures from here on.
  const { run: _, ...still } = here;
  const movedInTime = movedTo(still, next, moves);
  const value = movedInTime && atBoundary(movedInTime, known, still);
  return value && { value };

  function moved(
    from: Going,
    view: View | undefined,
    zoom?: Parameters<typeof altered>[3],
  ): Reading<Going> | undefined {
    if (!view) return undefined;
    if (from.dormant && from.view.chosen !== view.chosen) {
      const { dormant: _, ...selected } = from;
      from = selected;
    }
    return { value: afterZoom(from, altered(from, view, moves, zoom), known) };
  }
}

/** A width request can be honoured even when every closer destination is closed. */
function wholeZoom({ view, glide }: Going, action: Move): number | undefined {
  if ('zoom' in action) return view.width * action.zoom;
  if ('glide' in action && 'zoom' in action.glide) return (glide?.width ?? view.width) * action.glide.zoom;
  if ('fly' in action && !('to' in action.fly || 'place' in action.fly)) {
    return 'spot' in action.fly ? action.fly.spot.width : action.fly.width;
  }
  return undefined;
}

/** What is wrong with choosing a thing, or with flying to it. Nothing at all, while the way to it is not here yet. */
function faultsOfChoice(
  { kept: _, ...view }: View,
  id: Id,
  { release, wayTo }: Known,
): readonly Fault[] | undefined {
  if (isDistant(release.navigation, id)) return DISTANT;
  if (isWaiting(release.navigation, id, view)) return UNBORN;
  // What a click has kept was found in the release when it was kept.
  const way = wayTo(id);
  if (release.navigation && way && beforeBranch(way, view)) return UNBORN;
  return way && faultsOnWay({ ...view, chosen: id, pin: { follows: 'body' } }, way);
}

/** What is still to go once a hand has asked for more. */
function glidingOn({ view, glide = {} }: Going, more: Exclude<Glided, { pace: Pace | ByFlow }>): Glide {
  return 'zoom' in more ? zoomOn(glide, view.width, more.zoom, more.at) : turnOn(glide, more.turn);
}

/** Only a release that limits travel waits for the page that gives the start of a picked branch. */
function picked(going: Going, id: Id | 'nothing', known: Known): Reading<Going> | undefined {
  const view = withoutPick(going.view);
  if (id === 'nothing') return { value: { ...going, view } };
  const faults = faultsOfChoice(view, id, known);
  if (!faults && known.release.navigation) return undefined;
  return faults && faults.length > 0 ? { faults } : { value: { ...going, view: { ...view, picked: id } } };
}

/**
 * Time at another pace. With a count of pictures that are shown in a second, it comes in by and by, and else at once. A
 * flight goes on, and ends at the date to which that pace leads.
 */
function atPace(going: Going, pace: Pace | ByFlow, moves: Moves, aSecond?: number): Going {
  const view = { ...going.view, pace };
  const now = going.run ? runningNow(going, going.run, moves) : stoppedAt(view.date);
  return byRun(
    { ...going, view },
    aSecond === undefined ? undefined : moves.toPace(view, now, aSecond),
    moves,
  );
}

/** The eye sets off. What was picked has done its work, and whatever still glides ends here. */
function setOff(
  { glide: _, flight: __, ...going }: Going,
  goal: Goal,
  known: Known,
): Reading<Going> | undefined {
  const { view, run } = going;
  const to = 'place' in goal ? goal.place.on : 'to' in goal ? goal.to : undefined;
  const faults = to === undefined ? [] : faultsOfChoice(view, to, known);
  if (!faults || faults.length > 0) return faults && { faults };
  const flight = known.moves.flightTo(view, goal, run);
  if (flight && isDistant(known.release.navigation, flight.end.chosen)) return { faults: DISTANT };
  if (flight && isWaiting(known.release.navigation, flight.end.chosen, view)) return { faults: UNBORN };
  if (!flight) return undefined;
  const { dormant, ...rest } = going;
  const keeps = dormant && flight.end.chosen === view.chosen;
  return {
    value: { ...rest, ...(keeps && { dormant }), view: withoutPick(view), flight: { flight, gone: 0 } },
  };
}
