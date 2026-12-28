import type { Drawn } from './in-page.ts';

/** A step that stands out from those on both sides of it. */
export interface Uneven {
  /** Which picture of the film comes after it. */
  readonly at: number;
  readonly from: string;
  readonly to: string;
  readonly step: number;
  /** The larger of the two steps beside it. */
  readonly beside: number;
}

/**
 * A step under this is not named, however even the way is around it. No eye finds one step of 255, and a mean over the
 * whole picture is that small also where a few points of light move.
 */
const LEAST = 1.5;
/** A step is uneven where it is so many times as large as the larger one beside it. */
const TIMES = 2;

/**
 * The steps of a film that are uneven, the worst first. A zoom changes a picture all the time, and by more in one place
 * than in another. What an eye takes for a jump is a change that comes at once, between two that are far smaller.
 */
export function unevenIn(film: readonly Drawn[]): Uneven[] {
  const found: Uneven[] = [];
  for (const [at, { step, label }] of film.entries()) {
    const before = film[at - 1];
    if (step === undefined || before === undefined || step < LEAST) continue;
    const beside = Math.max(before.step ?? 0, film[at + 1]?.step ?? 0);
    if (step >= TIMES * beside) found.push({ at, from: before.label, to: label, step, beside });
  }
  return found.sort((a, b) => b.step - b.beside - (a.step - a.beside));
}
