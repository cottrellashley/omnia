import { type Stretch, toShared } from '../clock.ts';

/**
 * When this thread had files on their way to it, on the clock that every thread shares. Of the code of a worker Chrome
 * tells when it had come, and a start that lies after that. So a thread that asked for a worker says itself when it did.
 */
export function fetchesHere(askedForWorker?: number): Stretch[] {
  const fetches = [
    ...performance.getEntriesByType('navigation'),
    ...performance.getEntriesByType('resource'),
  ];
  return (fetches as PerformanceResourceTiming[])
    .filter(({ responseEnd }) => responseEnd > 0)
    .map(({ startTime, responseEnd }) => {
      const from = startTime > responseEnd ? (askedForWorker ?? responseEnd) : startTime;
      return [toShared(from), toShared(responseEnd)];
    });
}

/** How much time some stretches cover together, up to an end. Where two overlap, the time counts once. */
export function covered(stretches: readonly Stretch[], end: number): number {
  let [sum, reached] = [0, Number.NEGATIVE_INFINITY];
  for (const [from, to] of [...stretches].sort(([a], [b]) => a - b)) {
    const until = Math.min(to, end);
    sum += Math.max(0, until - Math.max(from, reached));
    reached = Math.max(reached, until);
  }
  return sum;
}
