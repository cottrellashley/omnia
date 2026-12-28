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
import { allOf, CODE, lineOf, quotedText, syntaxOf } from './syntax.ts';

/**
 * The folders that hold no number of our own world. The contract is not among them: it says how long a day is, and it
 * holds the calendar.
 */
const WORLDLESS = ['engine', 'cook', 'kit'];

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
      (path) => isIn(WORLDLESS, path) && (CODE.test(path) || TEXT.test(path)),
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
        : `${count(files.length, 'file')} in ${namesOf(WORLDLESS, 'and')}, for ${count(list.length, 'number')}`;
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

function numbersInWords(words: string, firstLine: number): Written[] {
  return words.split('\n').flatMap((line, at) =>
    [...line.matchAll(/(?<![\w.])(?:\d[\d_]*\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)].map(([number]) => ({
      value: Number(number.replaceAll('_', '')),
      line: firstLine + at,
    })),
  );
}

/** A comment in a shader is not code. The lines stay where they were. */
function withoutComments(path: string, text: string): string {
  if (!path.endsWith('.wgsl')) return text;
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    .replace(/\/\/.*/g, '');
}
