/* Where the ride goes. Every world has the same ruler and the same words for a pace, so one route serves them all. */

/** How fast a person zooms at most, in doublings a second. `docs/limits.md`, "A steady zoom", counts with it. */
export const ZOOM = 3.3;

export interface Route {
  /** The widest and the narrowest view that the wheel is turned to, in metres. */
  readonly widest: number;
  readonly narrowest: number;
  /** From there the wheel goes on into what a thing is made of, down to this width, and back. */
  readonly innermost?: number;
  /** At each of these widths time runs in each of these ways, for some seconds. */
  readonly running: readonly {
    readonly width: number;
    readonly paces: readonly string[];
    /** From another date than the others, where time would soon come to its end. */
    readonly from?: string;
  }[];
  readonly secondsOfRunning: number;
  /** The date from which time runs. */
  readonly runningFrom: string;
  /** The dates that are jumped to and from, one after the other, at the width of the first view. */
  readonly dates: readonly string[];
  /** The widths that are jumped to by a link, one after the other. */
  readonly widths: readonly number[];
}

/** The whole way, from the largest view of all to a wall and on to its atoms, and through all of time. */
export const WHOLE: Route = {
  widest: 8.8e26,
  narrowest: 1,
  innermost: 1e-10,
  running: [
    {
      width: 2.2e7,
      paces: ['1 hour on each second', '1 year back each second', '1 million years back each second'],
    },
    { width: 2e5, paces: ['1 day on each second', '10 years back each second'] },
    { width: 500, paces: ['1 hour on each second', '10 years back each second'] },
    { width: 6e11, paces: ['1 month on each second', '100 million years back each second'] },
    {
      width: 1e21,
      paces: ['1 million years on each second', '100 million years back each second'],
      from: '-300000000',
    },
  ],
  secondsOfRunning: 3,
  runningFrom: '2020-06-01',
  dates: ['1900', '-20000', '-66000000', '-250000000', '-4000000000', '-13000000000', '2026-12-30'],
  widths: [5e3, 1e21, 50, 3e6, 3e11, 1e-6, 100, 8.8e26, 2.2e7],
};

/** A few seconds of it, to see that the ride itself works. */
export const SHORT: Route = {
  widest: 2.2e8,
  narrowest: 1e6,
  running: [{ width: 2.2e7, paces: ['1 year back each second'] }],
  secondsOfRunning: 1,
  runningFrom: '2020-06-01',
  dates: ['1900', '2026-12-30'],
  widths: [3e5],
};
