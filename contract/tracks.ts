import { lastReached } from './time/notches.ts';

/** Read an ordered series directly in its own units, for example years or local days.
 * The caller supplies finite values in strictly increasing order. Observations always
 * win at their own instant. Without an explicit extension an unobserved end is unknown.
 */
export interface TrackReader<Node> {
  readonly at: (node: Node) => number;
  readonly value: (node: Node) => number;
  readonly keepLast?: boolean;
  readonly between?: (left: Node, right: Node, at: number) => number;
}

export function trackAt<Node>(
  nodes: readonly Node[],
  at: number,
  read: TrackReader<Node>,
): number | undefined {
  const i = lastReached(nodes, (node) => read.at(node) <= at);
  const left = nodes[i];
  if (left === undefined) return undefined;
  const from = read.at(left);
  const right = nodes[i + 1];
  if (at === from || (right === undefined && read.keepLast)) return read.value(left);
  if (right === undefined) return undefined;
  if (read.between) return read.between(left, right, at);
  return linearBetween(read.value(left), read.value(right), at - from, read.at(right) - from);
}

/** A straight segment. A caller with an exact clock may already have the local share. */
export function linearBetween(start: number, end: number, elapsed: number, duration = 1) {
  if (elapsed === 0) return start;
  if (elapsed === duration) return end;
  const change = ((end - start) * elapsed) / duration;
  if (Number.isFinite(change)) return start + change;
  // Two finite observations can be further apart than a number can hold.
  const share = elapsed / duration;
  return start * (1 - share) + end * share;
}

export interface NumericObservation {
  readonly at: number;
  readonly value: number;
  /** Hold the preceding observation up to this instant, then jump to this value. */
  readonly cut?: boolean;
}

/** Fit a pure rule to observations of one property. Between consecutive observations
 * ease only the correction, retaining the rule's motion and slope at each end.
 * A cut separates the two sides. No rule is evaluated beyond the observed interval.
 */
export function fitTrack(observations: readonly NumericObservation[], rule?: (at: number) => number) {
  const nodes = observations.map(({ at, value, cut }, i) => {
    const previous = observations[i - 1];
    if (!Number.isFinite(at) || !Number.isFinite(value) || (previous && previous.at >= at)) {
      throw new RangeError('Give finite observations in strictly increasing time order.');
    }
    const next = observations[i + 1];
    const connected = (previous && !cut) || (next && !next.cut);
    if (previous && !cut && !Number.isFinite(at - previous.at)) {
      throw new RangeError('Give observation times in units that admit a finite interval.');
    }
    const error = rule && connected ? value - rule(at) : 0;
    if (!Number.isFinite(error)) throw new RangeError('The correction at an observation must be finite.');
    return { at, value, cut, error };
  });
  const read: TrackReader<(typeof nodes)[number]> = {
    at: (node) => node.at,
    value: (node) => node.value,
    between(left, right, at) {
      if (right.cut) return left.value;
      const elapsed = at - left.at;
      const duration = right.at - left.at;
      if (!rule) return linearBetween(left.value, right.value, elapsed, duration);
      const share = elapsed / duration;
      const eased = share * share * (3 - 2 * share);
      const fitted = rule(at) + linearBetween(left.error, right.error, eased);
      if (!Number.isFinite(fitted)) throw new RangeError('The fitted value must be finite.');
      return fitted;
    },
  };
  return (at: number) => trackAt(nodes, at, read);
}
