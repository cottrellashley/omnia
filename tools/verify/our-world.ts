import {
  isBigIntLiteral,
  isBinaryExpression,
  isNumericLiteral,
  isParenthesizedExpression,
  type Node,
  SyntaxKind,
} from 'typescript/ast';
import { type Check, count } from './check.ts';
import { isIn, namesOf } from './repository.ts';
import { allOf, CODE, lineOf, quotedText, syntaxOf, withoutComments } from './syntax.ts';

/** The folders that hold no number of our own world. */
const WORLDLESS = ['engine', 'cook', 'contract', 'kit'];

/** The one folder among them that does. It says how long a day is, and it holds the calendar. */
const CALENDAR = 'contract/time/';

const LIST = 'tools/verify/our-world.json';
const TEXT = /\.(?:wgsl|json|ya?ml)$/;

/** A number of our own world, as the list holds it: a range, and the units that it may be written in. */
export interface OurNumber {
  readonly what: string;
  readonly between: readonly [number, number];
  readonly in: Readonly<Record<string, number>>;
}

/** No number of our own world stands in the code, such as the radius of the Earth or the length of its year. */
export const ourWorld: Check = {
  name: 'our world',
  run(repository) {
    const list: OurNumber[] = JSON.parse(repository.text(LIST));
    const files = repository.files.filter(
      (path) => isIn(WORLDLESS, path) && !path.startsWith(CALENDAR) && (CODE.test(path) || TEXT.test(path)),
    );
    const faults: string[] = [];
    for (const path of files) {
      const told = new Set<number>();
      for (const { value, line } of numbersIn(path, repository.text(path))) {
        const known = whatIs(value, list);
        // One line often holds a sum and its parts, such as 365 * 24 * 60. The whole of it is told once.
        if (known === undefined || told.has(line)) continue;
        told.add(line);
        faults.push(
          `${path}:${line} holds ${value}, ${known}. The engine runs any world, and not only ours. ` +
            'Read the number from the release or from a recipe.',
        );
      }
    }
    const said =
      files.length === 0
        ? `nothing to scan yet: no code in ${namesOf(WORLDLESS, 'or')}`
        : `${count(files.length, 'file')} in ${namesOf(WORLDLESS, 'and')} but not in ${CALENDAR}, for ${count(list.length, 'number')}`;
    return { said, faults };
  },
};

/** Says what a number is, if it is on the list: "the radius of the Earth in m". */
export function whatIs(value: number, list: readonly OurNumber[]): string | undefined {
  for (const { what, between, in: units } of list) {
    for (const [unit, size] of Object.entries(units)) {
      const [least, most] = between;
      const nearly = 1e-9 * Math.abs(value);
      if (value >= least * size - nearly && value <= most * size + nearly) return `${what} in ${unit}`;
    }
  }
  return undefined;
}

interface Written {
  readonly value: number;
  readonly line: number;
}

/** Every number in a file, and every number that its code works out from numbers alone, such as `24 * 60 * 60`. */
export function numbersIn(path: string, text: string): Written[] {
  if (!CODE.test(path)) return numbersInWords(withoutComments(path, text), 1);
  const file = syntaxOf(path, text);
  return [...allOf(file)].flatMap((node) => {
    const value = workedOut(node);
    if (value !== undefined) return [{ value, line: lineOf(file, node) }];
    // A shader may be written inside quotes.
    const quoted = quotedText(node);
    return quoted === undefined ? [] : numbersInWords(quoted, lineOf(file, node));
  });
}

function workedOut(node: Node): number | undefined {
  if (isNumericLiteral(node)) return Number(node.text);
  if (isBigIntLiteral(node)) return Number(BigInt(node.text.replace(/n$/, '')));
  if (isParenthesizedExpression(node)) return workedOut(node.expression);
  if (!isBinaryExpression(node)) return undefined;
  const [left, right] = [workedOut(node.left), workedOut(node.right)];
  if (left === undefined || right === undefined) return undefined;
  switch (node.operatorToken.kind) {
    case SyntaxKind.AsteriskToken:
      return left * right;
    case SyntaxKind.SlashToken:
      return left / right;
    case SyntaxKind.PlusToken:
      return left + right;
    case SyntaxKind.MinusToken:
      return left - right;
    case SyntaxKind.AsteriskAsteriskToken:
      return left ** right;
    default:
      return undefined;
  }
}

const NUMBER = String.raw`(?:\d[\d_]*\.?\d*|\.\d+)(?:e[+-]?\d+)?`;
/**
 * One number, or several that are multiplied. In a shader a letter may follow each, as in `24.0f * 60.0f`. A colour such
 * as `#365f91` holds none.
 */
const PRODUCT = new RegExp(String.raw`(?<![\w.#])${NUMBER}(?:[fhiu]?\s*\*\s*${NUMBER})*`, 'gi');

function numbersInWords(words: string, firstLine: number): Written[] {
  const found: Written[] = [];
  for (const [at, line] of words.split('\n').entries()) {
    for (const [product] of line.matchAll(PRODUCT)) {
      let whole = 1;
      for (const factor of product.split('*')) {
        const value = Number.parseFloat(factor.replaceAll('_', ''));
        whole *= value;
        for (const number of new Set([value, whole])) found.push({ value: number, line: firstLine + at });
      }
    }
  }
  return found;
}
