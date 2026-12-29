import type { Style } from '../../contract/buildings.ts';
import { hasGround, largestGround } from '../../contract/fit/ground.ts';
import { SQUARES } from '../../contract/heights.ts';
import { CELL, MOST_COVERS, MOST_OF_A_KIND, MOST_ON_A_SHORE } from '../../contract/made.ts';
import type { Id } from '../../contract/names.ts';
import type { HeightsLevels, Substance } from '../../contract/outside.ts';
import { type BuiltOnPage, type PartOnPage, type TypicalHeader, VERSION } from '../../contract/pages.ts';
import { FINEST, levelFor, TILE_PIXELS } from '../../contract/tiles.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { TypicalTowns } from '../../contract/towns.ts';
import type { TypicalGround } from '../../contract/typical.ts';
import { boundsOf, finestStepOf } from '../../kit/templates/typical/hills.ts';
import { coversOn, crowdsOn, housesOnLevels } from '../../kit/templates/typical/sets.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Block } from '../block.ts';
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';
import { builtOn } from './outside.ts';

/*
 * The page with the rules for the ground of a globe wherever no recipe tells of any. The visitor's machine makes that ground
 * from them (`contract/made.ts`). Its head says what the brain has to know, and its one entry is the record itself.
 */

/** The rules for the ground of a globe, and what is asked of the globe itself. */
export interface RulesOfGlobe {
  readonly rules: TypicalGround;
  readonly radius: number;
  /** When the globe began, so that all of its ground comes after that. */
  readonly since: ExactDate;
  /** The day on which the year 0 of the release begins. */
  readonly yearZero: number;
}

/** The day on which the year 0 of a release begins. */
export function yearZeroOf({ release }: Pick<Block, 'release'>): number {
  return calendarOf(release.calendar).value?.read('0').value?.from.day ?? 0;
}

/** The rules for the ground of a thing. Nothing, where no recipe gives any, or where it never has a ground. */
export function rulesOf(
  block: Pick<Block, 'release' | 'typical' | 'ball' | 'thing'>,
  id: Id,
): RulesOfGlobe | undefined {
  const [rules, ball] = [block.typical(id), block.ball(id)];
  if (!rules || !ball || !hasGround(ball.phases)) return undefined;
  return {
    rules,
    radius: largestGround(ball.phases),
    since: block.thing(id).life.start.date,
    yearZero: yearZeroOf(block),
  };
}

export function pageOfRules(of: RulesOfGlobe): Promise<PageFile> {
  return contentPage(headOf(of), [of.rules], []);
}

function headOf({ rules, radius, since, yearZero }: RulesOfGlobe): TypicalHeader {
  const { of, under, covers, parts, kinds, things, towns } = rules;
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
    zero: yearZero,
    heights: heightsOf(rules, radius),
    levels: {
      covers: coversOn(radius),
      crowds: crowdsOn(rules, radius),
      houses: housesOnLevels(rules, radius),
    },
    covers: covers.map(substanceOf),
    parts: parts.map((part): PartOnPage => ({ name: part.name, ...substanceOf(part) })),
    ...(towns && builtIn(towns)),
  };
}

/** What the walls and roofs of all houses are made of that a town may have, as it is told of the buildings on a ground. */
function builtIn({ styles, houses }: TypicalTowns): { readonly built?: BuiltOnPage } {
  const painted = houses.flatMap(({ name, style, often, colours = [], roofColours = [] }) => {
    const own = styles.find((one) => one.name === style);
    if (!own) return [];
    const many = Math.max(1, colours.length, roofColours.length);
    return Array.from({ length: many }, (_, at): Style => {
      const [walls, roof] = [colours[at % colours.length], roofColours[at % roofColours.length]];
      return {
        ...own,
        name: `${name} ${at}`,
        many: often / many,
        ...(walls !== undefined && { colour: walls }),
        roof: { ...own.roof, ...(roof !== undefined && { colour: roof }) },
      };
    });
  });
  const { built } = builtOn({ styles: painted, buildings: [], parts: [] });
  if (!built) return {};
  const byLook = (all: Readonly<Record<string, Substance>>): PartOnPage[] => {
    return Object.entries(all).map(([name, of]) => ({ name, ...substanceOf(of) }));
  };
  const { walls, roofs, byColour = [] } = built;
  return { built: { walls: byLook(walls), roofs: byLook(roofs), dyed: byColour } };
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
export function rulesTooLarge(
  { of, covers, shores, kinds }: TypicalGround,
  { file }: PageFile,
): string | undefined {
  if (covers.length > MOST_COVERS) {
    return `The typical ground of "${of}" has ${covers.length} covers, and there is room for ${MOST_COVERS}. Leave out those that look most like another one.`;
  }
  const full = kinds.find((kind) => kind.covers.length > MOST_OF_A_KIND);
  if (full) {
    return `The kind of ground "${full.name}" of "${of}" has ${full.covers.length} covers, and there is room for ${MOST_OF_A_KIND} on one kind. Leave out the one that covers least.`;
  }
  const long = shores.find(({ strips }) => strips.length > MOST_ON_A_SHORE);
  if (long) {
    return `The shore "${long.name}" of "${of}" has ${long.strips.length} strips, and there is room for ${MOST_ON_A_SHORE} over each other. Leave out the one that is hardest to see.`;
  }
  if (file.length <= MOST_KIB * 1024) return undefined;
  return `The rules for the typical ground of "${of}" take ${inKiB(file.length)}, and their page may take no more than ${MOST_KIB} KiB. Leave out what is hardly ever there.`;
}
