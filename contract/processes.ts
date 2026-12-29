import type { Id } from './names.ts';
import type { SurveyRequest } from './surveys.ts';
import type { Span, Stretch } from './time/dates.ts';

/** Data from the publisher. The bake describes preparation, never code to run. */
export interface ProcessRule {
  readonly input: string;
  readonly model: string;
  readonly bake: string;
  readonly draw: readonly string[];
}
export type Catalogue = Readonly<Record<string, ProcessRule>>;

/** A reviewed interval in the field's unit and reference frame. Values can name
 * prepared shapes or networks. Spatial support and positional error differ. */
export interface Claim extends Stretch {
  readonly id: Id;
  readonly kind: string;
  readonly source: Id;
  readonly value: string | number | boolean;
  readonly supportM: number;
  readonly errorM?: number;
  readonly doubt: Span;
}

/** One declaration per participating property of a subject. Several processes may
 * use the same footprint. The domain names the region solved together upstream,
 * which may span many delivery tiles. The revision includes the preparation rule.
 */
export interface Process extends SurveyRequest {
  readonly domain: Id;
  readonly detail: Span;
  readonly coverage: Stretch;
  readonly claims: readonly Claim[];
}

export interface Precision {
  readonly maxSupportM: number;
  readonly maxErrorM?: number;
  readonly maxDoubt: Span;
}
