import type { Id } from '../../contract/names.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View, Window } from '../../contract/view.ts';
import type { StateOfChosen } from '../act/notices.ts';
import type { HearStays } from '../act/stays.ts';
import type { Size } from '../act/threads.ts';
import { isDistant } from '../brain/access.ts';
import { AT_REST, nextPages } from '../brain/ahead.ts';
import { calledAround, calledIn } from '../brain/called.ts';
import { runToPace } from '../brain/changing.ts';
import { findByName } from '../brain/find.ts';
import { flightAtPace, flightTo, flownOn } from '../brain/flight.ts';
import { lineOfTime, paceOf } from '../brain/flow.ts';
import { turnBy } from '../brain/hand.ts';
import { choose, facingPlace, inside, stepIn, widened, zoomTo } from '../brain/moves.ts';
import { goNear } from '../brain/near.ts';
import { carriedBy, carry } from '../brain/over.ts';
import { planOf } from '../brain/plan.ts';
import { dateForPlate, pagesOfPlates, plateUnder } from '../brain/plate.ts';
import { aimedFrom, zoomedAt } from '../brain/pointer.ts';
import { joinOf } from '../brain/stand.ts';
import { runIntoEnd } from '../brain/stopping.ts';
import { goTo, runTo, withPlate } from '../brain/time.ts';
import { lastOf, subjectAt } from '../brain/tree.ts';
import { wholeRuler } from '../brain/whole.ts';
import { risenAt } from '../brain/widths.ts';
import type { CookedPage } from '../load/fetcher/cooked.ts';
import { type Fetchers, keyOf, type Told, type Wanted } from '../load/fetching.ts';
import { Loader } from '../load/loader.ts';
import type { Known } from '../plan/known.ts';
import { isSettled, type Need, type Plan, type Stop } from '../plan/plan.ts';
import type { Painted } from '../shared/theme.ts';
import { HeldPages, type Places } from './held.ts';
import type { Moves, Parts } from './parts.ts';
import type { Screen } from './screen.ts';
import { Speed } from './speed.ts';

/** What the parts of the engine are joined from. */
export interface Wiring {
  /** The name of the release. */
  readonly release: string;
  /**
   * The view of a link. The page of what it chooses, and that of what a click has kept, are asked for together with the
   * root of the release, because all of them have an address.
   */
  readonly link?: View;
  /** Starts whoever fetches. All that they tell goes to the one who is given. */
  readonly fetchersFor: (hear: (news: readonly Told<CookedPage>[]) => void) => Fetchers;
  /** The instant in ms since 1970. */
  readonly now: () => number;
  /** What draws, as long as a chip is open. Leave it out when the page draws the picture. */
  readonly screen?: () => Screen | undefined;
  readonly places?: Places;
  readonly onStays?: HearStays;
  readonly deferForms?: boolean;
}

export interface Wired extends Parts {
  /** What was worked out last. */
  readonly plan: Plan | undefined;
  /** The room, with every page in it. */
  readonly held: Pick<HeldPages, 'has' | 'count' | 'places' | 'known'>;
}

/**
 * The outside of a thing names the pages of all that lies in it, of the outlines of its maps and of the rules for its ground,
 * and does not say how long they are. Most are about as long as this.
 */
const NAMED_BYTES = 4_000;

/** A page with coarse looks is far longer. The cook fills it to about so much, and names it without its length as well. */
const LOOKS_BYTES = 96 * 1024;

/** So does one with a climate, which holds some thirty maps. */
const CLIMATE_BYTES = 88 * 1024;

/** And so does the one with the known ground of a globe, with all of its towns. */
const KNOWN_BYTES = 330 * 1024;

/** From the last byte of a page until it can be drawn, in ms: a picture's time to unpack it, and one to take it in. */
const UNPACKED_AND_IN = 2 * (1000 / 60);

