/** Optional surveys must let the frame settle while offline. The run loop polls the deadline even
 * with a stationary camera. No per-tile timers or frame requests during the backoff. */
export class Retry {
  private after = 0;
  private delay = 2_000;

  fail(now: number) {
    this.after = now + this.delay;
    this.delay = Math.min(this.delay * 4, 60_000);
  }

  reconnect() {
    this.after = 0;
  }

  due(now: number) {
    return now >= this.after;
  }
}
