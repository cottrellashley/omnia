import { SQUARES } from '../../contract/heights.ts';
import { CELL, MOST_COVERS, MOST_OF_A_KIND } from '../../contract/made.ts';
import type { HeightsLevels, Substance } from '../../contract/outside.ts';
import { type PartOnPage, type TypicalHeader, VERSION } from '../../contract/pages.ts';
import { FINEST, levelFor, TILE_PIXELS } from '../../contract/tiles.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { TypicalGround } from '../../contract/typical.ts';
import { boundsOf, finestStepOf } from '../../kit/templates/typical/hills.ts';
import { coversOn, crowdsOn } from '../../kit/templates/typical/sets.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';

/*
 * The page with the rules for the ground of a globe wherever no recipe tells of any. The visitor's machine makes that ground
 * from them (`contract/made.ts`). Its head says what the brain has to know, and its one entry is the record itself.
 */

/** The globe that some rules are for. */
export interface GlobeOfRules {
  readonly radius: number;
  /** When it began, so that all of its ground comes after that. */
  readonly since: ExactDate;
}

export function pageOfRules(rules: TypicalGround, globe: GlobeOfRules): Promise<PageFile> {
  return contentPage(headOf(rules, globe), [rules], []);
}

function headOf(rules: TypicalGround, { radius, since }: GlobeOfRules): TypicalHeader {
  const { of, under, covers, parts, kinds, things } = rules;
  const lives = [...kinds, ...things].flatMap(({ life }) => life ?? []);
  const dates = lives.flatMap(({ start, end }) => [start.date, ...(end ? [end.date] : [])]);
  const inOrder = dates.sort(compareDates);
  return {
    contract: VERSION,
    holds: 'typical',
    of,
    radius,
    since,
    steps: inOrder.filter((date, at) => at === 0 || compareDates(date, inOrder[at - 1] as ExactDate) !== 0),
    layers: under.flatMap(({ layers }) => layers),
    heights: heightsOf(rules, radius),
    levels: { covers: coversOn(radius), crowds: crowdsOn(rules, radius) },
    covers: covers.map(substanceOf),
    parts: parts.map((part): PartOnPage => ({ name: part.name, ...substanceOf(part) })),
  };
}

function substanceOf({ material, state }: Substance): Substance {
  return { material, ...(state !== undefined && { state }) };
}

/** The levels of its heights: from that of the pieces for which it is told what is there, to one that tells every wave. */
function heightsOf(rules: TypicalGround, radius: number): HeightsLevels {
  const [lowest, highest] = boundsOf(rules);
  const finest = levelFor(radius, (finestStepOf(rules) * SQUARES) / TILE_PIXELS);
  return { coarsest: CELL, finest: Math.min(FINEST, Math.max(CELL, finest)), lowest, highest };
}

const { atMostKiB: MOST_KIB } = limits.line.rules;

/** What is wrong with the rules for a ground where their page is too large, or where they have more covers than fit. */
export function rulesTooLarge({ of, covers, kinds }: TypicalGround, { file }: PageFile): string | undefined {
  if (covers.length > MOST_COVERS) {
    return `The typical ground of "${of}" has ${covers.length} covers, and there is room for ${MOST_COVERS}. Leave out those that look most like another one.`;
  }
  const full = kinds.find((kind) => kind.covers.length > MOST_OF_A_KIND);
  if (full) {
    return `The kind of ground "${full.name}" of "${of}" has ${full.covers.length} covers, and there is room for ${MOST_OF_A_KIND} on one kind. Leave out the one that covers least.`;
  }
  if (file.length <= MOST_KIB * 1024) return undefined;
  return `The rules for the typical ground of "${of}" take ${inKiB(file.length)}, and their page may take no more than ${MOST_KIB} KiB. Leave out what is hardly ever there.`;
}
