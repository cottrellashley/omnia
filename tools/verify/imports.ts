import {
  type CallExpression,
  isArrayLiteralExpression,
  isCallExpression,
  isExportDeclaration,
  isExternalModuleReference,
  isImportDeclaration,
  isImportTypeNode,
  isLiteralTypeNode,
  isNewExpression,
  isNoSubstitutionTemplateLiteral,
  isStringLiteral,
  type NewExpression,
  type Node,
} from 'typescript/ast';
import { allOf, lineOf, syntaxOf } from './syntax.ts';

/** One place where a file brings in another. */
export interface Import {
  /** What it names, as it is written. Undefined where the program works the name out while it runs. */
  readonly names: string | undefined;
  readonly line: number;
  /** Whether it is only the address that a new worker starts from, and brings no code into the file. */
  readonly startsWorker?: boolean;
}

/** The calls that bring in a file, each with the words that stand before its bracket. */
const LOADERS = new Set([
  'import',
  'import.meta.glob',
  'import.meta.resolve',
  'importScripts',
  'new SharedWorker',
  'new URL',
  'new Worker',
  'require',
  'require.resolve',
]);

/** Every import in a file of code: written as a statement, as a type, or as a call. */
export function importsIn(path: string, text: string): Import[] {
  const file = syntaxOf(path, text);
  const imports: Import[] = file.referencedFiles.map(({ fileName, pos }) => ({
    names: fileName.startsWith('.') ? fileName : `./${fileName}`,
    line: file.getLineAndCharacterOfPosition(pos).line + 1,
  }));
  for (const node of allOf(file)) {
    for (const named of namedBy(node)) {
      const startsWorker = isNewExpression(node.parent) && node.parent.expression.getText() === 'Worker';
      imports.push({ names: plainText(named), line: lineOf(file, node), startsWorker });
    }
  }
  return imports;
}

function namedBy(node: Node): readonly Node[] {
  if (isImportDeclaration(node)) return [node.moduleSpecifier];
  if (isExportDeclaration(node)) return node.moduleSpecifier ? [node.moduleSpecifier] : [];
  if (isExternalModuleReference(node)) return [node.expression];
  if (isImportTypeNode(node))
    return [isLiteralTypeNode(node.argument) ? node.argument.literal : node.argument];
  if (isCallExpression(node)) return loadedBy(node, node.expression.getText());
  if (isNewExpression(node)) return loadedBy(node, `new ${node.expression.getText()}`);
  return [];
}

function loadedBy(call: CallExpression | NewExpression, name: string): readonly Node[] {
  const [first, second] = call.arguments ?? [];
  if (!LOADERS.has(name) || first === undefined) return [];
  // An address is a file of ours only when it is counted from the file that holds it.
  if (name === 'new URL') return second?.getText() === 'import.meta.url' ? [first] : [];
  // A worker is given an address, which is read in its own place.
  if (name.endsWith('Worker')) return isPlain(first) ? [first] : [];
  if (name === 'importScripts') return call.arguments ?? [];
  return isArrayLiteralExpression(first) ? first.elements : [first];
}

function isPlain(node: Node): boolean {
  return plainText(node) !== undefined;
}

function plainText(node: Node): string | undefined {
  return isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node) ? node.text : undefined;
}

/**
 * Every path in a file that is not code, such as a recipe, a page of HTML or a shader. A path may be counted from the
 * file, or from the top of the repository, where it starts with one of `folders`.
 */
export function pathsIn(text: string, folders: readonly string[]): Import[] {
  const path = new RegExp(String.raw`(?<![\w@.:/-])(?:\.{1,2}/|/?(?:${folders.join('|')})/)[\w./@-]*\w`, 'g');
  return text
    .split('\n')
    .flatMap((line, at) => [...line.matchAll(path)].map(([names]) => ({ names, line: at + 1 })));
}
