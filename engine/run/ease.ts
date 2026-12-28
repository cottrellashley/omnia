import limits from '../../limits/limits.json' with { type: 'json' };

/*
 * What gives way when a chip is too slow for the pictures that it is asked for: the pixels inside them, and at the very
 * end every second picture. `docs/limits.md`, "What gives way, and in what order", has the order, and D-0092 the reason.
 */

/** Follows how long the chip takes, and says what the next picture may cost. */
export interface Ease {
  /** How many pixels a picture may have while something moves, out of those that it has at rest. */
  pixelsOf(best: number): number;
  /** Whether pictures come half as often, because the fewest pixels were still too many. */
  readonly isHalved: boolean;
  /** Told how long the chip took for a picture of so many pixels, and when that was, all in milliseconds. */
  took(lasted: number, pixels: number, now: number): void;
}

/** One picture may take the chip so long, in milliseconds. */
const MOST = limits.time.chip.atMostMs;
const HALVED_MOST = limits.slowerMode.chip.atMostMs;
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
/** A step up has at most so many times the pixels, because a guess from far below is a poor one. */
const MOST_AT_ONCE = 2;

export function makeEase(): Ease {
  /** How many steps down it is, and how many there are for the size that was asked for last. */
  let [steps, lowest] = [0, 0];
  let best = 0;
  let isHalved = false;
  let times: number[] = [];
  let since = Number.NEGATIVE_INFINITY;
  /** When it last went up. */
  let rose = Number.NEGATIVE_INFINITY;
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
    get isHalved() {
      return isHalved;
    },
    took(lasted, pixels, now) {
      // A picture at rest has all its pixels, and one from before the last step says nothing of this one.
      if (Math.abs(pixels / pixelsAt(steps) - 1) > SAME) return;
      if (since === Number.NEGATIVE_INFINITY) since = now;
      times = [...times, lasted].slice(-MANY);
      if (now - rose > RIGHT_AFTER) wait = FIRST_WAIT;
      const most = isHalved ? HALVED_MOST : MOST;
      const middle = middleOf(times.slice(-FEW));
      if (times.length >= FEW && middle > most) down(stepsTo((pixels * ROOM_DOWN * most) / middle), now);
      else if (times.filter((time) => time > most).length > TOO_MANY) down(steps + 1, now);
      else if (times.length >= FEW && now - since > wait) up(now);
    },
  };

  /** The first step with no more pixels than this. */
  function stepsTo(pixels: number): number {
    let step = 0;
    while (step < lowest && pixelsAt(step) > pixels) step += 1;
    return step;
  }

  function down(to: number, now: number): void {
    if (now - rose < WRONG_WITHIN) wait = Math.min(LONGEST_WAIT, 2 * wait);
    if (steps < lowest) steps = Math.min(lowest, Math.max(steps + 1, to));
    else isHalved = true;
    startAfresh(now);
  }

  function up(now: number): void {
    const slow = times.toSorted((one, other) => one - other)[Math.floor(0.95 * times.length)] ?? 0;
    const pixels = pixelsAt(steps);
    if (isHalved) {
      if (slow > ROOM_UP * MOST) return;
      isHalved = false;
    } else {
      const most = Math.min(MOST_AT_ONCE, (ROOM_UP * MOST) / slow) * pixels;
      const to = stepsTo(most);
      if (to >= steps) return;
      steps = to;
    }
    rose = now;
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
