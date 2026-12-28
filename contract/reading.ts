import { numberMeant } from './as-meant.ts';
import { shown } from './checked.ts';
import { perhaps } from './nearest.ts';

/** The way to a value inside a record: names of fields, and in a list a place, or the very word that stands there. */
export type Path = readonly (string | number)[];

/** What is wrong with a value, in plain words, and where the value stands. */
export interface Fault {
  readonly path: Path;
  readonly said: string;
}

/** A sound value, or everything that is wrong with what was given. */
export type Reading<Value> =
  | { readonly value: Value; readonly faults?: undefined }
  | { readonly value?: undefined; readonly faults: readonly Fault[] };

/** Something that was given, with the way to it and what a message calls it. */
export interface Given {
  readonly value: unknown;
  readonly path: Path;
  readonly called: string;
}

/** Turns what was given into a sound value, or refuses it. */
export type Reader<Value> = (given: Given) => Value;

/**
 * Stops the reading of a value. It never leaves this file, so it is no `Error`: that would note down each time how the
 * program came here, and a large recipe can hold a hundred thousand faults.
 */
class Refusal {
  readonly faults: readonly Fault[];

  constructor(faults: readonly Fault[]) {
    this.faults = faults;
  }
}

export function read<Value>(reader: Reader<Value>, value: unknown): Reading<Value> {
  try {
    return { value: reader({ value, path: [], called: 'What was given' }) };
  } catch (error) {
    if (error instanceof Refusal) return { faults: error.faults };
    throw error;
  }
}

/** Refuses a value, and says what to give instead. */
export function refuse(given: Given, advice: string): never {
  return say(given, `${given.called} is ${shown(given.value)}. ${advice}`);
}

/** Refuses a value in words of its own. */
export function say({ path }: Given, said: string): never {
  throw new Refusal([{ path, said }]);
}

/** Does every one of some readings, so that one fault does not hide the next. */
function every<Value>(readings: readonly (() => Value)[]): Value[] {
  const faults: Fault[] = [];
  const values: Value[] = [];
  for (const reading of readings) {
    try {
      values.push(reading());
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      for (const fault of error.faults) faults.push(fault);
    }
  }
  if (faults.length > 0) throw new Refusal(faults);
  return values;
}

/** One field of a record. A field left empty counts as missing. */
export function under({ value, path }: Given, field: string): Given {
  const held = (value as Record<string, unknown>)[field] ?? undefined;
  return { value: held, path: [...path, field], called: `"${field}"` };
}

/** Something further inside what was given, so that a fault can be told where it stands. */
export function inside(given: Given, ...steps: Path): Given {
  return { ...given, path: [...given.path, ...steps] };
}

/** Reads a value, and then takes a step with it that may still refuse it. */
export function andThen<Value, Next>(
  reader: Reader<Value>,
  step: (value: Value, given: Given) => Next,
): Reader<Next> {
  return (given) => step(reader(given), given);
}

export function optional<Value>(reader: Reader<Value>): Reader<Value | undefined>;
export function optional<Value>(reader: Reader<Value>, otherwise: Value): Reader<Value>;
export function optional<Value>(reader: Reader<Value>, otherwise?: Value): Reader<Value | undefined> {
  return (given) => (given.value === undefined ? otherwise : reader(given));
}

/** A reader for each field. A field of two words, such as `dayZero`, is written "day zero" in a recipe. */
export type Fields<Value> = {
  readonly [Name in keyof Value]-?: Reader<Value[Name]> | OtherField<Value[Name]>;
};

/** A field that a recipe calls by another name. */
interface OtherField<Value> {
  readonly field: string;
  readonly reader: Reader<Value>;
}

