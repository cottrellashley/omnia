import limits from '../../limits/limits.json' with { type: 'json' };
import type { Often } from './loop.ts';

/*
 * What gives way when a chip is too slow for the pictures that it is asked for: first a few of the pixels, then the pictures
 * above 60 a second, then more pixels, and at the very end every second picture. `docs/limits.md`, "What gives way, and in
 * what order", has the order, and D-0215 the reason.
 */

/** Follows how long the chip takes, and says what the next picture may cost. */
export interface Ease {
  /** How many pixels a picture may have while something moves, out of those that it has at rest. */
  pixelsOf(best: number): number;
  /** More pictures where the chip has time for them, and half as many where the fewest pixels were still too many. */
  readonly often: Often;
  /**
   * The same for a view that rests. It has all its pixels, and that may be too many for more pictures. While it becomes
   * whole its pictures may also pile up, and nobody sees whether they come at 120 a second or at 60.
   */
  readonly oftenAtRest: Often;
  /** Told how long the chip took for a picture of so many pixels, and when that was, all in milliseconds. */
  took(lasted: number, pixels: number, now: number): void;
  /** Told of a picture that came late while something moved. More pictures may be too much for more than the chip. */
  late(now: number): void;
  /**
   * Asked when a picture is due. It says whether this one is left out. Each picture is seen later by all that lies before it,
   * and a queue never goes by itself: the screen takes one picture at each refresh, and one more is handed over just as often.
   */
  leavesOut(due: Due): boolean;
}

/** A picture that is due. */
export interface Due {
  /** How many others the chip still has to work out. */
  readonly waiting: number;
  /** For how long the first of them has waited, in milliseconds. */
  readonly waitedFor: number;
  /** For how many refreshes of the screen it is to stand. */
  readonly refreshes: number;
  readonly now: number;
  readonly isAtRest: boolean;
}

/**
 * One picture may take the chip so long, in milliseconds. Above 60 a second that is as long as it stands. A chip with room to
 * spare slows down to save power, until a picture takes it nearly so long. So a shorter limit would tell it from a slow one
 * no better, and would take pixels from it that it has the time for.
 */
const MOST = limits.time.chip.atMostMs;
const MOST_OF = {
  half: limits.slowerMode.chip.atMostMs,
  'as a rule': MOST,
  more: limits.pictures.fastScreen.chipAtMostMs,
} as const satisfies Record<Often, number>;
/** No picture has fewer pixels than this, whatever it costs. */
const FEWEST = limits.givesWay.fewerPixels.widthPixels * limits.givesWay.fewerPixels.heightPixels;

/** Each size has so much fewer pixels than the one before. The eye hardly sees a single one of these steps. */
const STEP = 0.8;
/** So many steps are given for the pictures above 60 a second. If they are not enough, all pixels come back at 60. */
const FOR_MORE = limits.givesWay.morePictures.stepsFewer;
/** Going down aims a little lower than the limit, and going up lower still. So it never goes to and fro at one limit. */
const [ROOM_DOWN, ROOM_UP] = [0.8, 0.85];
/** Two sizes that differ by less than this are one. A picture has whole numbers of pixels along its sides. */
const SAME = 0.05;
/** So many slow ones in a row decide at once, and more than so many out of the last many decide as well. */
const IN_A_ROW = 4;
const [MANY, TOO_MANY] = [40, 4];
/**
 * Where the middle one has room, only more than so many slow ones out of so few decide. A slow one every now and then is then
 * the work of something else, such as another program that draws. Fewer pixels do not help against that. And a picture that
 * comes a refresh late at 120 a second stands no longer than each one does at 60.
 */
const [OF_LATE, MANY_OF_LATE] = [16, 6];
/** The middle one of so many says how long a picture takes now. */
const FEW = 5;
/**
 * So many pictures that wait are a queue. Where a picture stands for longer than a refresh, one is enough: the next then only
 * comes a refresh later. And a chip that saves power never makes up for that one by itself, for it runs no faster than it has
 * to. After one was left out, the next so many come whatever waits, because a browser may
 * be late to say that a picture is done. More than so many left out within so many ms say that the chip does not keep up.
 */
