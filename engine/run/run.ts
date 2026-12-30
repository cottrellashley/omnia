import type { Quality, View } from '../../contract/view.ts';
import type { Move, Search } from '../act/actions.ts';
import type { AboutLine, Notice, Settled } from '../act/notices.ts';
import type { Asked, Opening, ToEngine } from '../act/threads.ts';
import { isDistant, isWaiting, onlyWhole } from '../brain/access.ts';
import { isChanging } from '../brain/clock.ts';
import { phaseFor, runOn } from './beat.ts';
import { runningNow } from './going.ts';
import { everyPicture, type PictureTime } from './loop.ts';
import { type Painting, paintedIn, painting } from './painting.ts';
import type { Held, Parts } from './parts.ts';
import { nextVisit, type Visit } from './visit.ts';

/**
 * A view counts as moving until it has stood for so long, in seconds. A slow hand leaves some pictures out between two
 * of its steps, and the loader is not to start afresh at each of them.
 */
const A_MOMENT = 0.1;
/** A view that has stood for so long is drawn with all its pixels, whatever that costs the chip, in seconds. */
const AT_REST = 0.3;

/**
 * Runs the engine at one end of a port, once the page has said its opening. For each picture it takes in what came,
 * does what was asked, and lets time go on. Where that makes another picture, it has it drawn and then tells of it.
 */
export function runEngine(port: MessagePort, partsFor: (opening: Opening) => Parts): void {
  // The page hears of a turn that breaks from the browser. Of a promise that breaks it would hear nothing.
  addEventListener('unhandledrejection', ({ reason }) => {
    port.postMessage({ broken: `The engine broke. ${reason}` } satisfies Notice);
  });
  port.onmessage = ({ data }: MessageEvent<ToEngine>) => {
    if ('opening' in data) runVisit(port, data.opening, partsFor(data.opening));
  };
}