/** Reads a record, field by field. A field that it does not know is refused. */
export function record<Value extends object>(fields: Fields<Value>): Reader<Value> {
  const readers = Object.entries<Reader<unknown> | OtherField<unknown>>(fields).map(([name, reader]) => {
    if (typeof reader === 'object') return { name, ...reader };
    return { name, field: name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`), reader };
  });
  const known = readers.map(({ field }) => field);
  return (given) => {
    const { value } = given;
    if (!isRecord(value)) return refuse(given, `Give a record with ${inList(known, 'and')}.`);
    const strange = Object.keys(value).filter((field) => !known.includes(field));
    const entries = every([
      ...strange.map(
        (field) => () =>
          say(
            under(given, field),
            `There is no "${field}" here. The fields are ${inList(known, 'and')}.${perhaps(field, known)}`,
          ),
      ),
      ...readers.map(
        ({ name, reader, field }) =>
          () =>
            [name, reader(under(given, field))] as const,
      ),
    ]);
    return Object.fromEntries(entries.filter(([, held]) => held !== undefined)) as Value;
  };
}

/** Reads one of several forms. Each is known by a field that the others do not have. */
export function oneForm<Value>(forms: Readonly<Record<string, Reader<Value>>>): Reader<Value> {
  return (given) => {
    const { value } = given;
    const [, reader] =
      Object.entries(forms).find(([field]) => isRecord(value) && Object.hasOwn(value, field)) ?? [];
    return reader ? reader(given) : refuse(given, `Give a record with ${inList(Object.keys(forms), 'or')}.`);
  };
}

export function list<Value>(item: Reader<Value>, least = 1): Reader<readonly Value[]> {
  return (given) => {
    const { value, path, called } = given;
    if (!Array.isArray(value) || value.length < least) {
      const alone = isRecord(value)
        ? ' Here stands one with no list round it. Start it with a hyphen and a space, or put square brackets round it.'
        : '';
      return refuse(given, `${least > 0 ? `Give a list of ${least} or more.` : 'Give a list.'}${alone}`);
    }
    const ofList = called.replace(/^Number/, 'number');
    return every(
      value.map((held, at) => () => {
        return item({
          value: held ?? undefined,
          path: [...path, at],
          called: `Number ${at + 1} of ${ofList}`,
        });
      }),
    );
  };
}

/** Where in a list an entry stands for the second time, or -1 where each stands there once. */
export function repeatIn(entries: readonly string[]): number {
  return entries.findIndex((entry, at) => entries.indexOf(entry) < at);
}

/** Reads a list in which each entry has a name of its own. */
export function eachNamed<Entry extends { readonly name: string }>(
  item: Reader<Entry>,
  least?: number,
): Reader<readonly Entry[]> {
  return andThen(list(item, least), (entries, given) => {
    const names = entries.map((entry) => entry.name);
    const twice = repeatIn(names);
    if (twice < 0) return entries;
    return say(
      inside(given, twice, 'name'),
      `The name "${names[twice]}" is taken in this list. Give another.`,
    );
  });
}

/**
 * Reads a list whose order says nothing. It comes out in the order of its words, so that the same entries never make two
 * different lists. Each of them stands in it once.
 */
export function inAnyOrder<Entry>(
  item: Reader<Entry>,
  wordsOf: (entry: Entry) => string,
): Reader<readonly Entry[]> {
  return andThen(list(item, 0), (entries, given) => {
    const twice = repeatIn(entries.map(wordsOf));
    if (twice < 0) return entries.toSorted((a, b) => (wordsOf(a) < wordsOf(b) ? -1 : 1));
    return say(inside(given, twice), `${shown(entries[twice])} is given twice here. Keep one of the two.`);
  });
}

/** Reads a number that keeps to a rule. The rule is given in words too, for whoever breaks it. */
export function number(words: string, keeps: (value: number) => boolean): Reader<number> {
  return (given) => {
    const { value } = given;
    if (typeof value !== 'number' || !Number.isFinite(value) || !keeps(value)) {
      const meant = numberMeant(value, words, keeps);
      return refuse(given, `Give ${words}.${meant === undefined ? '' : ` ${meant}`}`);
    }
    // There is one zero, so that -0 and 0 are never two different things.
    return value + 0;
  };
}

/** Reads words that keep to a pattern. */
export function words(advice: string, pattern: RegExp): Reader<string> {
  return (given) => {
    const { value } = given;
    if (typeof value === 'number')
      return refuse(given, `Give ${advice}. Put it in quotes, as in "${value}".`);
    // Letters that look the same are made the same, however they were typed.
    const held = typeof value === 'string' ? value.trim().normalize() : '';
    if (pattern.test(held)) return held;
    const small = held.toLowerCase();
    return refuse(
      given,
      `Give ${advice}.${pattern.test(small) ? ` Write it in small letters: "${small}".` : ''}`,
    );
  };
}

export const text = words('some words', /./);

/** The name of something that is no record of its own, such as a plate, a look or a material. */
export const name = words(
  'a name, in letters, digits, spaces, dots and hyphens',
  /^[\p{L}\p{N}](?:[\p{L}\p{M}\p{N} ._-]*[\p{L}\p{M}\p{N}])?$/u,
);

export function oneOf<Choice extends string>(...choices: readonly Choice[]): Reader<Choice> {
  return (given) =>
    choices.find((choice) => choice === given.value) ??
    refuse(given, `Give one of these: ${choices.join(', ')}.${perhaps(given.value, choices)}`);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The names of some fields, in a sentence: "a", "b" and "c". */
export function inList(fields: readonly string[], word: 'and' | 'or'): string {
  const quoted = fields.map((field) => `"${field}"`);
  const last = quoted.pop() ?? '';
  return quoted.length > 0 ? `${quoted.join(', ')} ${word} ${last}` : last;
}
