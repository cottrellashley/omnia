import type { Path } from './reading.ts';
import type { LineFault, Recipe } from './recipes.ts';

/*
 * Recipes that a program has written, such as the ground of a whole town. A file of them is one list of records in JSON,
 * in the very forms that people write in YAML. It is read all at once by what the machine has built in, and only a file
 * with something wrong in it is gone over again, to say where.
 */

/** Reads a file of JSON, which holds a list of recipes. */
export function readRecords(text: string): { recipes: Recipe[]; faults: LineFault[] } {
  const places = new Places(text);
  if (/^\s*$/.test(text)) return { recipes: [], faults: [] };
  const slip = slipIn(text);
  if (slip) return { recipes: [], faults: [{ line: places.lineAt(slip.at), said: slip.said }] };
  const given: unknown = JSON.parse(text);
  if (!Array.isArray(given)) {
    const said =
      'A file of JSON holds a list of recipes. Put "[" before the first of them, and "]" after the last.';
    return { recipes: [], faults: [{ line: 1, said }] };
  }
  const recipes = given.map((recipe, at) => ({
    given: recipe,
    lineOf: (path: Path) => places.lineOf([at, ...path]),
    tellOf: (path: Path, said: string) => `${wayTo(at, path, said)}: ${said}`,
  }));
  return { recipes, faults: [] };
}

/** The way to a value, because a program may write a whole town on one line. */
function wayTo(recipe: number, path: Path, said: string): string {
  // Most messages begin with the name of the field that they are about.
  const steps = said.startsWith(`"${path.at(-1)}"`) ? path.slice(0, -1) : path;
  const words = steps.map((step) => (typeof step === 'number' ? `number ${step + 1}` : `"${step}"`));
  return [`Recipe ${recipe + 1}`, ...words].join(', ');
}

/** What is wrong at a place in a text. */
interface Slip {
  readonly at: number;
  readonly said: string;
}

function slipIn(text: string): Slip | undefined {
  try {
    const walk = new Walk(text);
    walk.pastValue();
    walk.pastSpace();
    if (walk.at === text.length) return undefined;
    return {
      at: walk.at,
      said: 'More stands here after the end of the list. Put all the recipes into one list.',
    };
  } catch (slip) {
    if (slip instanceof Slipped) return slip;
    throw slip;
  }
}

class Slipped extends Error implements Slip {
  readonly at: number;
  readonly said: string;

  constructor(at: number, said: string) {
    super(said);
    this.at = at;
    this.said = said;
  }
}

/** An entry of a list or a record: its place or its name, where it begins, and where its value does. */
interface Entry {
  readonly key: string | number;
  readonly at: number;
  readonly value: number;
}

const [QUOTE, COMMA, COLON, SLASH] = [0x22, 0x2c, 0x3a, 0x5c];
const [LIST, LIST_END, RECORD, RECORD_END] = [0x5b, 0x5d, 0x7b, 0x7d];
/** A number, or one of the three words that are values. */
const VALUE = /(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)(?![\w.+-])/y;
const ESCAPED = /\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/y;

/** Goes over a text of JSON, character by character. */
class Walk {
  at: number;
  readonly text: string;

  constructor(text: string, at = 0) {
    this.text = text;
    this.at = at;
  }

  pastSpace(): number {
    for (;;) {
      const code = this.text.charCodeAt(this.at);
      if (code !== 0x20 && code !== 0x0a && code !== 0x0d && code !== 0x09) return code;
      this.at++;
    }
  }

  pastValue(): void {
    const code = this.pastSpace();
    if (code === LIST || code === RECORD) this.pastEntries(code);
    else if (code === QUOTE) this.pastWords();
    else {
      VALUE.lastIndex = this.at;
      if (!VALUE.test(this.text))
        this.slip('This is no value. Give a number, words in double quotes, a list or a record.');
      this.at = VALUE.lastIndex;
    }
  }

