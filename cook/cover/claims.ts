import type { CoverEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Block } from '../block.ts';
import { coverOf } from './areas.ts';
import { filledFor, promisedFor, wholeOf } from './promises.ts';

/**
 * What the index of cover says of a thing. Where the recipes promise no picture, it says so in plain words: "nothing"
 * where they say that nothing is there, and "not made yet" everywhere else. There are no labelled diagrams yet, so none
 * is ever named.
 */
export function claimsFor(block: Block, id: Id): CoverEntry[] {
  const filled = filledFor(block, id);
  return coverOf(wholeOf(block, id), promisedFor(block, id)).flatMap(
    ({ isCovered, ...area }): CoverEntry[] => {
      if (isCovered) return [{ ...area, shows: 'picture' }];
      return coverOf(area, filled).map(({ isCovered: isFilled, ...area }) => {
        return { ...area, shows: isFilled ? 'not made yet' : 'nothing' };
      });
    },
  );
}
