import type { Catalogue, Claim, Precision, Process, ProcessRule } from '../../contract/processes.ts';
import type { SurveyRequest } from '../../contract/surveys.ts';
import { compareDates, compareSpans, type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { crossed, type Notches, notchAt } from '../../contract/time/notches.ts';
import { checkCoverage, checkDoubt, checkField, matches } from './fields.ts';
import { activeAt, type Change, indexIntervals } from './intervals.ts';

/** Bounded overlapping evidence for a single field. Charge each record once for
 * its dates and value. Only the small indices of the exact instants enter the bands. */
export interface ProcessPage {
  readonly source: Omit<Process, 'claims'>;
  readonly rule: ProcessRule;
  readonly dates: Notches;
  readonly bands: readonly Change<Claim>[];
}

export type Fact =
  | { readonly state: 'pending' }
  | { readonly state: 'unknown'; readonly reason: 'no coverage' | 'precision' }
  | { readonly state: 'disputed'; readonly claims: readonly Claim[] }
  | {
      readonly state: 'recorded' | 'inferred';
      readonly value: Claim['value'];
      readonly claims: readonly Claim[];
    };

function checkScale(support: number, error: number | undefined) {
  if (
    !Number.isFinite(support) ||
    support <= 0 ||
    (error !== undefined && (!Number.isFinite(error) || error < 0))
  )
    throw new RangeError('Give positive spatial support and non-negative positional error.');
}

/** Publication step for typed, spatially matched input. A claim of another kind
 * cannot become evidence for this property just by being on the same subject. */
export function compileProcess(catalogue: Catalogue, process: Process): ProcessPage {
  const { claims, ...source } = process;
  checkField(source);
  const {
    field: { property },
    detail,
    domain,
    coverage,
  } = source;
  checkDoubt(detail);
  if (!domain.trim() || !(detail.days || detail.nanoseconds || detail.finer))
    throw new Error('Name a domain and give a positive detail lifetime.');
  const rule = catalogue[property];
  if (
    !Object.hasOwn(catalogue, property) ||
    !rule ||
    rule.input === rule.model ||
    rule.draw.length !== 3 ||
    ![rule.input, rule.model, rule.bake, ...rule.draw].every((name) => name.trim())
  )
    throw new Error('Name a process with distinct evidence types, preparation and three depictions.');
  const ids = new Set<string>();
  for (const claim of claims) {
    const { id, source, from, to, value, kind } = claim;
    if (!(kind === rule.input || kind === rule.model))
      throw new Error('This evidence belongs to a different process.');
    if (!id.trim() || ids.has(id) || !source.trim())
      throw new Error('Each claim needs its own id and a source.');
    ids.add(id);
    if (
      !(typeof value === 'boolean' || Number.isFinite(value) || (typeof value === 'string' && value.trim()))
    )
      throw new Error('Give a finite number, boolean or name.');
    checkCoverage(claim);
    if (compareDates(from, coverage.to) >= 0 || compareDates(to, coverage.from) <= 0)
      throw new RangeError('This claim never applies to this page.');
    checkScale(claim.supportM, claim.errorM);
    checkDoubt(claim.doubt);
  }
  const ordered = claims.toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const dates = ordered
    .flatMap((c) => [c.from, c.to])
    .sort(compareDates)
    .filter((d, i, all) => !i || compareDates(d, all[i - 1] as ExactDate) !== 0);
  const bands = indexIntervals(
    ordered.map((value) => ({
      from: notchAt(dates, value.from),
      until: notchAt(dates, value.to),
      value,
    })),
  );
  return { source, rule, dates, bands };
}

/** The camera and route are deliberately absent from this question. Keep every
 * agreeing citation and its own precision. Do not invent one best combined source. */
export function factAt(
  request: SurveyRequest,
  page: ProcessPage | undefined,
  date: ExactDate,
  precision: Precision,
): Fact {
  const { maxDoubt, maxSupportM, maxErrorM } = precision;
  checkScale(maxSupportM, maxErrorM);
  checkDoubt(maxDoubt);
  if (!page || !matches(request, page.source) || !isDuring(date, page.source.coverage))
    return { state: 'pending' };
  const current = activeAt(page.bands, notchAt(page.dates, date));
  if (!current.length) return { state: 'unknown', reason: 'no coverage' };
  const eligible = current.filter(
    (c) =>
      c.supportM <= maxSupportM &&
      compareSpans(c.doubt, maxDoubt) <= 0 &&
      (maxErrorM === undefined || (c.errorM !== undefined && c.errorM <= maxErrorM)),
  );
  const observed = eligible.filter((c) => c.kind === page.rule.input);
  const claims = observed.length ? observed : eligible;
  const first = claims[0];
  if (!first) return { state: 'unknown', reason: 'precision' };
  if (claims.some((c) => c.value !== first.value)) return { state: 'disputed', claims };
  return { state: observed.length ? 'recorded' : 'inferred', value: first.value, claims };
}

/** Exact changes of evidence, including simultaneous replacements only once.
 * A boundary calls for a fresh question. It need not change the answer. */
export function boundaries(page: ProcessPage, from: ExactDate, to: ExactDate) {
  const { dates } = page;
  const { coverage } = page.source;
  return crossed(dates, notchAt(dates, from), notchAt(dates, to)).filter(
    (d) => compareDates(coverage.from, d) <= 0 && compareDates(d, coverage.to) <= 0,
  );
}

/** A direct answer can be ready before the path leading to it. Retain original claim
 * intervals on all pages they touch. The edge of a file is never an event in itself. */
export function passage(page: ProcessPage, through: readonly ProcessPage[], from: ExactDate, to: ExactDate) {
  const forward = compareDates(from, to) <= 0;
  const [start, end] = forward ? [from, to] : [to, from];
  const { source } = page;
  if (isDuring(start, source.coverage) && isDuring(end, source.coverage))
    return { crossed: boundaries(page, from, to), complete: true };
  const pages = [
    page,
    ...through.filter((other) => matches(source, other.source) && other.source.domain === source.domain),
  ].sort((a, b) => compareDates(a.source.coverage.from, b.source.coverage.from));
  let reached = start;
  const changes: ExactDate[] = [];
  for (const other of pages) {
    const { coverage } = other.source;
    if (compareDates(coverage.from, end) > 0) break;
    if (compareDates(coverage.to, start) <= 0) continue;
    if (compareDates(coverage.from, reached) <= 0 && compareDates(coverage.to, reached) > 0)
      reached = coverage.to;
    changes.push(...boundaries(other, start, end));
  }
  const ordered = changes
    .sort(compareDates)
    .filter((d, i, all) => !i || compareDates(d, all[i - 1] as ExactDate) !== 0);
  return { crossed: forward ? ordered : ordered.reverse(), complete: compareDates(reached, end) > 0 };
}
