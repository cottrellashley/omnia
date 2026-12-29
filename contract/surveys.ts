import type { Evidence, Rules } from './evidence.ts';
import type { Id } from './names.ts';
import type { Stretch } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';

/** One property of one subject on a named footprint in its reference frame.
 * Keep these names once per series. They do not belong on every generated site.
 */
export interface SurveyField {
  readonly subject: Id;
  readonly property: string;
  readonly unit: string;
  readonly frame: Id;
  readonly footprint: Id;
}

/** A zero is a positive statement about the measured quantity. A missing row makes no such claim. */
export interface Observation {
  readonly id: Id;
  readonly when: DateWithDoubt;
  readonly value: number;
  /** Absolute error in the unit of the field, omitted when unavailable. */
  readonly error?: number;
  readonly evidence: Evidence;
}

/** The revision identifies the evidence and rule used for this field alone.
 * Coverage is where a page can answer. Include neighbouring knots when splitting a curve across pages.
 */
export interface SurveyRequest {
  readonly release: string;
  readonly field: SurveyField;
  readonly revision: string;
}

export interface Survey extends SurveyRequest {
  readonly coverage: Stretch;
  readonly observations: readonly Observation[];
  /** Only a named, versioned rule can authorise an estimate between observations. */
  readonly linear?: Rules;
}
