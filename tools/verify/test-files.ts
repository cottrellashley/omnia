import { posix } from 'node:path';
import { isImportDeclaration } from 'typescript/ast';
import { importsIn } from './imports.ts';
import type { Repository } from './repository.ts';
import { CODE, quotedText, syntaxOf } from './syntax.ts';

/** A file of tests, by its name. Vitest looks for no other. */
export const A_TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

/** How the name of a file of tests ends when they draw on a software chip. */
export const ON_CHIP = '.chip.test.ts';

/** How it ends when they need no chip and time something. */
export const TIMED = 'speed.test.ts';

/** The files of tests: those that draw on a software chip, or those that need none. */
export function filesOfTests(files: readonly string[], onChip: boolean): readonly string[] {
  return files.filter((path) => A_TEST.test(path) && path.endsWith(ON_CHIP) === onChip);
}

/** Every file whose tests would never run under its name, or would run among the wrong ones. */
export function misnamed(repository: Repository): string[] {
  return repository.files.flatMap((path) => {
    if (!CODE.test(path) || !holdsTests(path, repository.text(path))) return [];
    const draws = importsIn(path, repository.text(path)).some(({ names = '' }) =>
      posix.join(posix.dirname(path), names).startsWith('tools/browser/'),
    );
    if (draws ? path.endsWith(ON_CHIP) : A_TEST.test(path)) return [];
    const [ending = ''] = /(?:[._-](?:chip|specs?|tests?))*\.\w+$/.exec(path) ?? [];
    const right = path.slice(0, -ending.length) + (draws || ending.includes('chip') ? ON_CHIP : '.test.ts');
    const wrong = draws
      ? 'opens the browser, and by its name it is not among the tests that draw'
      : 'holds tests, and under that name they never run';
    return [`${path} ${wrong}. Call it ${right}.`];
  });
}

/** Whether a file takes from Vitest what makes a test. One that takes only `expect` or `vi` helps other files. */
function holdsTests(path: string, text: string): boolean {
  return syntaxOf(path, text).statements.some(
    (statement) =>
      isImportDeclaration(statement) &&
      quotedText(statement.moduleSpecifier) === 'vitest' &&
      /\b(?:describe|it|suite|test)\b|\*/.test(statement.importClause?.getText() ?? ''),
  );
}
