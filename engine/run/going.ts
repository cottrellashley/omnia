import type { Ruler } from '../../contract/release.ts';
import { isByFlow, isStill, type Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Size } from '../act/threads.ts';
import type { PaceNow } from '../brain/changing.ts';
import { countedFrom, isChanging, type Run, roundsByOf, speedOf } from '../brain/clock.ts';
import type { Flight } from '../brain/flight.ts';
import { countedAnew, type Glide, glideOn } from '../brain/glide.ts';
import type { SteppedIn } from '../brain/moves.ts';
import { type Aim, aimAt } from '../brain/pointer.ts';
import { type Moved, type PlaceTakenUp, placeAfter } from '../brain/time.ts';
import type { PictureTime } from './loop.ts';
import type { Moves } from './parts.ts';

/*
 * What goes on by itself from one picture to the next: a glide, the time and a flight. Each step is a plain function of
 * where the visit stands and of how long the picture lasts, so nothing in here has a clock of its own.
 */

/** A view, and what goes on in it by itself until it comes to its end. */
export interface Going {
  readonly view: View;
  /** The view to return to once this release opens the way in. */
  readonly dormant?: Pick<Going, 'view' | 'inFull' | 'place' | 'tracking'>;
  /** While time runs. */
  readonly run?: Run;
  /** What is still to go of a zoom and a turn that a hand has asked for. */
  readonly glide?: Glide;
  /** What the last zoom at a spot of the picture is for, until anything but such a zoom moves the view. */
  readonly aim?: Aim;
  /** While the eye flies. */
  readonly flight?: UnderWay;
  /** A person's choice for this body survives a hand taking up another place, even where no plate is known. */
  readonly tracking?: 'land' | 'coordinates';
  /** A place that the pin took up as the date moved, until a page has said which plate carries it. */
  readonly place?: PlaceTakenUp;
  /** How wide the view is on a date on which the whole is at its largest, while it is not as wide as that. */
  readonly inFull?: number;
}

/** A flight, and how many seconds of it are over. */
export interface UnderWay {
  readonly flight: Flight;
  readonly gone: number;
}

/** What a step follows from, beside where the visit stands. */
export interface During extends PictureTime {
  readonly size: Size;
  readonly moves: Moves;
}

/**
 * A picture's part of a glide. A step in can go to something else than what the view is about, and that is chosen from then
 * on. While a page is not here that a zoom needs, the glide waits as a whole.
 */
export function glided(going: Going, { aSecond, passed, size, moves }: During, whole?: Ruler): Going {
  const { glide, aim: before, ...rest } = going;
  const { view } = going;
  if (!glide) return going;
  // The ruler can move with time between two pictures of one gesture.
  const target =
    whole && glide.width !== undefined
      ? { ...glide, width: Math.max(whole.smallest, Math.min(whole.largest, glide.width)) }
      : glide;
  const now = glideOn(target, view.width, passed / aSecond);
  const isZoom = now.width !== undefined && now.width !== view.width;
  const isIn = isZoom && now.width < view.width;
  const spot = !whole && glide.at ? aimAt(glide.at, before) : undefined;
  const at = spot && isIn ? moves.aimedFrom(view, spot) : spot;
  const aimed = at && !at.rests && isZoom ? moves.zoomedAt(view, now.width, at, size) : undefined;
  const zoomed = aimed ? { view: aimed.view, times: 1 } : zoomedTo(now.width);
  if (!zoomed) return going;
  const next = now.turn ? moves.turned(zoomed.view, now.turn, size) : zoomed.view;
  const aim = now.turn ? undefined : (aimed?.aim ?? at);
  const { width: to, turn } = now.rest ?? {};
  // At an end of the ruler nothing of the zoom is left, however far the hand still went.
  const isAtEnd = now.width !== undefined && zoomed.view.width !== now.width * zoomed.times;
  const left = countedAnew(
    {
      ...(!isAtEnd && to !== undefined && { width: to * zoomed.times, ...(glide.at && { at: glide.at }) }),
      ...(turn && { turn }),
    },
    zoomed.view.width,
    next.width,
  );
  const isLeft = left.width !== undefined || left.turn !== undefined;
  return {
    ...altered(rest, next, moves, isZoom && !now.turn ? { target: aim?.on } : undefined),
    ...(aim && { aim }),
    ...(isLeft && { glide: left }),
  };

  function zoomedTo(width: number | undefined): SteppedIn | undefined {
    if (width === undefined || width === view.width) return { view, times: 1 };
    // An inward step normally selects the thing at the centre. It may not exist yet.
    if (!whole && width < view.width) return moves.steppedIn(view, width);
    const zoomed = moves.zoomed(view, width);
    return zoomed && { view: zoomed, times: 1 };
  }
}

