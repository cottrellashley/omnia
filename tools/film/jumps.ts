import type { Drawn } from './in-page.ts';

/** A step that stands out from those on both sides of it, or two of them side by side that do. */
export interface Uneven {
  /** Which picture of the film comes after it, or lies between the two. */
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
 * than in another. What an eye takes for a jump is a change that comes at once, between two that are far smaller. A flash
 * is a single picture that is unlike both of its neighbours, so it makes two large steps, one after the other. It is
 * named only where the film shows what comes before and after it. A film that ends at dusk would seem to end in a flash.
 */
export function unevenIn(film: readonly Drawn[]): Uneven[] {
  const found: Uneven[] = [];
  for (const [at, { step, label }] of film.entries()) {
    const before = film[at - 1];
    if (step === undefined || before === undefined || step < LEAST) continue;
    const [last, next, further] = [before.step ?? 0, film[at + 1], film[at + 2]?.step ?? 0];
    const beside = Math.max(last, next?.step ?? 0);
    if (step >= TIMES * beside) {
      found.push({ at, from: before.label, to: label, step, beside });
      continue;
    }
    if (before.step === undefined || next?.step === undefined || film[at + 2] === undefined) continue;
    if (next.step >= TIMES * Math.max(step, further)) continue;
    const besideBoth = Math.max(last, further);
    if (Math.min(step, next.step) < TIMES * Math.max(besideBoth, LEAST)) continue;
    const larger = Math.max(step, next.step);
    found.push({ at, from: before.label, to: next.label, step: larger, beside: besideBoth });
  }
  return found.sort((a, b) => b.step - b.beside - (a.step - a.beside));
}
