import type { Id } from '../../contract/names.ts';
import type { AxesSeen, Spot } from './plan.ts';

/** A knot in a spray. Its seed stays with it when its neighbours arrive or depart. */
export interface Knot {
  readonly seed: number;
  readonly branch: 'contact' | 'return' | 'orbit' | 'escape';
  readonly at: Spot;
  readonly spread: number;
  readonly heat: number;
  readonly strength: number;
}

export interface EjectaSeen {
  readonly of: Id;
  readonly axes: AxesSeen;
  readonly knots: readonly Knot[];
}
