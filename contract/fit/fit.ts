import type { Terms } from '../release.ts';
import { detailsCount, flowsCount, partsCount, roundsCount, sizesCount, turnsCount } from './counts.ts';
import { daysCount, leansCount } from './frames.ts';
import { onGround, onOrbits, onPlates, roundGlobes, turnsWithGround, withGround } from './ground.ts';
import { described, oneOfEach } from './ids.ts';
import { withHappenings, withHeirs, withNames, withOrigins, withoutCircles, withParents } from './lives.ts';
import { facesOfMatter, madeOfWhatIsThere, materialsDescribed, onSomeWay, waysLeadDown } from './matter.ts';
import { agreeWhereTheyMeet } from './meeting.ts';
import {
  fillTheirLists,
  fitTheirGlobes,
  haveMiddles,
  inOneStateEach,
  lastWithTheirGround,
  leanCloseBy,
  nameTheirStylesOnce,
  standOnPieces,
  standOnTheirGround,
} from './pieces.ts';
import type { FaultInFile, Faults, Records } from './records.ts';
import { ballsGiveNone, sharesOfReach, withinSizes } from './sizes.ts';
import { rulesBeginWithFacts, rulesMeasureNothing } from './sources.ts';
import { inSpace, roundTheirBalls } from './space.ts';
import { oneTree, withinReach } from './tree.ts';
import { knownKinds, landAsKnown, onGlobes, onTypicalGround, underItsMaps } from './typical.ts';
import { inView } from './views.ts';

type Check = (records: Records, terms: Terms) => Faults;

/** Each round rests on the one before it, so the first with a fault is the last. */
const ROUNDS: readonly (readonly Check[])[] = [
  [oneOfEach, described, materialsDescribed, fillTheirLists, nameTheirStylesOnce, inOneStateEach],
  [oneTree, waysLeadDown],
  [
    withParents,
    withNames,
    withHappenings,
    withOrigins,
    withHeirs,
    withinReach,
    leansCount,
    madeOfWhatIsThere,
    onSomeWay,
    roundsCount,
    sizesCount,
    ballsGiveNone,
    rulesBeginWithFacts,
    rulesMeasureNothing,
  ],
  [
    withoutCircles,
    partsCount,
    flowsCount,
    onGround,
    inSpace,
    turnsWithGround,
    facesOfMatter,
    roundGlobes,
    onGlobes,
    onTypicalGround,
    underItsMaps,
    knownKinds,
    landAsKnown,
    onPlates,
    onOrbits,
    inView,
    haveMiddles,
  ],
  [
    withGround,
    turnsCount,
    detailsCount,
    daysCount,
    leanCloseBy,
    fitTheirGlobes,
    lastWithTheirGround,
    standOnTheirGround,
    sharesOfReach,
    withinSizes,
    roundTheirBalls,
  ],
  [standOnPieces, agreeWhereTheyMeet],
];

/** What is wrong with the records of a world once they are put together. Each of them is sound alone. */
export function misfits(records: Records, terms: Terms): FaultInFile[] {
  for (const round of ROUNDS) {
    const faults = round.flatMap((check) => [...check(records, terms)]);
    if (faults.length > 0) return faults;
  }
  return [];
}