/**
 * The same by another run of time, or by none, once its view may be at another pace. A flight goes on, and ends at the date
 * to which that leads. Where it cannot go on as it was at that pace, another one begins that leads to the same thing.
 */
export function byRun(
  { run: _, flight: underWay, ...rest }: Going,
  run: Run | undefined,
  moves: Moves,
): Going {
  const onward = { ...rest, ...(run && { run }) };
  if (!underWay) return onward;
  const { flight, gone } = underWay;
  const next = moves.flightAtPace(flight, rest.view, gone / flight.seconds, run);
  if (!next) return { ...onward, flight: underWay };
  return { ...onward, flight: { flight: next.flight, gone: next.gone * next.flight.seconds } };
}

/**
 * The time of one picture, or of several where one came late. Time that comes to an end of the release slows down before
 * it. In several pictures at once it could go past the date from which it has to, so then it goes on in halves.
 */
export function afterTime(going: Going, during: During): Going {
  // An explicit land request must resolve at its source date. Never show a new date on a provisional fixed pin.
  if (going.place?.latest || going.dormant?.place?.latest) return going;
  const { passed } = during;
  const from = nearEnd(going, during);
  const next = runOn(from, during);
  const isRunning = from.run && !from.run.change?.rest;
  if (passed < 2 || !isRunning || (next.run && nearEnd(next, during) === next)) return next;
  const first = Math.floor(passed / 2);
  return afterTime(afterTime(from, { ...during, passed: first }), { ...during, passed: passed - first });
}

/** The same, by a run that slows down from here on, if time comes to an end of the release within moments. */
function nearEnd(going: Going, { aSecond, moves }: During): Going {
  const { view, run } = going;
  if (isStill(view.pace) || run?.change?.rest) return going;
  const slower = moves.intoEnd(view, paceNow(going, moves), aSecond);
  return slower ? byRun(going, slower, moves) : going;
}

/**
 * The time of some pictures by the run that is under way. The first picture in which it runs at once still shows the date
 * from which it runs. A run lasts for as long as another pace comes in, also where that is to stand still.
 */
function runOn(going: Going, { aSecond, passed, moves }: During): Going {
  const { view, run, ...rest } = going;
  if (isStill(view.pace) && !(run && isChanging(run))) return { ...rest, view };
  const now = timed();
  const ran = moves.ran(view, now);
  const next = ran && movedTo({ ...rest, view }, ran, moves);
  // While no page says what the view is about, it waits at its date, and the pictures go on to count.
  if (!next) return { ...going, run: now };
  const isOver = isStill(next.view.pace) && !(isStill(view.pace) && isChanging(now));
  return { ...next, ...(!isOver && { run: now }) };

  function timed(): Run {
    if (!run) return { from: view.date, aSecond, pictures: 0 };
    if (run.aSecond === aSecond) return { ...run, pictures: run.pictures + passed };
    return { ...countedFrom(run, view.date, moves.paceOf(view), aSecond), pictures: passed };
  }
}

/** A picture's part of a flight, at the date that it has. While a page is not here that it needs, it waits where it is. */
export function flown(going: Going, { aSecond, passed, moves }: During): Going {
  const { flight: underWay, ...rest } = going;
  if (!underWay) return going;
  const { flight, gone: before } = underWay;
  const gone = before + passed / aSecond;
  // It ends in the picture that is nearest to its last instant.
  const isThere = gone > flight.seconds - 0.5 / aSecond;
  const next = moves.flownOn(
    flight,
    going.view,
    before / flight.seconds,
    isThere ? 1 : gone / flight.seconds,
  );
  if (!next) return going;
  return { ...altered(rest, next, moves), ...(!isThere && { flight: { flight, gone } }) };
}

/**
 * The same once its flight is ended by whatever a person does next. The picture stays, and is from then on about the thing
 * that the eye was flying to.
 */
export function landed(going: Going, moves: Moves): Going {
  const { flight: underWay, ...rest } = going;
  if (!underWay) return going;
  const { view } = going;
  const { chosen } = underWay.flight.end;
  return altered(rest, chosen === view.chosen ? view : (moves.chosen(view, chosen) ?? view), moves);
}

/**
 * The same once its date has moved. On the way the pin may have taken up a place. Where the whole is of another size then,
 * the view may be of another width, and what is still to go of a zoom counts from that. Nothing, while a page is not here
 * that this needs.
 */
export function movedTo({ inFull, ...going }: Going, next: Moved, moves: Moves): Going | undefined {
  const { place, glide, ...rest } = going;
  const taken = going.tracking === 'coordinates' ? undefined : placeAfter(place, going.view, next);
  const wide = moves.widened(next.view, going.view.date, inFull);
  return (
    wide && {
      ...rest,
      ...wide,
      view: going.tracking ? moves.facingPlace(wide.view) : wide.view,
      ...(taken && { place: taken }),
      ...(glide && { glide: countedAnew(glide, going.view.width, wide.view.width) }),
    }
  );
}

