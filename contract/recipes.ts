import { type Document, isMap, isNode, isScalar, isSeq, LineCounter, parseAllDocuments, visit } from 'yaml';
import { numberMeant } from './as-meant.ts';
import { shown } from './checked.ts';
import type { Path } from './reading.ts';

/** One recipe of a file, as plain data. */
export interface Recipe {
  readonly given: unknown;
  /** The line that a value stands on. One that is missing is told on the line of what should hold it. */
  lineOf(path: Path): number;
  /** What is said of a value, with the way to it where its line alone would not find it. */
  tellOf?(path: Path, said: string): string;
}

/** What is wrong on a line of a file. */
export interface LineFault {
  readonly line: number;
  readonly said: string;
}

/** Reads a file of YAML. It may hold several recipes, with a line of three hyphens between two of them. */
export function readRecipes(text: string): { recipes: Recipe[]; faults: LineFault[] } {
  const counter = new LineCounter();
  const documents = parseAllDocuments(text, { lineCounter: counter, prettyErrors: false, stringKeys: true });
  const lineAt = (position: number) => counter.linePos(position).line;
  const recipes: Recipe[] = [];
  const faults: LineFault[] = [];
  for (const document of 'empty' in documents ? [] : documents) {
    // One slip often leads to others further on, so only the first is told.
    const [slip] = [...document.errors, ...document.warnings, ...repeatsIn(document)];
    const cut = cutByMark(document, text) ?? cutByComma(document, text);
    if (cut && (!slip || cut.at < slip.pos[0])) {
      faults.push({ line: lineAt(cut.at), said: cut.said });
    } else if (slip) {
      const isField = /must be unique$/.test(slip.message) && counter.linePos(slip.pos[0]).col === 1;
      const more = isField
        ? ' If another recipe starts above it, put a line of three hyphens before that one.'
        : '';
      faults.push({ line: lineAt(slip.pos[0]), said: inPlainWords(slip.message) + more });
    } else if (!isEmpty(document)) {
      recipes.push({ given: document.toJS(), lineOf: (path) => lineAt(positionOf(path, document)) });
    }
  }
  return { recipes, faults };
}

/** Nothing stands after a last line of three hyphens. */
function isEmpty({ contents }: Document.Parsed): boolean {
  return contents === null || (isScalar(contents) && contents.value === null);
}

/** YAML can name a piece and repeat it by its name. Here each recipe is read by people, so it says all it means. */
function repeatsIn(document: Document.Parsed): { message: string; pos: [number, number] }[] {
  const found: { message: string; pos: [number, number] }[] = [];
  visit(document, {
    Alias(_, { source, range }) {
      const [start = 0, end = 0] = range ?? [];
      found.push({
        message: `"*${source}" repeats another piece of the file. Write it out`,
        pos: [start, end],
      });
    },
  });
  return found;
}