const [A_QUEUE, A_QUEUE_IN_STEPS] = [2, 1];
const [COME_ANYHOW, NOW_AND_THEN, WITHIN] = [8, 2, 500];
/** Where so many wait, no browser is only late to say so. Then fewer come before the next one is left out. */
const [A_LONG_QUEUE, COME_IN_A_LONG_ONE] = [4, 2];
/**
 * Where the first one has waited for so long, in milliseconds, none comes until it is done. Else a chip that is far too slow
 * gets more and more of them, and each is seen later than the one before. One comes every so many milliseconds all the same,
 * for a browser that never says that a picture is done.
 */
const [TOO_LONG, COMES_ANYHOW_AFTER] = [250, 2_000];
/** A chip that saves power runs so many times slower than it can, now and then or for long. */
const SAVES = 2;
/**
 * Going up waits so long, in milliseconds. A step up that was wrong doubles the wait, and one that held ends that. More pixels
 * and more pictures each have a wait of their own: a chip that has no room for 120 a second may have plenty for the pixels.
 */
const [FIRST_WAIT, LONGEST_WAIT] = [2_000, 64_000];
const [WRONG_WITHIN, RIGHT_AFTER] = [5_000, 10_000];
/**
 * A step up that was wrong says nothing any more once the view has come to something easier: once the middle one of the last
 * many pictures takes so many times less than it did before that step. After a fall to 60 a second it is less than the middle
 * one of the first many took then, because a chip with little to do runs slower, and what was before the step says little of
 * it. The slow ones do not count here, for beside another program that draws there are some all along.
 */
const LESS = 0.85;
/**
 * A step up to more pictures was right for as long as it held, if it held for so long and pictures now take so many times
 * what they took before it. Then the way has become harder, and an easy stretch may follow soon.
 */
const [HELD_FOR, MUCH_MORE, SOON] = [1_000, 1.5, 500];
/** A step up has at most so many times the pixels, because a guess from far below is a poor one. */
const MOST_AT_ONCE = 2;

/** A step up: when it was, and how long a picture with all its pixels took before it. */
interface StepUp {
  readonly at: number;
  readonly tookBefore: number;
}

/** What is known of the steps up of one sort: those to more pixels, or those to more pictures. */
interface Tries {
  /** The next one waits for so long. */
  wait: number;
  /** When the last one was taken back. */
  tookBackAt?: number;
  /** Whether the way was too hard for it, and how long a picture with all its pixels takes there, once that is known. */
  isHard: boolean;
  tookThere?: number | undefined;
}

