/** An open pull request, as far as its turn depends on it. */
export interface Asking {
  readonly number: number;
  readonly title: string;
  readonly isDraft: boolean;
  /** How many lines it adds and takes away. */
  readonly lines: number;
  /** When its newest commit was made. */
  readonly pushed: Date;
  /** What its checks on GitHub have come to. */
  readonly checks: 'green' | 'running' | 'failed';
}

/** How long after its newest commit a pull request may keep others waiting. */
export const MINUTES_OF_A_TURN = 20;

/**
 * Those that go before a pull request: the larger ones that it would keep from joining `main`. Large ones take the
 * longest to join again, so they go first. One that has failed its checks, or that nobody has touched for some time, keeps
 * nobody waiting.
 */
export function goBefore(
  own: Asking,
  others: readonly Asking[],
  now: Date,
  clashes: (other: Asking) => boolean,
): readonly Asking[] {
  return others.filter((other) => {
    if (other.number === own.number || other.isDraft || other.checks === 'failed') return false;
    const isLarger = other.lines === own.lines ? other.number < own.number : other.lines > own.lines;
    const minutes = (now.getTime() - other.pushed.getTime()) / 60_000;
    return isLarger && minutes < MINUTES_OF_A_TURN && clashes(other);
  });
}
