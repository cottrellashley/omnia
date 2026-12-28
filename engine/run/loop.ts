/** Takes one turn at every refresh of the screen, until it is stopped. It runs in a worker as it does in a page. */
export function everyRefresh(turn: (now: number) => void): { stop(): void } {
  let next = requestAnimationFrame(refresh);
  return { stop: () => cancelAnimationFrame(next) };

  function refresh(now: number): void {
    // The next turn is asked for first, so that a turn that breaks does not end the loop.
    next = requestAnimationFrame(refresh);
    turn(now);
  }
}

/**
 * Takes one turn for each picture, at an even pace: 60 pictures a second, or as few above that as the screen allows.
 * `isHalved` is asked at each refresh, and says whether pictures are to come half as often.
 */
export function everyPicture(
  turn: (now: number) => void,
  isHalved: () => boolean = () => false,
): { stop(): void } {
  const isDue = makePace();
  return everyRefresh((now) => {
    if (isDue(now, isHalved())) turn(now);
  });
}

/** Of how many refreshes one shows a new picture, so that there are 60 pictures a second or just above. */
export function everyFor(refresh: number): number {
  // No screen refreshes at exactly 60, so one that is a little slower counts as well.
  return Math.max(1, Math.floor(1000 / 60 / refresh + 0.1));
}

/** How long a refresh is follows from so many of the last ones. */
const SEEN = 16;

/**
 * Says at each refresh whether a picture is due, by the instants of the refreshes alone. A window may move to another
 * screen, and a laptop on its battery may slow its own down. So the length of a refresh is found anew all the time.
 */
export function makePace(): (now: number, isHalved: boolean) => boolean {
  const steps: number[] = [];
  let [last, shown] = [Number.NaN, Number.NEGATIVE_INFINITY];
  return (now, isHalved) => {
    const step = now - last;
    if (step > 0) steps.push(step);
    if (steps.length > SEEN) steps.shift();
    last = now;
    // A refresh can only seem too long, where the browser leaves one out. So a short one tells more than the middle one.
    const refresh = steps.toSorted((one, other) => one - other)[Math.floor(steps.length / 4)] ?? 0;
    const every = everyFor(refresh) * (isHalved ? 2 : 1);
    // After slow pictures all the steps of the past are too long. Then one that is far shorter tells more.
    const length = step > 0 && step < 0.75 * refresh ? step : refresh;
    // Half a refresh of room, because the instants are rounded.
    if (now - shown < (every - 0.5) * length) return false;
    shown = now;
    return true;
  };
}
