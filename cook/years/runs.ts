/**
 * When each of some pixels is covered. A date is told by its place in a list of dates.
 *
 * A pixel can be covered more than once. Each time is a run: from one date on, and until another. The runs of a pixel
 * stand in order, and between two of them there is always a date on which it is not covered.
 */
export interface Runs {
  /** Where the runs of each pixel begin in the list, one pixel after another, and at last how long the list is. */
  readonly starts: Uint32Array;
  /** Two numbers for each run: from when, and until when. */
  readonly list: Int32Array;
}

/** Puts down one more run of a pixel, after those that it has. */
export type AddRun = (from: number, until: number) => void;

/** Asks of one pixel after another when it is covered. */
export function runsOf(pixels: number, tell: (pixel: number, add: AddRun) => void): Runs {
  const starts = new Uint32Array(pixels + 1);
  let list = new Int32Array(1024);
  let length = 0;
  const add: AddRun = (from, until) => {
    if (length === list.length) {
      const longer = new Int32Array(2 * length);
      longer.set(list);
      list = longer;
    }
    list[length] = from;
    list[length + 1] = until;
    length += 2;
  };
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    starts[pixel] = length;
    tell(pixel, add);
  }
  starts[pixels] = length;
  return { starts, list: list.slice(0, length) };
}

/** Whether no pixel is ever covered. */
export function isBare({ list }: Runs): boolean {
  return list.length === 0;
}

/** When a pixel is covered and another one is as well: what two lists of runs have in common. */
export function inBoth(one: readonly number[], { starts, list }: Runs, pixel: number): number[] {
  const both: number[] = [];
  let [at, other] = [0, starts[pixel] as number];
  const end = starts[pixel + 1] as number;
  while (at < one.length && other < end) {
    const [until, otherUntil] = [one[at + 1] as number, list[other + 1] as number];
    const from = Math.max(one[at] as number, list[other] as number);
    const first = Math.min(until, otherUntil);
    if (from < first) both.push(from, first);
    if (until <= otherUntil) at += 2;
    if (otherUntil <= until) other += 2;
  }
  return both;
}
