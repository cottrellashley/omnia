import type { Calendar } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate, reversed } from '../../contract/time/dates.ts';
import { type ByFlow, isByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { LineOfTime, Shown } from '../../engine/act/notices.ts';
import { isBackward } from './paces.ts';

/** The same years on the ruler always take the same space. All time restores the authored flow. */
export const PERIODS = [
  { label: 'Cities', since: 1600, years: 10 },
  { label: 'Civilisations', since: -10000, years: 500 },
  { label: 'Ice ages', since: -800000, years: 20000 },
  { label: 'Deep time', since: -600000000, years: 10000000 },
] as const;
export interface Period {
  readonly label: string;
  readonly from: ExactDate;
  readonly pace: Pace;
}

export function periodsIn(calendar: Calendar): Period[] {
  return PERIODS.flatMap(({ label, since, years }) => {
    const date = calendar.read(`${since}-01-01`).value;
    const pace = calendar.years(years).value;
    return date && pace ? [{ label, from: date.from, pace }] : [];
  });
}

export function periodLine(line: LineOfTime, period: Period): LineOfTime {
  const from = compareDates(period.from, line.from) < 0 ? line.from : period.from;
  return { ...line, from, flow: [{ date: from, pace: period.pace }] };
}

/** Default only on arrival. The chosen span stays put through changes of scale.
 * A visit to an earlier year must never disappear to the left of its ruler. */
export function periodOf(
  periods: readonly Period[],
  { date, width }: Pick<Shown['view'], 'date' | 'width'>,
  chosen?: string,
) {
  if (chosen === 'all') return;
  if (chosen === undefined && (width > 400_000 || width < 20)) return;
  const first = chosen === undefined ? 0 : periods.findIndex((p) => p.label === chosen);
  return periods.find((p, i) => i >= first && compareDates(date, p.from) >= 0);
}

/** Explicit paces leave the engine's own flow, and the clocks of scripts and other subjects, alone. */
export function periodPlay(
  period: Period,
  view: Pick<Shown['view'], 'pace' | 'date'>,
  prior: Pace | ByFlow,
  present: ExactDate,
): readonly Action[] {
  if (!isStill(view.pace)) return [{ glide: { pace: STILL } }];
  const pace = isByFlow(prior) || isStill(prior) ? period.pace : prior;
  if (!isBackward(pace) && compareDates(view.date, present) === 0)
    return [{ date: period.from }, { glide: { pace } }];
  return [{ glide: { pace } }];
}
export function periodBack(period: Period): Action {
  return { glide: { pace: reversed(period.pace) } };
}
