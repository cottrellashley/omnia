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