/** Joins the loader and the brain. Nothing here waits, and a picture is worked out from what is held. */
export function wire({
  release,
  link,
  fetchersFor,
  now,
  screen,
  places,
  onStays,
  deferForms,
}: Wiring): Wired {
  const held = new HeldPages(release, places, onStays, screen !== undefined, deferForms);
  const loader: Loader<CookedPage> = new Loader({
    fetchers: fetchersFor((news) => loader.told(news)),
    room: held,
    order: () => wantedNow(),
    now,
  });
  const speed = new Speed();
  let plan: Plan | undefined;
  let shown: { readonly view: View; readonly window: Window; readonly painted: Painted } | undefined;
  /** What draws in this turn, and the last plan that it has drawn. */
  let on: Screen | undefined;
  let drawn: Plan | undefined;
  /** Whether that picture lacks something, because what draws it was not built yet. */
  let isLacking = false;
  let isMoving = false;
  /** Where the flight ends that is under way. */
  let end: View | undefined;
  /** Whether it was said that there is no release. It is said once, and not again at every picture. */
  let isToldOfNone = false;
  /** The pages that a move asked for and that are not here yet, by their keys, in this turn and in the one before. */
  let [wishes, before] = [new Map<string, Wanted>(), new Map<string, Wanted>()];
  const wish = (wanted: Wanted) => wishes.set(keyOf(wanted), wanted);
  const wishForThing = (of: Id) => wish({ address: { release, holds: 'thing', of } });
  /** What took place in the block, or what matters most of it. */
  const theTimes: Wanted = { address: { release, holds: 'times', piece: 0 } };

  /** Whether what the last picture lacks is built by now. */
  const isBuilt = () => isLacking && drawn !== undefined && on?.canDraw(drawn) === true;

  const known = (): Known => {
    if (!held.known) throw new Error('No release is here, so there is nothing to move about in.');
    return held.known;
  };

  const moves: Moves = {
    wholeRuler: (view) => wholeRuler(known(), view),
    aboutAt: (view) => aboutAt(known(), view),
    paceOf: (view) => paceOf(known(), view),
    aroundAt: (view) => calledAround(known(), view),
    timeAt: (view) => lineOfTime(known(), view),
    chosen(view, id) {
      const next = choose(known(), view, id);
      if (!next) wishForThing(id);
      return next;
    },
    turned(view, hand, size) {
      speed.turned(now(), hand);
      return turnBy(known(), view, windowOf(size), hand);
    },
    nearestWidth(view) {
      const block = known();
      const { navigation } = block.release;
      if (!navigation || view.chosen === navigation.root) return undefined;
      const chosen = block.outside(view.chosen);
      if (!chosen?.inside || chosen.body) return undefined;
      const inner = inside(block, view);
      return inner && isDistant(navigation, inner.thing) ? inner.width : undefined;
    },
    zoomed(view, width) {
      const least = width < view.width ? moves.nearestWidth?.(view) : undefined;
      if (least !== undefined && width < least) width = Math.min(least, view.width);
      const next = zoomTo(known(), view, width);
      if (next) speed.zoomed(now(), view.width, next.width);
      else wishForThing(view.chosen);
      return next;
    },
    dated(view, date, doubt, over) {
      const next = doubt ? goNear(known(), view, date, doubt, over) : goTo(known(), view, date);
      if (!next) wishForThing(view.chosen);
      return next;
    },
    ran(view, run) {
      const next = runTo(known(), view, run);
      if (!next) wishForThing(view.chosen);
      return next;
    },
    toPace: (view, now, aSecond) => runToPace(known(), view, now, aSecond),
    intoEnd: (view, speed, aSecond) => runIntoEnd(known(), view, speed, aSecond),
    widened(view, from, inFull) {
      const next = widened(known(), view, from, inFull);
      if (!next) wishForThing(view.chosen);
      return next;
    },
    facingPlace: (view) => facingPlace(known(), view),
    overGround: (view) => view.width < (joinOf(known(), view) ?? 0),
    riding(view, taken) {
      const { of, view: then, prefer, aimedOn } = taken;
      const [body, place] = [known().outside(of), then.angles.ground];
      if (!body || !place) return undefined;
      const date = taken.latest ? dateForPlate(body, then.date) : then.date;
      const outlines = (page: PageName) => held.outlines(page) ?? [];
      // During one wheel gesture the target and the pin move together. A new page interval should
      // not interrupt the glide while the point is still inside the original sheet.
      if (prefer && aimedOn && compareDates(aimedOn, then.date) !== 0) {
        const start = dateForPlate(body, aimedOn);
        const rest = carry(place, carriedBy(prefer, body, then.date), 'back');
        const there = carry(rest, carriedBy(prefer, body, start));
        if (plateUnder(body, there, start, outlines, prefer) === prefer)
          return withPlate(known(), view, taken, prefer);
      }
      const pages = pagesOfPlates(body, date).map((page) => ({ page, layers: held.outlines(page) }));
      for (const { page, layers } of pages) {
        if (layers) continue;
        const wanted = { page, bytes: NAMED_BYTES, holds: 'outlines' } as const;
        // A temporary outage cannot decide which ground the visitor is following.
        // Keep the original lookup in the loader's retry queue until it can answer.
        if (taken.latest && loader.unavailable(wanted)) return view;
        wish(wanted);
      }
      if (pages.some(({ layers }) => !layers)) return undefined;
      const plate = plateUnder(body, place, date, outlines, prefer);
      if (plate === undefined || plate === NO_PLATE) return view;
      // Only an unrotated join shares coordinates with the later picture.
      if (
        compareDates(date, then.date) !== 0 &&
        (carriedBy(plate, body, date) || carriedBy(plate, body, then.date))
      )
        return view;
      return withPlate(known(), view, taken, plate);
    },
    steppedIn(view, width) {
      const next = stepIn(known(), view, width);
      const { chosen } = next?.view ?? view;
      if (isDistant(known().release.navigation, chosen)) {
        const stopped = moves.zoomed(view, width);
        return stopped && { view: stopped, times: 1 };
      }
      if (next && (chosen === view.chosen || known().thing(chosen))) {
        speed.zoomed(now(), view.width * next.times, next.view.width);
        return next;
      }
      // A view never stands on a thing before its own page is here. Until then the zoom goes on as it was going.
      wishForThing(chosen);
      const zoomed = moves.zoomed(view, width);
      return zoomed && { view: zoomed, times: 1 };
    },
    aimedFrom: (view, aim) => aimedFrom(known(), view, aim),
    zoomedAt(view, width, aim, size) {
      const next = zoomedAt(known(), view, width, windowOf(size), aim);
      if (!next) return undefined;
      const { chosen } = next.view;
      // As with a step in, the view stands on nothing before its own page is here.
      if (chosen !== view.chosen && !known().thing(chosen)) {
        wishForThing(chosen);
        return undefined;
      }
      speed.zoomed(now(), view.width, next.view.width, next.aim);
      return next;
    },
    flightTo(view, goal, run) {
      const flight = flightTo(known(), view, goal, run);
      if (!flight) wishForThing(view.chosen);
      return flight;
    },
    flownOn(flight, view, before, gone) {
      const next = flownOn(known(), flight, view, before, gone);
      if (next) speed.zoomed(now(), view.width, next.width);
      else wishForThing(view.chosen);
      return next;
    },
    flightAtPace: (flight, view, gone, run) => flightAtPace(known(), flight, view, gone, run),
  };

  return {
    held,
    get plan() {
      return plan;
    },
    get release() {
      return held.known?.release;
    },
    get happened() {
      return held.happened;
    },
    get line() {
      return loader.line;
    },
    moves,
    takeIn() {
      [before, wishes] = [wishes, new Map()];
      held.begin(now());
      if (on !== screen?.()) {
        on = screen?.();
        drawn = undefined;
        held.onto(on?.pools);
        // There is other room now, so what found none before is asked for.
        loader.wantsElse();
      }
      loader.takeIn();
      for (const { key, page } of held.specimens) on?.prepareForSample(key as PageName, page.specimen);
      if (held.hasNoRoot && !isToldOfNone) {
        isToldOfNone = true;
        throw new Error(`No release "${release}" lies at the address that was given.`);
      }
      const hasNews = held.takeNews() || (plan?.isComingOut ?? false);
      // What the last picture lacked may be here by now. Then the same plan makes another one.
      if (!on?.hasMore && !isBuilt() && !(on?.leansBack && !isMoving)) return hasNews;
      drawn = undefined;
      return true;
    },
    wayTo(id) {
      const known = held.known;
      if (!known) return undefined;
      const entry = known.thing(id);
      if (entry === 'none') return [];
      // The page of its parent would do to choose it, but no date could be found from there. So a view never stands on a
      // thing before its own page is here, and nothing that is done after a choice has to wait for one.
      if (!entry) wishForThing(id);
      return entry?.way;
    },
    get names() {
      return plan && shown ? calledIn(known(), plan, shown.view) : [];
    },
    get surface() {
      if (!plan || risenAt(plan.width) > 0) return undefined;
      return this.referenceSurface;
    },
    get referenceSurface() {
      const centre = plan?.centre;
      if (!plan?.eye || centre?.stage !== 'surface' || plan.samples) return undefined;
      const globe = plan.things.find(({ thing }) => thing === centre.thing);
      if (globe?.drawn !== 'globe' || !globe.ball || globe.ball.flat || globe.strength < 1) return undefined;
      const { thing, at, radius, ball } = globe;
      return { thing, at, radius, axes: ball.axes, perspective: plan.eye.perspective };
    },
    found(typed) {
      const { found, missing = [] } = findByName(known(), typed);
      for (const piece of missing) wish({ address: { release, holds: 'names', piece } });
      return found;
    },
    drawnAt: (size, isMoving) => on?.drawnAt(size, isMoving) ?? size,
    get often() {
      return on?.often ?? 'as a rule';
    },
    late: () => on?.late(),
    leavesOut: (refreshes) => on?.leavesOut(refreshes) === true,
    get leansBack() {
      return on?.leansBack === true;
    },
    get loops() {
      return on?.loops;
    },
    get terrainDegraded() {
      return on?.terrainDegraded === true;
    },
    get canPaint() {
      return on?.canPaint !== false;
    },
    show(view, window, painted, goesOn = false) {
      plan = planOf(known(), view, window);
      held.start(plan.restsOn, plan.isComingOut, plan.stays);
      if (shown && !isSameWindow(shown.window, window)) loader.wantsElse();
      const isAsBefore =
        view === shown?.view &&
        painted === shown.painted &&
        drawn !== undefined &&
        !isBuilt() &&
        isSamePicture(plan, drawn);
      shown = { view, window, painted };
      if (on && !isAsBefore) {
        on.draw(plan, held, painted, isMoving || goesOn);
        drawn = plan;
        isLacking = !on.canDraw(plan);
      }
      onStays?.({
        view,
        shown: plan.stays.flatMap(({ of, pages, metre }) => {
          return pages.map(({ page, reached, radius, least, comesOut }) => {
            return { of, page, reached, radius, least, comesOut, metre };
          });
        }),
      });
      if (!plan.eye || (screen && !on)) return 'not here yet';
      const isWhole = on?.isWhole !== false && !(on && isLacking);
      return isSettled(plan) && isWhole ? 'all' : 'still coarse';
    },
    moved(isOnTheMove, hasJumped, endOfFlight) {
      isMoving = isOnTheMove;
      if (hasJumped) speed.forget();
      const isBoundElsewhere = endOfFlight !== undefined && endOfFlight !== end;
      end = endOfFlight;
      if (isBoundElsewhere || [...wishes.keys()].some((key) => !before.has(key))) loader.wantsElse();
      loader.moved(isMoving, hasJumped);
    },
  };

  /** What is wanted now, first things first. */
  function* wantedNow(): Generator<Wanted | Stop, void> {
    if (!held.known) {
      yield { address: { release, holds: 'root' } };
      for (const of of thingsIn(link)) yield { address: { release, holds: 'thing', of } };
      return;
    }
    for (const [key, wanted] of wishes) {
      held.use(key);
      yield wanted;
    }
    if (!shown) return;
    // It is one small page for the whole visit. So it comes before all that lies ahead, once a picture lacks nothing.
    if (plan && isSettled(plan)) yield theTimes;
    const going = isMoving ? speed.now(now()) : AT_REST;
    const wait = loader.wait + UNPACKED_AND_IN;
    /** What was asked about. Once there are as many pages as there are slots for them, the rest would only drive them out. */
    const about = {
      tiles: new Set<string>(),
      pictures: new Set<string>(),
      heights: new Set<string>(),
      stays: new Set<string>(),
      specimens: new Set<string>(),
      catalogues: new Set<string>(),
    };
    const isComing = (need: Need): boolean => {
      const wanted = wantedFor(need);
      const key = keyOf(wanted);
      const role = roleOf(need);
      if (role && !about[role].has(key)) {
        if (about[role].size >= held.places[role]) return true;
        about[role].add(key);
      }
      // They are asked for a second ahead, whether they are here or not.
      if (role === 'stays' || role === 'heights') on?.prepareForGround();
      held.use(key);
      return loader.isComing(wanted);
    };
    for (const need of nextPages(held.known, shown.view, shown.window, { going, wait, end }, isComing)) {
      yield typeof need === 'string' ? need : wantedFor(need);
    }
    yield theTimes;
  }
}