/**
 * The same once another move has altered its view. What is still to go of a zoom makes the picture as many times wider or
 * narrower as before. Which flow of time counts goes by what is chosen and by the width, so a run by the flow goes on from
 * here by another one.
 */
export function altered(
  { view: before, run, glide, inFull, place, tracking, ...rest }: Going,
  view: View,
  moves: Moves,
  zoom?: { readonly target?: Aim['on'] },
): Going {
  const isAsWide = view.width === before.width;
  const isOther = run && isByFlow(view.pace) && !(isAsWide && view.chosen === before.chosen);
  const next: Going = {
    ...rest,
    view,
    ...(isAsWide && inFull !== undefined && { inFull }),
    ...(run && { run: isOther ? byFlowOf(view, before, run, moves) : run }),
    ...(glide && { glide: countedAnew(glide, before.width, view.width) }),
  };
  if (before.chosen !== view.chosen) return next;
  // A centre zoom through the ground/space join changes reference frame, not the chosen point. A
  // turn in space releases it, so the next descent will instead take up the newly indicated ground.
  if (
    zoom &&
    tracking &&
    before.pin.follows === 'place' &&
    view.pin.follows === 'body' &&
    before.angles.ground &&
    (!moves.overGround(before) || !moves.overGround(view))
  ) {
    const angles = { ...view.angles, ground: before.angles.ground };
    return { ...next, tracking, view: { ...view, pin: before.pin, angles }, ...(place && { place }) };
  }
  if (view.pin.follows === 'place')
    return { ...next, ...(place && { place }), ...(tracking && { tracking }) };
  if (!tracking) return next;
  // Aimed zoom and drag both release the pin. Before any clock step, interpret the new geographic pair
  // under the same choice. Away from the ground, leave the stars or sample in charge of the eye.
  if (!view.angles.ground || view.angles.sample || !moves.overGround(view)) return { ...next, tracking };
  const here: View = { ...view, pin: { ...view.pin, follows: 'place' } };
  const held = { ...next, tracking, view: here };
  if (tracking === 'coordinates' || Math.abs(view.angles.ground[1]) === 90) return held;
  const target = zoom?.target;
  const prefer = before.pin.rides ?? place?.prefer;
  const aimedOn =
    target?.sheet && target.sheet.rides === prefer && target.of === view.chosen && target.sheet.date;
  return takingLand(held, moves, { ...(prefer && { prefer }), ...(aimedOn && { aimedOn }) });
}

/** Follow the new point in its own right. In overlapping outlines a hand can stay on its existing sheet. */
export function takingLand(
  going: Going,
  moves: Moves,
  sheet: Pick<PlaceTakenUp, 'prefer' | 'aimedOn'> = {},
): Going {
  const { view } = going;
  const place: PlaceTakenUp = { of: view.chosen, view, latest: true, ...sheet };
  return riding({ ...going, tracking: 'land', place }, moves);
}

/** A page that has come since may say which plate carries the place that the pin took up. */
export function riding(going: Going, moves: Moves): Going {
  // A shared destination can be waiting on both a branch and the outline for its original date.
  if (going.dormant?.place) {
    const dormant = riding(going.dormant, moves);
    if (dormant !== going.dormant) going = { ...going, dormant };
  }
  if (!going.place) return going;
  const { place, ...rest } = going;
  const view = moves.riding(going.view, place);
  return view ? { ...rest, view } : going;
}

/**
 * A run by the flow, from a view on that is about something else or as wide as another one. Where the flow of another thing
 * counts from here on, time goes over to the pace of that as it does to any other.
 */
function byFlowOf(view: View, before: View, run: Run, moves: Moves): Run {
  const [last, next] = [before, view].map((view) => moves.timeAt(view)?.of);
  const isSame = last === next || last === undefined || next === undefined;
  if (isSame || run.change?.rest) return countedFrom(run, view.date, moves.paceOf(view));
  return moves.toPace(view, runningNow({ view: before }, run, moves), run.aSecond);
}

/** How fast time runs in a picture. While another pace comes in, that is not yet the one which was asked for. */
export function paceNow({ view, run }: Pick<Going, 'view' | 'run'>, moves: Moves): Pace {
  const pace = moves.paceOf(view);
  return run ? speedOf(run, pace) : pace;
}

/** How time runs in a picture by a run, and by which paces the picture shows whatever goes round. */
export function runningNow({ view }: Pick<Going, 'view'>, run: Run, moves: Moves): PaceNow {
  const pace = moves.paceOf(view);
  return { speed: speedOf(run, pace), roundsBy: roundsByOf(run, pace) };
}
