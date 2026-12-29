import { compareDates, compareSpans, type ExactDate, spanBetween } from '../../contract/time/dates.ts';
import type { Fact, ProcessPage } from './processes.ts';

export interface Detail {
  /** Omit for direct arrival, even if the previous picture was at another date. */
  readonly from?: ExactDate;
  /** Keep a selection, silhouette or sole crossing legible at speed. */
  readonly essential?: boolean;
  /** Actual projected displacement of the proposed cheaper drawing and its allowance. */
  readonly simplification?: { readonly errorPx: number; readonly limitPx: number };
}

/** This chooses a permitted depiction of a known answer. The publisher still
 * has to supply it. A name here grants no extra precision or permission to infer. */
export function depiction(
  page: ProcessPage,
  fact: Fact,
  width: number,
  tier: number,
  date: ExactDate,
  options: Detail,
) {
  if (!('value' in fact)) return;
  if (fact.claims.every((c) => c.supportM > width)) return 'regional context only';
  const { essential, simplification, from } = options;
  const fits =
    !simplification ||
    (Number.isFinite(simplification.errorPx) &&
      simplification.errorPx >= 0 &&
      Number.isFinite(simplification.limitPx) &&
      simplification.errorPx <= simplification.limitPx);
  const step = from && (compareDates(from, date) < 0 ? spanBetween(from, date) : spanBetween(date, from));
  const fast = step && compareSpans(step, page.source.detail) >= 0;
  return page.rule.draw[fast && fits && !essential ? Math.max(0, tier - 1) : tier];
}