/** The things that a view names. */
function thingsIn(view: View | undefined): readonly Id[] {
  return view ? [view.chosen, ...(view.kept ? [view.kept.thing] : [])] : [];
}

/** The pool that a page goes to, where a picture may want more of its sort than there is room for. */
function roleOf(need: Need): Exclude<keyof Places, 'outsides' | 'directory' | 'waiting'> | undefined {
  if ('tile' in need) return 'tiles';
  if ('picture' in need) return 'pictures';
  if ('heights' in need) return 'heights';
  if ('stays' in need) return 'stays';
  if ('catalogue' in need) return 'catalogues';
  return 'specimen' in need ? 'specimens' : undefined;
}

/** The page that a plan needs, as the loader is asked for it. */
export function wantedFor(need: Need): Wanted {
  if ('directory' in need) return { address: need.directory };
  if ('outsides' in need) return { page: need.outsides, bytes: NAMED_BYTES, holds: 'outsides' };
  if ('looks' in need) return { page: need.looks, bytes: LOOKS_BYTES, holds: 'looks' };
  if ('outlines' in need) return { page: need.outlines, bytes: NAMED_BYTES, holds: 'outlines' };
  if ('climate' in need) return { page: need.climate, bytes: CLIMATE_BYTES, holds: 'climate' };
  if ('knownGround' in need) {
    return { page: need.knownGround, bytes: KNOWN_BYTES, holds: 'known ground' };
  }
  if ('typical' in need) return { page: need.typical, bytes: NAMED_BYTES, holds: 'typical' };
  // Nothing of it comes over the line.
  if ('here' in need) return { page: need.here, bytes: 0, holds: 'here' };
  if ('stays' in need) return { page: need.stays, bytes: need.bytes, holds: 'stays' };
  if ('specimen' in need) return { page: need.specimen, bytes: need.bytes, holds: 'specimen' };
  if ('catalogue' in need) return { page: need.catalogue, bytes: need.bytes, holds: 'catalogue' };
  if ('picture' in need) return { page: need.picture, bytes: need.bytes, holds: 'picture' };
  if ('heights' in need) return { page: need.heights, bytes: need.bytes, holds: 'heights' };
  return { page: need.tile, bytes: need.bytes };
}

