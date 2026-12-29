import limits from '../../limits/limits.json' with { type: 'json' };

/** Takes one turn at every refresh of the screen, until it is stopped. It runs in a worker as it does in a page. */
export function everyRefresh(turn: (now: number) => undefined): { stop(): void } {
  let next = requestAnimationFrame(refresh);
  return { stop: () => cancelAnimationFrame(next) };

  function refresh(now: number): void {
    // The next turn is asked for first, so that a turn that breaks does not end the loop.
    next = requestAnimationFrame(refresh);
    turn(now);
  }
}

/** What the loop knows of the time that a picture has. */
export interface PictureTime {
  /** How many pictures a second there are, as a whole number. */
  readonly aSecond: number;
  /**
   * How many pictures' time has gone by since the last one. It is more than 1 for a picture that came late, and never more
   * than a second's worth.
   */
  readonly passed: number;
}

/**
 * How often pictures come. As a rule there are 60 a second, or as few above that as the screen allows. A quick chip gets
 * up to 120 on a screen that can show them, and one that is far too slow gets half as many as the rule says.
 */
export type Often = 'half' | 'as a rule' | 'more';

/**
 * Takes one turn for each picture, at an even pace. `often` is asked at each refresh, and `leavesOut` whenever a picture is
 * due, with how many refreshes it is to stand. One that is left out has no turn, and the next refresh is asked anew. A turn
 * gives nothing back, so that one which waits for something is no turn.
 */
export function everyPicture(
  turn: (now: number, time: PictureTime) => undefined,
  often: () => Often = () => 'as a rule',
  leavesOut: (refreshes: number) => boolean = () => false,
): { stop(): void } {
  const timeAt = makePace(leavesOut);
  return everyRefresh((now) => {
    const time = timeAt(now, often());
    if (time) turn(now, time);
  });
}

const { moreThan, upTo } = limits.pictures.fastScreen;

/** Of how many refreshes one shows a new picture. */
export function everyFor(refresh: number, often: Often = 'as a rule'): number {
  // No screen refreshes at exactly 60 or 120, so one that is a little off counts as well.
  if (often === 'more') return Math.max(1, Math.ceil(1000 / upTo / refresh - 0.1));
  const every = Math.max(1, Math.floor(1000 / moreThan / refresh + 0.1));
  return often === 'half' ? 2 * every : every;
}

/** How long a refresh is follows from so many of the last ones. */
const SEEN = 16;
/** A late picture covers so much time at the most, in milliseconds. While a tab is hidden, nobody misses any of it. */
const LONGEST = 1000;

/**
 * Says at each refresh whether a picture is due, and then what time it has, by the instants of the refreshes alone. A
 * window may move to another screen, and a laptop on its battery may slow its own down. So the length of a refresh is
 * found anew all the time.
 */
export function makePace(
  leavesOut: (refreshes: number) => boolean = () => false,
): (now: number, often: Often) => PictureTime | undefined {
  const steps: number[] = [];
  let [last, shown] = [Number.NaN, Number.NEGATIVE_INFINITY];
  let aSecond = 60;
  /** What the whole numbers have left out of the time of late pictures so far, in pictures. */
  let left = 0;
  return (now, often) => {
    const step = now - last;
    if (step > 0) steps.push(step);
    if (steps.length > SEEN) steps.shift();
    last = now;
    // A refresh can only seem too long, where the browser leaves one out. So a short one tells more than the middle one.
    const refresh = steps.toSorted((one, other) => one - other)[Math.floor(steps.length / 4)] ?? 0;
    const every = everyFor(refresh, often);
    // After slow pictures all the steps of the past are too long. Then one that is far shorter tells more.
    const length = step > 0 && step < 0.75 * refresh ? step : refresh;
    const waited = now - shown;
    // Half a refresh of room, because the instants are rounded.
    if (waited < (every - 0.5) * length || leavesOut(every)) return undefined;
    shown = now;
    const counted = 1000 / (every * meanOf(steps.filter((step) => step < 1.5 * refresh)));
    // The count is a whole number, so it stays as it is until it is more than one off.
    if (Math.abs(counted - aSecond) > 1) aSecond = Math.max(1, Math.round(counted));
    // Nothing went by before the first one.
    if (waited === Number.POSITIVE_INFINITY || waited < (every + 0.5) * length) return { aSecond, passed: 1 };
    // A picture may be late by half of one. That is made good at the next late one, or time would run too fast.
    const gone = (Math.min(waited, LONGEST) * aSecond) / 1000 + left;
    const passed = Math.max(1, Math.round(gone));
    left = gone - passed;
    return { aSecond, passed };
  };
}

function meanOf(lengths: readonly number[]): number {
  return lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
}