/** The first colour without its quotes. YAML takes a "#" after a space for the start of a remark, and skips the rest. */
function cutByMark(document: Document.Parsed, text: string): { at: number; said: string } | undefined {
  let found: { at: number; said: string } | undefined;
  visit(document, {
    Pair(_, { key }) {
      if (!isScalar(key)) return undefined;
      const [, colour] = /^ *:[ \t]+(#[\da-f]{6})\b/i.exec(text.slice(endOf(key), endOf(key) + 80)) ?? [];
      if (colour === undefined) return undefined;
      const said = `A "#" after a space starts a remark, so "${key.value}" has no value here. Put it in quotes, as in "${colour.toLowerCase()}".`;
      found = { at: startOf(key), said };
      return visit.BREAK;
    },
  });
  return found;
}

/**
 * The first words in braces that have no value. A comma ends a value there. So words that hold one break in two, and so
 * does a number: `{ name: Rome, the city }` or `{ radius: 1,5 }`.
 */
function cutByComma(document: Document.Parsed, text: string): { at: number; said: string } | undefined {
  let found: { at: number; said: string } | undefined;
  visit(document, {
    Map(_, { flow, items }) {
      const bare = items.findIndex(({ key, value }) => value === null && isScalar(key));
      if (!flow || bare < 0) return undefined;
      const [before, word] = [items[bare - 1]?.value, items[bare]?.key];
      const after = items.findIndex(({ value }, at) => at > bare && value !== null);
      const last = items[(after < 0 ? items.length : after) - 1]?.key;
      const [at, end] = [startOf(word), endOf(last)];
      const words = isScalar(before) ? `${before.value}${text.slice(endOf(before), end)}` : undefined;
      found = { at, said: aboutComma(text.slice(at, endOf(word)), words) };
      return visit.BREAK;
    },
  });
  return found;
}

function aboutComma(bare: string, words: string | undefined): string {
  if (words === undefined) return `"${bare}" has no value here. Give it a colon, a space and a value.`;
  const [number] = /^-?\d[\d.]*(?:,\d+)+/.exec(words) ?? [];
  if (number !== undefined) {
    const meant = numberMeant(number, '', () => true);
    return `In braces, a comma ends a value, so "${number}" is cut in two. ${meant}`;
  }
  return `In braces, a comma ends a value, and "${bare}" has none. Put words that hold a comma in quotes, as in ${shown(words.replace(/[“”„]/g, ''))}. If it is a field, give it a colon and a value.`;
}

/** Where a value stands in its file: at the name of its field, or at its place in a list. */
function positionOf(path: Path, { contents }: Document.Parsed): number {
  let held: unknown = contents;
  let position = startOf(held);
  for (const step of path) {
    const field = isMap(held) ? held.items.find(({ key }) => isScalar(key) && key.value === step) : undefined;
    const item = isSeq(held) ? held.items.find((item, at) => at === step || isWord(item, step)) : undefined;
    if (field === undefined && item === undefined) break;
    position = startOf(field?.key ?? item);
    held = field?.value ?? item;
  }
  return position;
}

/** Whether a word of a list is the one that is meant. A number in a path is always a place, and never what stands there. */
function isWord(item: unknown, step: string | number): boolean {
  return typeof step === 'string' && isScalar(item) && item.value === step;
}

function startOf(node: unknown): number {
  return (isNode(node) && node.range?.[0]) || 0;
}

function endOf(node: unknown): number {
  return (isNode(node) && node.range?.[1]) || 0;
}

/** The slips that happen most, as the reader of YAML words them and in plain words. */
const SLIPS: readonly [RegExp, string][] = [
  [
    /^Nested mappings|^Implicit keys/,
    'Two fields run together here. Start each on a line of its own, in the same column, with a space after its colon. Put words that hold a colon in quotes.',
  ],
  [
    /same column$/,
    'This line starts in the wrong column. The fields of a record all start in the same column, and so do the items of a list.',
  ],
  [
    /followed by map values$/,
    'This is no field. Write its name, a colon, a space and its value, as in "rank: 50".',
  ],
  [
    /^A block sequence/,
    'An item of this list lacks its hyphen, or the space after it. Look here and on the line above.',
  ],
  [
    /end with a [\]}]$/,
    'The brackets do not match. Look for one that is never closed, or closed by the wrong sort, here and above.',
  ],
  [/^Unexpected flow-(?:map|seq)-end/, 'This line closes a bracket that was never opened.'],
  [
    /^Missing , |^Block collections are not/,
    'A comma is missing in these brackets. One stands between every two values, and no value starts with a hyphen.',
  ],
  [/^Unexpected , /, 'There is a comma too many in these brackets.'],
  [
    /at node end$/,
    'A value ends on this line, and more stands after it. Put a comma between two values in brackets, and quotes round words that hold a bracket or a quotation mark.',
  ],
  [
    /^Unexpected block-seq-ind/,
    'A list starts on the line after the name of its field, with a hyphen and a space before each item.',
  ],
  [
    /cannot start with|^Block scalar header|^Unresolved tag/,
    'These words start with a character that has a meaning of its own here. Put them in quotes.',
  ],
  [/^With stringKeys/, 'The name of a field is a word or a few, and not a list or a record.'],
  [/^Missing closing/, 'A quotation mark is opened before this line and never closed.'],
  [/must be unique$/, 'This field is given twice in one record. Keep one of the two.'],
  [/^Tabs/, 'This line starts with a tab. Use spaces.'],
];

function inPlainWords(message: string): string {
  const known = SLIPS.find(([slip]) => slip.test(message));
  return known ? known[1] : `This cannot be read. ${message}.`;
}
