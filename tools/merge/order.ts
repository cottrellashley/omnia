/** An open pull request, as far as its turn depends on it. */
export interface Asking {
  readonly number: number;
  readonly title: string;
  readonly isDraft: boolean;
  /** How many lines it adds and takes away. */
  readonly lines: number;
  /** What its checks on GitHub have come to. */
  readonly checks: 'green' | 'running' | 'failed';
  /** When the last of its checks ended, or its newest commit was made if that is later. */
  readonly ready: Date;
}

/** How long a pull request may keep others waiting once its checks are green. */
export const MINUTES_TO_MERGE = 10;

/**
 * Those that go before a pull request: the larger ones that it would keep from joining `main`. Large ones take the
 * longest to join again, so they go first. The turn of one lasts while its checks run and a few minutes after that. One
 * that has failed them keeps nobody waiting, and neither does one that is green and that nobody merges.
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
    const minutes = (now.getTime() - other.ready.getTime()) / 60_000;
    const isItsTurn = other.checks === 'running' || minutes < MINUTES_TO_MERGE;
    return isLarger && isItsTurn && clashes(other);
  });
}