export function makeEase(): Ease {
  /** How many steps down it is, and how many there are for the size that was asked for last. */
  let [steps, lowest] = [0, 0];
  let best = 0;
  let often: Often = 'as a rule';
  let times: number[] = [];
  let since = Number.NEGATIVE_INFINITY;
  /** The last step up, and the one to more pictures. Each stands for as long as it is not taken back. */
  let rose: StepUp | undefined;
  let gotMore: StepUp | undefined;
  const tries: Record<'pixels' | 'pictures', Tries> = {
    pixels: { wait: SOON, isHard: false },
    pictures: { wait: SOON, isHard: false },
  };
  /** So many pictures have come since one was left out, and when the last ones were left out. */
  let sinceLeftOut = COME_ANYHOW;
  let cameLast = Number.NEGATIVE_INFINITY;
  let leftOut: readonly number[] = [];
  /** The pictures have piled up since the view last came to rest. */
  let pilesUp = false;

  const pixelsAt = (step: number) => Math.max(Math.min(best, FEWEST), Math.round(best * STEP ** step));

  return {
    pixelsOf(asked) {
      if (asked !== best) {
        const before = pixelsAt(steps);
        best = asked;
        lowest = Math.max(0, Math.ceil(Math.log(FEWEST / best) / Math.log(STEP)));
        // The chip is as slow as it was, whatever the window does.
        if (steps > 0) steps = stepsTo(before);
        times = [];
      }
      return pixelsAt(steps);
    },
    get often() {
      return often;
    },
    get oftenAtRest() {
      const isTooMuch = pilesUp || pixelsAt(steps) < best * (1 - SAME);
      return often === 'more' && isTooMuch ? 'as a rule' : often;
    },
    took(lasted, pixels, now) {
      // A picture at rest has all its pixels, and one from before the last step says nothing of this one.
      if (Math.abs(pixels / pixelsAt(steps) - 1) > SAME) return;
      if (since === Number.NEGATIVE_INFINITY) since = now;
      times = [...times, lasted].slice(-MANY);
      for (const [sort, up] of [
        ['pixels', rose],
        ['pictures', gotMore],
      ] as const) {
        const of = tries[sort];
        if (up !== undefined && now - up.at > RIGHT_AFTER) of.wait = Math.min(of.wait, FIRST_WAIT);
        if (hasBecomeEasier(of)) [of.wait, of.isHard] = [SOON, false];
      }
      const last = times.slice(-IN_A_ROW);
      if (last.length === IN_A_ROW && Math.min(...last) > MOST_OF[often]) {
        down(stepsTo((pixels * ROOM_DOWN * MOST_OF[often]) / middleOf(last.filter(Number.isFinite))), now);
      } else if (areTooMany((time) => time > MOST_OF[often], MANY_OF_LATE) || areFarTooSlow())
        down(steps + 1, now);
      else if (times.length >= FEW) up(now);
    },
    late(now) {
      if (often !== 'more') return;
      times = [...times, Number.POSITIVE_INFINITY].slice(-MANY);
      if (!areTooMany((time) => time === Number.POSITIVE_INFINITY, TOO_MANY)) return;
      // Where the chip has the time, fewer pixels would not help.
      if (middleOf(told()) > ROOM_UP * MOST_OF.more) down(steps + 1, now);
      else goBackToRule(now);
    },
    leavesOut({ waiting, waitedFor, refreshes, now, isAtRest }) {
      const isQueue = waiting >= (refreshes > 1 ? A_QUEUE_IN_STEPS : A_QUEUE);
      pilesUp = isAtRest && (pilesUp || isQueue);
      const isTooLate = waitedFor > TOO_LONG && now - cameLast < COMES_ANYHOW_AFTER;
      const come = waiting >= A_LONG_QUEUE ? COME_IN_A_LONG_ONE : COME_ANYHOW;
      if (!isTooLate && (!isQueue || sinceLeftOut < come)) {
        sinceLeftOut += 1;
        cameLast = now;
        return false;
      }
      sinceLeftOut = 0;
      leftOut = [...leftOut.filter((at) => now - at < WITHIN), now];
      if (often === 'more' && !isAtRest && leftOut.length > NOW_AND_THEN && isNearlyFull()) {
        leftOut = [];
        down(steps + 1, now);
      }
      return true;
    },
  };

  /** How long the slowest of the last pictures took, but for as many as say nothing by themselves. */
  function slowest(): number {
    const most = Math.floor((1 - MANY_OF_LATE / OF_LATE) * times.length);
    return times.toSorted((one, other) => one - other)[most] ?? 0;
  }

  /** Whether so many of the last pictures were slow, or late, that something has to give way. */
  function areTooMany(isSlow: (time: number) => boolean, ofLate: number): boolean {
    const [among, most] = isNearlyFull() ? [MANY, TOO_MANY] : [OF_LATE, ofLate];
    return times.slice(-among).filter(isSlow).length > most;
  }

  /** Whether some of them took so long that a picture was missed for each, even at full speed. */
  function areFarTooSlow(): boolean {
    return told().filter((time) => time >= SAVES * MOST_OF[often]).length > TOO_MANY;
  }

  /** Whether the middle picture has hardly any room left. */
  function isNearlyFull(): boolean {
    return middleOf(told()) > ROOM_DOWN * MOST_OF[often];
  }

  /** The times without those pictures that came late for another reason, which say nothing of the chip. */
  function told(): number[] {
    return times.filter(Number.isFinite);
  }

  /** How long a picture would take with all its pixels, if one takes so long as they come now. */
  function withAllPixels(lasted: number): number {
    return lasted / STEP ** steps;
  }

  /** The first step with no more pixels than this. */
  function stepsTo(pixels: number): number {
    let step = 0;
    while (step < lowest && pixelsAt(step) > pixels) step += 1;
    return step;
  }

  /** The fewest steps with which the chip has room for the pictures above 60 a second, if any have it. */
  function stepsForMore(): number | undefined {
    const [middle, most] = [middleOf(times), MOST_OF.more];
    // A chip with little to do runs slower to save power, and then a few pictures take it longer than they would at speed.
    // So there has to be room in the middle one, and no more slow ones than it goes down for. At 120 a second such a chip has
    // some that take nearly as long as they stand, whatever their size. There the middle one alone says whether to try.
    for (let step = 0; step <= Math.min(FOR_MORE, lowest); step += 1) {
      const share = STEP ** (step - steps);
      const isEven = often === 'more' || slowest() <= SAVES * most;
      if (share * middle <= ROOM_UP * most && isEven) return step;
    }
    return undefined;
  }

  /** Whether pictures now take less than they did where the last step up was taken back. */
  function hasBecomeEasier(of: Tries): boolean {
    if (!of.isHard || times.length < MANY) return false;
    of.tookThere ??= withAllPixels(middleOf(times));
    return withAllPixels(middleOf(times)) <= LESS * of.tookThere;
  }

  /** Pixels give way, or every second picture where there are none to give. */
  function down(to: number, now: number): void {
    const isForMore = often === 'more';
    if (isForMore && (steps >= Math.min(FOR_MORE, lowest) || lastTook() > MOST)) {
      goBackToRule(now);
      return;
    }
    // Pixels that give way for the sake of more pictures do not say that those were wrong.
    if (rose !== gotMore) judge(rose, now);
    if (steps < lowest) steps = Math.min(isForMore ? FOR_MORE : lowest, Math.max(steps + 1, to));
    else often = 'half';
    startAfresh(now);
  }

  /** The pictures above 60 a second go. The others have twice the time, and most often that is enough for all pixels. */
  function goBackToRule(now: number): void {
    // Not all work goes by the pixels, so it takes less than this. And what is done within its 1/60 s is not late.
    const took = lastTook();
    judge(gotMore, now);
    gotMore = undefined;
    const isTooMuch = took > 1000 / limits.pictures.fastScreen.moreThan;
    [often, steps] = ['as a rule', isTooMuch ? stepsTo((best * ROOM_DOWN * MOST) / took) : 0];
    startAfresh(now);
  }

  /** How long the last few pictures would have taken with all their pixels. */
  function lastTook(): number {
    return withAllPixels(middleOf(told().slice(-FEW)));
  }

  /** Says how long to wait before the next step up of its sort, once one is taken back. */
  function judge(up: StepUp | undefined, now: number): void {
    if (!up) return;
    const held = now - up.at;
    const of = tries[up === gotMore ? 'pictures' : 'pixels'];
    of.tookBackAt = now;
    if (up === gotMore && held >= HELD_FOR && lastTook() > MUCH_MORE * up.tookBefore) of.wait = SOON;
    else if (held < WRONG_WITHIN) {
      of.wait = Math.min(LONGEST_WAIT, Math.max(FIRST_WAIT, 2 * of.wait));
      [of.isHard, of.tookThere] = [true, up === gotMore ? undefined : up.tookBefore];
    } else if (up === gotMore) [of.isHard, of.tookThere] = [true, undefined];
  }

  function up(now: number): void {
    const step = { at: now, tookBefore: withAllPixels(middleOf(times)) };
    const mayRise = now - since > tries.pixels.wait;
    // What the pixels did meanwhile does not hold back the pictures. A few of them have to say how long they take now.
    const { tookBackAt = since, wait } = tries.pictures;
    const mayGetMore = now - since > SOON && now - tookBackAt > wait;
    const slow = slowest();
    if (often === 'half') {
      if (!mayRise || slow > ROOM_UP * MOST) return;
      often = 'as a rule';
    } else {
      // From far below, a guess at what every pixel would cost is a poor one.
      const forMore = steps <= FOR_MORE ? stepsForMore() : undefined;
      if (often === 'more') {
        if (!mayRise || forMore === undefined || forMore >= steps) return;
        steps = forMore;
      } else if (forMore !== undefined && mayGetMore) {
        gotMore = step;
        [often, steps] = ['more', forMore];
      } else {
        const to = stepsTo(moreAtOnce(slow) * pixelsAt(steps));
        if (!mayRise || to >= steps) return;
        steps = to;
      }
    }
    startAfresh(now);
    rose = step;
  }

  /** How many times the pixels a step up may have. */
  function moreAtOnce(slow: number): number {
    const most = ROOM_UP * MOST;
    return Math.min(MOST_AT_ONCE, most / middleOf(times), (SAVES * most) / slow);
  }

  function startAfresh(now: number): void {
    [times, since, rose] = [[], now, undefined];
  }
}

function middleOf(times: readonly number[]): number {
  return times.toSorted((one, other) => one - other)[Math.floor(times.length / 2)] ?? 0;
}
