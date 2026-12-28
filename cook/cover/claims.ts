import type { CoverEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Block } from '../block.ts';
import { coverOf } from './areas.ts';
import { promisedFor, wholeOf } from './promises.ts';

/**
 * What the index of cover says of a thing. Where the recipes promise no picture, it says so plainly, with the word
 * "nothing". There are no labelled diagrams yet, so none is ever named.
 */
export function claimsFor(block: Block, id: Id): CoverEntry[] {
  const pieces = coverOf(wholeOf(block, id), promisedFor(block, id));
  return pieces.map(({ isCovered, ...area }) => ({ ...area, shows: isCovered ? 'picture' : 'nothing' }));
}