/** What has become of the chosen thing. */
function aboutAt(known: Known, { chosen, date }: View): StateOfChosen {
  const { state, way } = subjectAt(known, chosen, date) ?? {};
  if (state && way && state !== 'not known yet' && state !== 'not in the release') {
    return { state, about: lastOf(way).id };
  }
  // Only the page of its parent is here, and that does not hold what stands in for it.
  return { state: stateByLife(known, chosen, date), about: chosen };
}

function stateByLife(known: Known, id: Id, date: ExactDate): StateOfChosen['state'] {
  const { life, becomes } = known.outside(id) ?? {};
  if (!life) return 'gone';
  if (compareDates(date, life.start.date) < 0) return 'not there yet';
  return becomes === undefined ? 'gone' : 'became another';
}

/** A drag goes by the size of the picture alone. */
function windowOf({ across, down }: Size): Window {
  return { across, down, quality: { across, down, pictures: 60 }, beat: 0 };
}

/**
 * Whether two plans of one view give the same picture. A plan follows from its window and from the pages that it rests on.
 * Most pages that come are for a picture which lies ahead, and change nothing in this one.
 */
function isSamePicture(one: Plan, other: Plan): boolean {
  if (one.isComingOut || other.isComingOut) return false;
  const [a, b] = [one.restsOn, other.restsOn];
  if (!isSameSize(one.window, other.window) || one.window.beat !== other.window.beat) return false;
  if (a.pages.length !== b.pages.length || a.directory.length !== b.directory.length) return false;
  if (a.pages.some((page, at) => page !== b.pages[at])) return false;
  return a.directory.every(
    (address, at) => keyOf({ address }) === keyOf({ address: b.directory[at] as PageAddress }),
  );
}

function isSameSize(one: Window, other: Window): boolean {
  const [a, b] = [one.quality, other.quality];
  return isSameWindow(one, other) && a.across === b.across && a.down === b.down;
}

/** Which tiles are wanted goes by the window, and not by how many pixels the chip has time for. */
function isSameWindow(one: Window, other: Window): boolean {
  return one.across === other.across && one.down === other.down;
}
