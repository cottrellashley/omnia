import limits from '../../limits/limits.json' with { type: 'json' };
import type { Often } from './loop.ts';

/*
 * What gives way when a chip is too slow for the pictures that it is asked for: first the pictures above 60 a second, then
 * the pixels inside them, and at the very end every second picture. `docs/limits.md`, "What gives way, and in what order",
 * has the order, and D-0092 the reason.
 */

/** Follows how long the chip takes, and says what the next picture may cost. */
export interface Ease {
  /** How many pixels a picture may have while something moves, out of those that it has at rest. */
  pixelsOf(best: number): number;
  /** More pictures where the chip has time for them, and half as many where the fewest pixels were still too many. */
  readonly often: Often;
  /** Told how long the chip took for a picture of so many pixels, and when that was, all in milliseconds. */
  took(lasted: number, pixels: number, now: number): void;
  /** Told of a picture that came late while something moved. More pictures may be too much for more than the chip. */
  late(now: number): void;
}

/** One picture may take the chip so long, in milliseconds. */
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
/** Going down aims a little lower than the limit, and going up lower still. So it never goes to and fro at one limit. */
const [ROOM_DOWN, ROOM_UP] = [0.8, 0.85];
/** Two sizes that differ by less than this are one. A picture has whole numbers of pixels along its sides. */
const SAME = 0.05;
/** The middle one of so many times decides at once, and more than so many slow ones out of the last many decide as well. */
const FEW = 5;
const MANY = 40;
const TOO_MANY = 4;
/** Going up waits so long, in milliseconds. A step up that was wrong doubles the wait, and one that held ends that. */
const [FIRST_WAIT, LONGEST_WAIT] = [2_000, 64_000];
const [WRONG_WITHIN, RIGHT_AFTER] = [5_000, 10_000];
/** Once pictures take so much less than they did before a step up that was wrong, that step says nothing any more. */
const MUCH_LESS = 0.75;
/**
 * A step up to more pictures was right for as long as it held, if it held for so long and pictures now take so many times
 * what they took before it. Then the way has become harder, and an easy stretch may follow soon.
 */
const [HELD_FOR, MUCH_MORE, SOON] = [1_000, 1.5, 500];
/** A step up has at most so many times the pixels, because a guess from far below is a poor one. */
const MOST_AT_ONCE = 2;

export function makeEase(): Ease {
  /** How many steps down it is, and how many there are for the size that was asked for last. */
  let [steps, lowest] = [0, 0];
  let best = 0;
  let often: Often = 'as a rule';
  let times: number[] = [];
  let since = Number.NEGATIVE_INFINITY;
  /** When it went up, for as long as it has not gone down again. */
  let rose: number | undefined;
  /** How long the middle picture took before it went up last, and before the last step up that was wrong. */
  let tookBefore = 0;
  let tookBeforeWrong = 0;
  let wait = FIRST_WAIT;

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
    took(lasted, pixels, now) {
      // A picture at rest has all its pixels, and one from before the last step says nothing of this one.
      if (Math.abs(pixels / pixelsAt(steps) - 1) > SAME) return;
      if (since === Number.NEGATIVE_INFINITY) since = now;
      times = [...times, lasted].slice(-MANY);
      if (rose !== undefined && now - rose > RIGHT_AFTER) wait = FIRST_WAIT;
      if (times.length === MANY && middleOf(times) < MUCH_LESS * tookBeforeWrong) {
        [wait, tookBeforeWrong] = [FIRST_WAIT, 0];
      }
      const middle = middleOf(times.slice(-FEW));
      if (times.length >= FEW && middle > MOST_OF[often]) {
        // Pixels only give way to the limit that holds without the pictures above 60 a second.
        const most = often === 'more' ? MOST : MOST_OF[often];
        down(middle > most ? stepsTo((pixels * ROOM_DOWN * most) / middle) : steps, now);
      } else if (hasTooManySlow()) down(often === 'more' ? steps : steps + 1, now);
      else if (times.length >= FEW && now - since > wait) up(now);
    },
    late(now) {
      if (often !== 'more') return;
      times = [...times, Number.POSITIVE_INFINITY].slice(-MANY);
      if (hasTooManySlow()) down(steps, now);
    },
  };

  function hasTooManySlow(): boolean {
    return countAbove(MOST_OF[often]) > TOO_MANY;
  }

  function countAbove(most: number): number {
    return times.filter((time) => time > most).length;
  }

  /** The first step with no more pixels than this. */
  function stepsTo(pixels: number): number {
    let step = 0;
    while (step < lowest && pixelsAt(step) > pixels) step += 1;
    return step;
  }

  function down(to: number, now: number): void {
    if (hasBecomeHarder(now)) wait = SOON;
    else if (rose !== undefined && now - rose < WRONG_WITHIN) {
      wait = Math.min(LONGEST_WAIT, Math.max(FIRST_WAIT, 2 * wait));
      tookBeforeWrong = tookBefore;
    }
    rose = undefined;
    if (often === 'more') [often, steps] = ['as a rule', to];
    else if (steps < lowest) steps = Math.min(lowest, Math.max(steps + 1, to));
    else often = 'half';
    startAfresh(now);
  }

  function hasBecomeHarder(now: number): boolean {
    if (often !== 'more' || rose === undefined || now - rose < HELD_FOR) return false;
    // A picture that came late for another reason says nothing of how long the chip takes.
    return middleOf(times.filter(Number.isFinite).slice(-FEW)) > MUCH_MORE * tookBefore;
  }

  function up(now: number): void {
    const slow = times.toSorted((one, other) => one - other)[Math.floor(0.95 * times.length)] ?? 0;
    // A chip with little to do runs slower to save power, and then a few pictures take it longer than they would at speed.
    // So more pictures need room in the middle one, and no more slow ones than it goes down for.
    const hasRoomForMore = middleOf(times) <= ROOM_UP * MOST_OF.more && countAbove(MOST_OF.more) <= TOO_MANY;
    const pixels = pixelsAt(steps);
    if (often === 'more') return;
    if (often === 'half') {
      if (slow > ROOM_UP * MOST) return;
      often = 'as a rule';
    } else if (steps === 0) {
      if (!hasRoomForMore) return;
      often = 'more';
    } else {
      const most = Math.min(MOST_AT_ONCE, (ROOM_UP * MOST) / slow) * pixels;
      const to = stepsTo(most);
      if (to >= steps) return;
      steps = to;
    }
    rose = now;
    tookBefore = middleOf(times);
    startAfresh(now);
  }

  function startAfresh(now: number): void {
    times = [];
    since = now;
  }
}

function middleOf(times: readonly number[]): number {
  return times.toSorted((one, other) => one - other)[Math.floor(times.length / 2)] ?? 0;
}