  /** Goes over a list or a record. Whoever asks is told of each entry. */
  pastEntries(opening: number, tell?: (entry: Entry) => void): void {
    const [isList, end] = [opening === LIST, opening === LIST ? LIST_END : RECORD_END];
    const names: string[] = [];
    this.at++;
    if (this.pastSpace() === end) {
      this.at++;
      return;
    }
    for (let place = 0; ; place++) {
      const code = this.pastSpace();
      if (code === end || code === COMMA) this.slip('There is a comma too many in these brackets.');
      const at = this.at;
      const key = isList ? place : this.pastName(names);
      this.pastSpace();
      tell?.({ key, at, value: this.at });
      this.pastValue();
      const next = this.pastSpace();
      if (next !== COMMA && next !== end) {
        this.slip(
          'A comma is missing before this, or a bracket is closed by the wrong sort. Look here and above.',
        );
      }
      this.at++;
      if (next === end) return;
    }
  }

  /** Goes past the name of a field and its colon. The same name never stands twice in one record. */
  private pastName(names: string[]): string {
    const at = this.at;
    if (this.text.charCodeAt(at) !== QUOTE) {
      this.slip('The name of a field stands in double quotes, with a colon after it, as in "rank": 50.');
    }
    this.pastWords();
    const name = this.text.slice(at + 1, this.at - 1);
    if (names.includes(name)) {
      this.at = at;
      this.slip('This field is given twice in one record. Keep one of the two.');
    }
    names.push(name);
    if (this.pastSpace() !== COLON) this.slip('A colon is missing after the name of this field.');
    this.at++;
    return name;
  }

  private pastWords(): void {
    const start = this.at++;
    for (;;) {
      const code = this.text.charCodeAt(this.at);
      if (code === QUOTE) break;
      if (code === SLASH) {
        ESCAPED.lastIndex = this.at;
        if (!ESCAPED.test(this.text))
          this.slip('A "\\" means nothing before this letter. Write "\\\\" for the sign itself.');
        this.at = ESCAPED.lastIndex;
      } else if (code >= 0x20) {
        this.at++;
      } else {
        this.at = start;
        this.slip('A quotation mark is opened here and not closed on the same line.');
      }
    }
    this.at++;
  }

  private slip(said: string): never {
    const isOver = this.at >= this.text.length;
    throw new Slipped(
      this.at,
      isOver ? 'The file ends too early. Look for a bracket that is never closed.' : said,
    );
  }
}

/** Where the values of a text stand. Each list and each record is gone over once, however many are looked up in it. */
class Places {
  private readonly text: string;
  private readonly known = new Map<number, ReadonlyMap<string | number, Entry>>();
  private lines: number[] | undefined;

  constructor(text: string) {
    this.text = text;
  }

  /** The line that a value stands on. One that is missing is told on the line of what should hold it. */
  lineOf(path: Path): number {
    const start = new Walk(this.text);
    start.pastSpace();
    let [at, value] = [start.at, start.at];
    for (const step of path) {
      const entry = this.entriesAt(value).get(step) ?? this.wordAt(value, step);
      if (!entry) break;
      ({ at, value } = entry);
    }
    return this.lineAt(at);
  }

  lineAt(position: number): number {
    if (!this.lines) {
      this.lines = [0];
      for (let at = this.text.indexOf('\n'); at >= 0; at = this.text.indexOf('\n', at + 1))
        this.lines.push(at + 1);
    }
    let [low, high] = [0, this.lines.length];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((this.lines[middle] as number) <= position) low = middle;
      else high = middle;
    }
    return low + 1;
  }

  private entriesAt(position: number): ReadonlyMap<string | number, Entry> {
    const known = this.known.get(position);
    if (known) return known;
    const entries = new Map<string | number, Entry>();
    const opening = this.text.charCodeAt(position);
    if (opening === LIST || opening === RECORD) {
      new Walk(this.text, position).pastEntries(opening, (entry) => entries.set(entry.key, entry));
    }
    this.known.set(position, entries);
    return entries;
  }

  /** The entry of a list that is a word, where a path names the word itself. */
  private wordAt(position: number, step: string | number): Entry | undefined {
    if (typeof step !== 'string' || this.text.charCodeAt(position) !== LIST) return undefined;
    const word = JSON.stringify(step);
    return [...this.entriesAt(position).values()].find(({ value }) => this.text.startsWith(word, value));
  }
}
