import { execFile, execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { openRepository, type Repository } from '../../tools/verify/repository.ts';
import { A_TEST } from '../../tools/verify/test-files.ts';

/** This repository, as it stands. */
export const here = openRepository(realpathSync(resolve(import.meta.dirname, '../..')));

/** A repository made up in memory, with nothing in it but these files. */
export function holding(files: Readonly<Record<string, string>>): Repository {
  return {
    root: '/made-up',
    files: Object.keys(files).sort(),
    text(path) {
      const text = files[path];
      if (text === undefined) throw new Error(`The test holds no ${path}.`);
      return text;
    },
  };
}

/** A file of this repository, with one passage changed. */
export function changed(path: string, passage: string | RegExp, planted: string): Record<string, string> {
  const pieces = here.text(path).split(passage);
  if (pieces.length !== 2) throw new Error(`${path} should say "${passage}" once.`);
  return { [path]: pieces.join(planted) };
}

/** What stands in a copy for a file of tests. The real ones would make copies of their own, without end. */
const A_TEST_THAT_PASSES =
  "import { test } from 'vitest';\n\ntest('stands in for the real tests', () => {});\n";

/** All the pages in one. A file of tests that no page names is left out of the copies, because each of them takes time. */
const PAGES = here.files
  .filter((path) => path.endsWith('.md'))
  .map((path) => here.text(path))
  .join('\n');

/** What a command answered: whether it was content, and all that it said. */
export interface Answer {
  readonly passed: boolean;
  readonly said: string;
}

/** What one check of the one command said: its line, and each fault under that. */
export interface Told {
  readonly failed: boolean;
  readonly said: string;
}

/** Runs the one command, or one share of it, on a copy of this repository. Gives what each check said, by its name. */
export async function verifyWith(
  planted: Readonly<Record<string, string>>,
  share?: string,
): Promise<Answer & { readonly told: ReadonlyMap<string, Told> }> {
  const answer = await inACopy(planted, (copy) => npmRun(copy, 'verify', ...(share ? [share] : [])));
  const lines = [...answer.said.matchAll(/^(ok {2}|FAIL) {2}(\S+(?: \S+)*)/gm)];
  const told = lines.map(([, how, name = ''], at): [string, Told] => {
    const said = answer.said.slice(lines[at]?.index, lines[at + 1]?.index);
    return [name, { failed: how === 'FAIL', said }];
  });
  return { ...answer, told: new Map(told) };
}

/** Does some work in a copy of this repository, with some files added to it or changed. */
export async function inACopy<Result>(
  planted: Readonly<Record<string, string>>,
  work: (copy: string) => Promise<Result>,
): Promise<Result> {
  const copy = mkdtempSync(join(realpathSync(tmpdir()), 'omnia-copy-'));
  try {
    for (const path of here.files) {
      if (!A_TEST.test(path)) cpSync(join(here.root, path), join(copy, path));
      else if (PAGES.includes(basename(path))) write(copy, path, A_TEST_THAT_PASSES);
    }
    for (const [path, text] of Object.entries(planted)) write(copy, path, text);
    symlinkSync(join(here.root, 'node_modules'), join(copy, 'node_modules'), 'junction');
    execFileSync('git', ['init', '--quiet'], { cwd: copy, env: ownSettings() });
    return await work(copy);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

function write(folder: string, path: string, text: string): void {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), text);
}

/** Runs one of the commands of `package.json` in a folder. */
export function npmRun(folder: string, ...command: string[]): Promise<Answer> {
  return new Promise((resolve) => {
    execFile(
      'npm',
      ['run', '--silent', ...command],
      { cwd: folder, env: ownSettings(), shell: process.platform === 'win32' },
      (error, out, wrong) => resolve({ passed: error === null, said: out + wrong }),
    );
  });
}

/** Without what npm, git and the test runner say about the run that this one is inside. */
function ownSettings(): NodeJS.ProcessEnv {
  const inherited = /^(?:npm_|GIT_|VITEST|NODE_ENV$|TEST$)/;
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !inherited.test(name)));
}
