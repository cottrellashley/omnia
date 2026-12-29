import type { Checked } from '../../contract/checked.ts';
import type { TownInTable, WordsOfTowns } from '../../contract/settled.ts';

/** What the first line of a table of towns has to say. */
const HEAD =
  'name,longitude,latitude,first year,last year,from,reach in metres in that year and in each of the years that follow';
const COLUMNS = HEAD.split(',').length;

/** The furthest that a town can reach, in metres. Whatever says more has a digit too many. */
const FURTHEST = 200_000;

/** A town in a table, by the names that the table gives it. The first of them holds all of the time. */
export interface TownCalled extends TownInTable {
  readonly names: readonly NameOfTown[];
}

export interface NameOfTown {
  readonly name: string;
  /** The first and the last year in which the town was called so, for a name that it has not had all the time. */
  readonly years?: readonly [first: number, last: number];
}

/** Reads the towns out of a table, whose form `TownsInFiles` gives. */
export function townsIn(table: string, { years }: WordsOfTowns): Checked<readonly TownCalled[]> {
  const [head, ...rows] = table.trimEnd().split(/\r?\n/);
  if (head?.replace(/^\uFEFF/, '') !== HEAD) return { fault: `Its first line has to be "${HEAD}".` };
  if (rows.length === 0) return { fault: 'It has no towns. Give it one row for each.' };
  const towns: TownCalled[] = [];
  for (const [at, row] of rows.entries()) {
    const { value: town, fault } = townIn(row.split(','), years);
    // The head is line 1.
    if (!town) return { fault: `In line ${at + 2} ${fault} The line is "${row.slice(0, 80)}".` };
    towns.push(town);
  }
  return { value: towns };
}

function townIn(cells: readonly string[], years: readonly number[]): Checked<TownCalled> {
  if (cells.length !== COLUMNS)
    return { fault: `are ${cells.length} columns, and there have to be ${COLUMNS}.` };
  const [called = '', longitude = '', latitude = '', began = '', ended = '', from = '', told = ''] = cells;
  const { value: names, fault } = namesIn(called);
  if (!names) return { fault };
  const at = [numberIn(longitude), numberIn(latitude)] as const;
  if (!(Math.abs(at[0]) <= 180)) return { fault: `the longitude is no number from -180 to 180.` };
  if (!(Math.abs(at[1]) <= 90)) return { fault: `the latitude is no number from -90 to 90.` };
  const first = years.indexOf(numberIn(from));
  if (first < 0) return { fault: `the year "${from}" is none of the years in the recipe.` };
  const reaches = told.trim().split(/\s+/).map(numberIn);
  if (reaches.length > years.length - first) {
    return {
      fault: `are ${reaches.length} reaches, and only ${years.length - first} years from ${from} on.`,
    };
  }
  if (!reaches.every((reach) => reach >= 0 && reach <= FURTHEST)) {
    return { fault: `one of the reaches is no number of metres from 0 to ${FURTHEST}.` };
  }
  const [start, end] = [began, ended].map((year) => (year.trim() === '' ? undefined : numberIn(year)));
  if (start !== undefined && !Number.isSafeInteger(start))
    return { fault: `the first year is no whole year.` };
  if (end !== undefined && !Number.isSafeInteger(end)) return { fault: `the last year is no whole year.` };
  if (end !== undefined && end < (start ?? (years[first] as number))) {
    return { fault: `the last year comes before the town began.` };
  }
  // After the last reach of a row a town stays as it is, and one that was left has a 0 there.
  const last = reaches.at(-1) as number;
  const all = years.map((_, at) => (at < first ? 0 : (reaches[at - first] ?? last)));
  const after = years.findIndex((year, at) => at > first && end !== undefined && year > end && all[at] !== 0);
  if (after >= 0) {
    return {
      fault: `the town has houses in the year ${years[after]}, after its last year ${end}. Write a 0 there.`,
    };
  }
  return {
    value: {
      names,
      at,
      reaches: all,
      ...(start !== undefined && { began: start }),
      ...(end !== undefined && { ended: end }),
    },
  };
}

/** A name by itself, or one with the years in which it was in use, as in "Edo (1457 to 1868)". */
const NAME = /^([^()]+?)(?: \((-?\d+) to (-?\d+)\))?$/;

function namesIn(cell: string): Checked<readonly NameOfTown[]> {
  const names: NameOfTown[] = [];
  for (const [at, words] of cell.split(';').entries()) {
    const said = words.trim();
    if (said === '') return { fault: at === 0 ? 'the name is missing.' : 'no name stands after a ";".' };
    const [, name, first, last] = NAME.exec(said) ?? [];
    if (name === undefined) return { fault: `the name "${said}" has to be as in "Edo (1457 to 1868)".` };
    if (names.some((other) => other.name === name)) return { fault: `the name "${name}" stands twice.` };
    if (first === undefined) names.push({ name });
    else {
      const years = [Number(first), Number(last)] as const;
      if (at === 0) return { fault: 'the first name has years. Begin with one that has none.' };
      if (years[1] < years[0]) return { fault: `the name "${name}" ends before it begins.` };
      names.push({ name, years });
    }
  }
  return { value: names };
}

/** The number that some words are, or none at all: a name, or nothing, is not taken for 0. */
function numberIn(words: string): number {
  return words.trim() === '' ? Number.NaN : Number(words);
}
