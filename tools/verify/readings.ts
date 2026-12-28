import type { Row, Table } from './markdown.ts';

/**
 * How code finds the numbers in a passage. Each key is the words round them, with `#` where a number stands.
 * The value names each number, or gives one name to them all.
 *
 *     { '# ms or less, for #%': ['atMostMs', 'forPercent'] }
 */
export type Reading = Readonly<Record<string, string | readonly string[]>>;

/** What was read from a page, and what could not be read. */
export interface Result<Value> {
  readonly value: Value;
  readonly faults: readonly string[];
}

/** One row or one sentence of a page: its words, and its numbers by name. */
export type Entry = Record<string, string | number | number[]>;

/** A stretch of words. In some, every number written in digits must have a name. */
interface Piece {
  readonly words: string;
  readonly allNamed: boolean;
}

const IN_WORDS = new Map([
  ['quarter', 0.25],
  ['half a', 0.5],
  ['one', 1],
  ['two', 2],
  ['three', 3],
  ['four', 4],
  ['five', 5],
  ['six', 6],
  ['seven', 7],
  ['eight', 8],
  ['nine', 9],
  ['ten', 10],
]);
const DIGITS = String.raw`\d+(?:,\d{3})*(?:\.\d+)?`;
const A_NUMBER = `(${DIGITS}|${[...IN_WORDS.keys()].join('|')})`;

/** A number that belongs to a name, such as "milestone 1" or "day 0", measures nothing. */
const IN_A_NAME = String.raw`\b(?:change|day|gate|laptop|milestone|part|promise|question|tick) \d+[a-c]?\b`;

/** Reads one row of a table. `unnamed` lists the columns whose numbers need no name. */
export function readRow(
  table: Table,
  row: Row,
  reading: Reading,
  unnamed: readonly string[] = [],
): Result<Entry> {
  const cells = table.columns.map((column, at) => ({ column, words: row.cells[at]?.words ?? '' }));
  const { value, faults } = readNumbers(
    cells.flatMap(({ column, words }) => [
      { words: ` | ${column}: `, allNamed: false },
      { words, allNamed: !unnamed.includes(column) },
    ]),
    reading,
  );
  const words = cells.filter((cell) => !/^[\d.,]*$/.test(cell.words));
  return {
    value: { ...Object.fromEntries(words.map((cell) => [inCode(cell.column), cell.words])), ...value },
    faults,
  };
}

/** Reads one sentence. */
export function readSentence(words: string, reading: Reading): Result<Entry> {
  const { value, faults } = readNumbers([{ words, allNamed: true }], reading);
  return { value: { words, ...value }, faults };
}

/** The words with `#` for each number in digits, so that a row is still found when its number changes. */
export function withoutNumbers(words: string): string {
  return words.replace(new RegExp(`(${IN_A_NAME})|${DIGITS}`, 'gi'), (_, name?: string) => name ?? '#');
}

function readNumbers(pieces: readonly Piece[], reading: Reading): Result<Entry> {
  const words = pieces.map((piece) => piece.words).join('');
  const value: Entry = {};
  const faults: string[] = [];
  const read = new Set<number>();
  for (const [around, names] of Object.entries(reading)) {
    const found = [...words.matchAll(patternOf(around))];
    const [match] = found;
    if (match === undefined || found.length > 1) {
      faults.push(`should say "${around}" once, with a number for each #. It does so ${found.length} times.`);
      continue;
    }
    for (const place of match.indices?.slice(1) ?? []) read.add(place?.[0] ?? -1);
    const numbers = match.slice(1).map(toNumber);
    if (typeof names === 'string') value[names] = numbers.length === 1 ? (numbers[0] ?? Number.NaN) : numbers;
    else for (const [at, name] of names.entries()) value[name] = numbers[at] ?? Number.NaN;
  }

  let start = 0;
  for (const piece of pieces) {
    const measures = piece.words.replace(new RegExp(IN_A_NAME, 'gi'), (name) => ' '.repeat(name.length));
    for (const number of piece.allNamed ? measures.matchAll(new RegExp(DIGITS, 'g')) : []) {
      if (!read.has(start + number.index))
        faults.push(`holds the number ${number[0]}, which has no name in code.`);
    }
    start += piece.words.length;
  }
  return { value, faults };
}

/** Finds whole words only, so that "Light: #" is not found inside "In flight: 32". */
function patternOf(around: string): RegExp {
  const before = /^[\w#]/.test(around) ? String.raw`(?<!\w)` : '';
  const after = /\w$/.test(around) ? String.raw`(?!\w)` : '';
  return new RegExp(before + around.split('#').map(literally).join(A_NUMBER) + after, 'dgi');
}

/** "First must pass" becomes `firstMustPass`. */
function inCode(words: string): string {
  const plain = words.toLowerCase().replace(/[^a-z\d ]/g, '');
  return plain.replace(/ +(\w)/g, (_, letter: string) => letter.toUpperCase());
}

function toNumber(written: string): number {
  return IN_WORDS.get(written.toLowerCase()) ?? Number(written.replaceAll(',', ''));
}

function literally(words: string): string {
  return words.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}
