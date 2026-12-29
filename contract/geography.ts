import type { Pair } from './places.ts';

/** One portable set of facts on a globe. Days are YYYY-MM-DD in the release calendar. */
export interface Geography {
  readonly version: 1;
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly features: readonly Feature[];
}

interface Account {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly group?: string;
  readonly source?: string;
  /** First day the feature no longer applies. Omit to keep it indefinitely. */
  readonly until?: string;
}

export interface Stop {
  readonly date: string;
  readonly at: Pair;
}

/**
 * Positions are [longitude, latitude] in degrees. An area closes back to its first corner.
 * Only a track asserts movement between observations. Other features stand independently,
 * starting at midnight on their first day.
 */
export type Feature = Account &
  (
    | { readonly kind: 'point'; readonly from: string; readonly at: Pair }
    | { readonly kind: 'area'; readonly from: string; readonly points: readonly Pair[] }
    | { readonly kind: 'line'; readonly from: string; readonly points: readonly Pair[] }
    | { readonly kind: 'track'; readonly stops: readonly Stop[] }
  );