function runVisit(
  port: MessagePort,
  { first, size: opened, picture, theme: chosen, isStill }: Opening,
  parts: Parts,
): void {
  const tell = (notice: Notice) => port.postMessage(notice);
  let [size, theme] = [opened, chosen];
  /** What came since the last turn that did not break. */
  let asked: readonly Asked<Move>[] = [];
  /** Who looks for a name and has no answer yet. */
  let seeking: readonly Asked<Search>[] = [];
  // Nobody knows any more what a person did before a breakdown. So only an answer to the last picture still counts.
  let visit: Visit = { picture, touched: picture, waits: [] };
  let shown: LastShown | undefined;
  /** How far the beat has gone, from 0 up to 1. */
  let beat = 0;
  /** For how many pictures' time the view has stood. */
  let stood = Number.POSITIVE_INFINITY;
  let isOpened = false;
  let isToldOfTimes = false;
  /** What was told of the line last. */
  let line: AboutLine['line'] | undefined;

  for (const one of first) take(one);
  port.onmessage = ({ data }: MessageEvent<ToEngine>) => {
    if ('action' in data) take(data);
    else if ('size' in data) size = data.size;
    else if ('theme' in data) theme = data.theme;
  };
  everyPicture(
    (_, time) => {
      try {
        turn(time);
      } catch (error) {
        // Nothing of it was done, and whoever asked is not to wait for it. The next turn starts from where the last one was.
        letGo([...asked, ...seeking]);
        [asked, seeking] = [[], []];
        // What waited for a page may be what broke, and it would break each turn from now on.
        if (parts.release) {
          const { pendingDate, waits, ...rest } = visit;
          letGo(pendingDate ? [...waits, pendingDate] : waits);
          visit = { ...rest, waits: [] };
        }
        throw error;
      }
    },
    () => parts.often ?? 'as a rule',
    (refreshes) => parts.leavesOut?.(refreshes) === true,
  );

  function take({ action, ...rest }: Asked): void {
    if ('find' in action) seeking = [...seeking, { action, ...rest }];
    else asked = [...asked, { action, ...rest }];
  }

  /** Answers whoever looks for a name, and says whether it could. It changes nothing, so no view follows from it. */
  function hasAnswered({ action: { find: typed }, number }: Asked<Search>, view: View | undefined): boolean {
    const navigation = parts.release?.navigation;
    if (navigation && !view) return false;
    const found = view && onlyWhole(navigation, view) ? [] : parts.found(typed);
    if (found) {
      const open =
        navigation && view
          ? found.filter(({ at }) => !isDistant(navigation, at) && !isWaiting(navigation, at, view))
          : found;
      tell({ found: open, typed, number });
    }
    return found !== undefined;
  }

  function letGo(given: readonly Asked[]): void {
    for (const { action, number } of given) tell({ refused: action, number, why: [] });
  }

  function turn(time: PictureTime): undefined {
    const hasNews = parts.takeIn();
    const { release, moves } = parts;
    if (parts.line && parts.line.line !== line) tell(parts.line);
    line = parts.line?.line ?? line;
    if (!release) {
      visit = { ...visit, picture: visit.picture + time.passed, waits: [...visit.waits, ...asked] };
      asked = [];
      parts.moved(false, false);
      return;
    }
    if (!isOpened) tell({ opened: release });
    isOpened = true;
    if (parts.happened && !isToldOfTimes) tell({ happened: parts.happened });
    isToldOfTimes = parts.happened !== undefined;

    const known = { release, moves, wayTo: (id: string) => parts.wayTo(id) };
    const next = nextVisit(visit, { asked, size, ...time }, known);
    const { view, run, glide, flight, place, tracking, dormant } = next.visit;
    seeking = seeking.filter((one) => !hasAnswered(one, view));
    const pin = place?.latest
      ? 'pending'
      : tracking === 'land' && view?.pin.follows === 'place' && !view.pin.rides
        ? 'unavailable'
        : tracking;
    // A jump is seen as a still, and so is what stands. Only what moves is drawn with fewer pixels on a slow chip.
    const goesOn = !next.hasJumped && view !== visit.view;
    const isMoving = goesOn || (!next.hasJumped && stood < AT_REST * time.aSecond);
    const best = parts.drawnAt(size);
    const drawn = isMoving ? parts.drawnAt(size, true) : best;
    const quality: Quality = { ...drawn, pictures: time.aSecond };
    if (isMoving && time.passed > 1) parts.late?.();
    // While another pace comes in, the picture is drawn at the speed that time has in it, and between the two paces.
    const now = view && run && isChanging(run) && runningNow({ view }, run, moves);
    const atPace = now ? { ...view, pace: now.speed, roundsBy: now.roundsBy } : view;
    const drawing = now && tracking && atPace ? moves.facingPlace(atPace) : atPace;
    const seconds = time.passed / time.aSecond;
    const paint =
      isStill || !shown
        ? paintedIn(theme)
        : painting(shown.painting, theme, seconds, parts.canPaint !== false);
    const isAsBefore =
      shown !== undefined &&
      drawing === shown.view &&
      paint.painted === shown.painting.painted &&
      (parts.terrainDegraded === true) === shown.terrainDegraded &&
      isSame(quality, shown.quality);
    const isAsked =
      !isAsBefore ||
      hasNews ||
      next.done.length > 0 ||
      place?.latest !== visit.place?.latest ||
      dormant !== visit.dormant;
    // A chip that is too slow for all the pixels rests while the view does, and so does the beat. Later that goes on from there.
    const isSlow = parts.drawnAt(size, true).across < best.across;
    if (!isStill && (isMoving || !isSlow)) beat = runOn(beat, time.passed / time.aSecond);
    const phase = phaseFor(parts.loops, beat);
    let notice: Notice | undefined;
    if (view && drawing && (isAsked || (parts.loops !== undefined && phase !== shown?.phase))) {
      const held = parts.show(drawing, { ...size, quality, beat: phase }, paint.painted, goesOn);
      const settled = settledAs(held, {
        isOnItsWay: Boolean(glide ?? flight ?? paint.change ?? place?.latest ?? dormant?.place?.latest),
        isRunning: Boolean(run),
        isEased: drawn.across < best.across,
        leansBack: parts.leansBack === true,
      });
      // Where only the beat has gone on, the page has heard all of it.
      const terrainDegraded = parts.terrainDegraded === true;
      if (isAsked || settled !== shown?.settled || terrainDegraded !== shown?.terrainDegraded) {
        const lineOfTime = moves.timeAt(view);
        const surface = held !== 'not here yet' && parts.surface;
        const referenceSurface = !surface && held !== 'not here yet' && parts.referenceSurface;
        const { navigation } = release;
        const whole = onlyWhole(navigation, view);
        const available = ({ thing }: { readonly thing: string }) =>
          whole
            ? thing === navigation?.root
            : !isDistant(navigation, thing) && !isWaiting(navigation, thing, view);
        const names = parts.names ?? [];
        const around = moves.aroundAt(view);
        notice = {
          picture: next.visit.picture,
          ...(whole && { wholeRuler: moves.wholeRuler(view) }),
          ...(dormant?.place?.latest && { intentPending: true }),
          ...(dormant && {
            intent: {
              view: dormant.view,
              ...(dormant.tracking && { tracking: dormant.tracking }),
              ...(dormant.inFull !== undefined && { full: dormant.inFull }),
            },
          }),
          ...(next.redirected && { redirected: next.redirected }),
          view,
          quality,
          chosen: moves.aboutAt(view),
          pace: moves.paceOf(view),
          settled,
          ...(pin && { tracking: pin }),
          names: navigation ? names.filter(available) : names,
          ...(surface && { surface }),
          ...(referenceSurface && { referenceSurface }),
          around: navigation ? around.filter(available) : around,
          ...(lineOfTime && { time: lineOfTime }),
          done: next.done,
          ...(terrainDegraded && { terrainDegraded }),
        };
      }
      shown = { view: drawing, quality, painting: paint, phase, settled, terrainDegraded };
    }
    // From here on all of it is done.
    stood = view === visit.view ? stood + time.passed : 0;
    if (next.hasJumped) stood = Number.POSITIVE_INFINITY;
    [visit, asked] = [next.visit, []];
    for (const refusal of next.refused) tell(refusal);
    if (notice) tell(notice);
    parts.moved(stood < A_MOMENT * time.aSecond, next.hasJumped, flight?.flight.end);
  }
}

/** The last picture that was shown. */
interface LastShown {
  readonly view: View;
  readonly quality: Quality;
  readonly painting: Painting;
  /** How far the beat had gone in it. */
  readonly phase: number;
  readonly settled: Settled;
  readonly terrainDegraded: boolean;
}

function isSame(one: Quality, other: Quality): boolean {
  return one.across === other.across && one.down === other.down && one.pictures === other.pictures;
}

/** What keeps a picture from being the one that its view shows for good, although all of it is here. */
interface Under {
  readonly isOnItsWay: boolean;
  readonly isRunning: boolean;
  /** It is drawn with fewer pixels than the view gets at rest. */
  readonly isEased: boolean;
  /** Some of it comes from the picture before, because the view was on the move. */
  readonly leansBack: boolean;
}

function settledAs(held: Held, { isOnItsWay, isRunning, isEased, leansBack }: Under): Settled {
  if (held !== 'all') return held;
  if (isOnItsWay) return 'on its way';
  if (isRunning) return 'time runs';
  if (isEased) return 'still coarse';
  return leansBack ? 'on its way' : 'yes';
}
