import type { Rules } from '../../contract/evidence.ts';
import type { Observation, Survey, SurveyRequest } from '../../contract/surveys.ts';
import { compareDates, type ExactDate, isDuring } from '../../contract/time/dates.ts';
import { lastReached, shareGone } from '../../contract/time/notches.ts';
import { canonical, checkDoubt, checkField, matches } from './fields.ts';

/** A page covers a single spatial field. An edit or a withdrawal replaces only that page. */
export interface SurveyPage {
  readonly source: Omit<Survey, 'observations'>;
  readonly knots: readonly Knot[];
}
interface Knot {
  readonly date: ExactDate;
  readonly claims: readonly Observation[];
  readonly disputed: boolean;
}

export type SurveyAnswer =
  | { readonly state: 'pending' | 'unknown' }
  | { readonly state: 'disputed'; readonly claims: readonly Observation[] }
  | { readonly state: 'recorded'; readonly value: number; readonly claims: readonly Observation[] }
  | {
      readonly state: 'inferred';
      readonly value: number;
      readonly before: readonly Observation[];
      readonly after: readonly Observation[];
      readonly rule: Rules;
    };

export function compileSurvey(source: Survey): SurveyPage {
  const { observations, ...request } = source;
  const { linear } = request;
  if (
    linear &&
    (!linear.name.trim() ||
      linear.from.length === 0 ||
      new Set(linear.from).size !== linear.from.length ||
      linear.from.some((s) => !s.trim()) ||
      !Number.isSafeInteger(linear.version) ||
      linear.version < 1)
  )
    throw new RangeError('Give the rule a name, unique sources and a positive version.');
  checkField(source);
  const seen = new Set<string>();
  const groups: Observation[][] = [];
  for (const observation of observations.toSorted(
    (a, b) => compareDates(a.when.date, b.when.date) || order(a.id, b.id),
  )) {
    const { id, value, error, when } = observation;
    if (!id.trim() || seen.has(id)) throw new Error('Each observation needs its own id.');
    if (!canonical(when.date) || !observation.evidence.source.trim())
      throw new Error('Give a source and exact date.');
    if (!['measured', 'disputed', 'made up'].includes(observation.evidence.sure))
      throw new Error(
        'Use direct observations or test data for a survey. Put reconstructions in their own process.',
      );
    checkDoubt(when.doubt);
    seen.add(id);
    if (!Number.isFinite(value) || (error !== undefined && !(Number.isFinite(error) && error >= 0)))
      throw new RangeError('Give a finite amount and a non-negative uncertainty.');
    const group = groups.at(-1);
    if (group?.[0] && compareDates(group[0].when.date, when.date) === 0) group.push(observation);
    else groups.push([observation]);
  }
  const knots = groups.map((claims) => {
    const first = claims[0] as Observation;
    return {
      date: first.when.date,
      claims,
      disputed: claims.some((row) => row.evidence.sure === 'disputed' || row.value !== first.value),
    };
  });
  return { source: request, knots };
}
function order(a: string, b: string) {
  return a === b ? 0 : a < b ? -1 : 1;
}

/** Read the exact requested address. A page for an older request can still be useful in its own cache.
 * Missing evidence never extrapolates. A conflict blocks the two interpolations touching it.
 */
export function surveyAt(wanted: SurveyRequest, page: SurveyPage | undefined, date: ExactDate): SurveyAnswer {
  if (!page || !matches(wanted, page.source) || !isDuring(date, page.source.coverage))
    return { state: 'pending' };
  const {
    knots,
    source: { linear },
  } = page;
  const left = lastReached(knots, (k) => compareDates(k.date, date) <= 0);
  const a = knots[left],
    b = knots[left + 1];
  if (!a) return { state: 'unknown' };
  const { claims } = a;
  const start = (claims[0] as Observation).value;
  if (compareDates(date, a.date) === 0)
    return a.disputed ? { state: 'disputed', claims } : { state: 'recorded', value: start, claims };
  if (!linear || !b || a.disputed || b.disputed) return { state: 'unknown' };
  const end = (b.claims[0] as Observation).value;
  const share = shareGone(a.date, b.date, date);
  return {
    state: 'inferred',
    value: start * (1 - share) + end * share,
    before: claims,
    after: b.claims,
    rule: linear,
  };
}
