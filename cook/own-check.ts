import type { Faults, Records } from '../contract/fit/records.ts';
import { noDeadEnds } from './dead-ends.ts';
import { namesInTheKit } from './looks.ts';

/** What the cook asks of the recipes of a world beyond what the contract does, because it knows the kit. */
export function ownCheck(records: Records): Faults {
  return [...namesInTheKit(records), ...noDeadEnds(records)];
}
