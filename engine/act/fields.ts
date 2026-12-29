import type { SurveyRequest } from '../../contract/surveys.ts';
import {
  checkDate,
  compareDates,
  type ExactDate,
  type Span,
  type Stretch,
} from '../../contract/time/dates.ts';

export function matches(a: SurveyRequest, b: SurveyRequest) {
  const x = a.field,
    y = b.field;
  return (
    a.release === b.release &&
    a.revision === b.revision &&
    x.subject === y.subject &&
    x.property === y.property &&
    x.unit === y.unit &&
    x.footprint === y.footprint &&
    x.frame === y.frame
  );
}
export function checkField({ field, release, revision, coverage }: SurveyRequest & { coverage: Stretch }) {
  if (
    ![release, revision, field.footprint, field.frame, field.unit, field.property, field.subject].every((s) =>
      s.trim(),
    )
  )
    throw new Error('Name the release, revision, subject, frame, footprint, property and unit.');
  checkCoverage(coverage);
}
export function canonical(date: ExactDate) {
  const checked = checkDate(date).value;
  return !!checked && checked.finer === date.finer;
}
export function checkCoverage({ from, to }: Stretch) {
  if (!canonical(from) || !canonical(to) || compareDates(from, to) >= 0)
    throw new RangeError('Give exact dates and a positive coverage interval.');
}
export function checkDoubt({ days, nanoseconds, finer }: Span) {
  if (
    days < 0 ||
    !canonical(finer === undefined ? { day: days, nanoseconds } : { day: days, nanoseconds, finer })
  )
    throw new RangeError('Give a non-negative exact span.');
}
