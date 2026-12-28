import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  isBinaryExpression,
  isFunctionDeclaration,
  isIdentifier,
  isImportDeclaration,
  isPropertyAccessExpression,
  type SourceFile,
  SyntaxKind,
} from 'typescript/ast';
import { expect, test } from 'vitest';
import { allOf, lineOf, syntaxOf } from '../../tools/verify/syntax.ts';

/*
 * A page is named by the hash of what it holds, so one bit that differs between two machines gives it two names. Every
 * machine rounds these alike, and may round the others as it likes. So the cook, and all that it leans on in the
 * contract, uses no other. `imul` rounds nothing: it multiplies whole numbers, and keeps the last 32 bits.
 */
const ALIKE = ['LN2', 'PI', 'abs', 'ceil', 'floor', 'imul', 'max', 'min', 'round', 'sign', 'sqrt', 'trunc'];

const ROOT = resolve(import.meta.dirname, '../..');

/** These only choose the words of a message, and no page holds them. */
const FOR_WORDS = ['contract/fit/counts.ts'];

/** Some files, and all that they import from this repository, by their ways from its root. */
function reachedFrom(...paths: string[]): string[] {
  const reached = new Set(paths);
  for (const path of reached) {
    if (!path.endsWith('.ts')) continue;
    const file = syntaxOf(path, readFileSync(join(ROOT, path), 'utf8'));
    for (const node of file.statements) {
      if (!isImportDeclaration(node)) continue;
      const from = node.moduleSpecifier.getText(file).slice(1, -1);
      if (from.startsWith('.')) reached.add(join(dirname(path), from));
    }
  }
  return [...reached];
}

/** The code of some files, without the functions that nothing in them calls. Those are for the brain or for the page. */
function calledIn(files: readonly SourceFile[]) {
  const names = files.flatMap((file) => [...allOf(file)]).filter(isIdentifier);
  const named = Map.groupBy(names, ({ text }) => text);
  return files.flatMap((file) => {
    const called = [...file.statements].filter((node) => {
      return !(isFunctionDeclaration(node) && node.name && named.get(node.name.text)?.length === 1);
    });
    return called.flatMap((statement) => [...allOf(statement)].map((node) => ({ file, node })));
  });
}

test('the cook uses only the sums that every machine rounds alike', () => {
  // Each thread of the crew begins with a file of its own.
  const files = reachedFrom('cook/cook.ts', 'cook/check.ts', 'cook/work/hand.ts');
  expect(files).toContain('contract/tiles.ts');
  expect(files).toContain('cook/globe/grid.ts');
  const code = files
    .filter((path) => path.endsWith('.ts') && !FOR_WORDS.includes(path))
    .map((path) => syntaxOf(path, readFileSync(join(ROOT, path), 'utf8')));
  const others = calledIn(code).flatMap(({ file, node }) => {
    const where = `${file.fileName.slice(1)}:${lineOf(file, node)}`;
    if (isPropertyAccessExpression(node) && node.expression.getText(file) === 'Math') {
      const name = node.name.getText(file);
      return ALIKE.includes(name) ? [] : [`${where} uses Math.${name}`];
    }
    if (isBinaryExpression(node) && node.operatorToken.kind === SyntaxKind.AsteriskAsteriskToken) {
      const [base, power] = [node.left.getText(file), node.right.getText(file)];
      // Whole numbers of any size are exact, and so are a square and a power of two.
      const isExact = base === '2' || power === '2' || /BigInt|n$/.test(base);
      return isExact ? [] : [`${where} raises ${base} to the power of ${power}`];
    }
    return [];
  });
  expect(others).toEqual([]);
});

test('every power of two that a number can hold is exact on this machine', () => {
  let doubled = 1;
  for (let power = 0; power < 1024; power += 1) {
    expect(2 ** power).toBe(doubled);
    doubled *= 2;
  }
  expect(doubled).toBe(Number.POSITIVE_INFINITY);
});
