import type { CoverEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Block } from '../block.ts';
import { type Area, coverOf } from './areas.ts';
import { filledFor, promisedFor, wholeOf } from './promises.ts';

/** An answer, and where it is true, wherever none before it is. */
interface Answer {
  readonly shows: CoverEntry['shows'];
  readonly where: readonly Area[];
}

/**
 * What the index of cover says of a thing. Where the recipes promise no picture, it names a labelled diagram, if they
 * promise that. Where there is neither, it says so in plain words: "nothing" where they say that nothing is there, and
 * "not made yet" everywhere else.
 */
export function claimsFor(block: Block, id: Id): CoverEntry[] {
  const { picture = [], diagram = [] } = Object.groupBy(promisedFor(block, id), ({ shows }) => shows);
  return answered(wholeOf(block, id), [
    { shows: 'picture', where: picture },
    { shows: 'diagram', where: diagram },
    { shows: 'not made yet', where: filledFor(block, id) },
  ]);
}

/** Cuts an area up among some answers. The first that is true somewhere is given there, and "nothing" where none is. */
function answered(area: Area, [answer, ...further]: readonly Answer[]): CoverEntry[] {
  if (!answer) return [{ ...area, shows: 'nothing' }];
  return coverOf(area, answer.where).flatMap(({ isCovered, ...piece }) => {
    return isCovered ? [{ ...piece, shows: answer.shows }] : answered(piece, further);
  });
}
