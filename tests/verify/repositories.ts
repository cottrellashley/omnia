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

/** What stands in a copy for a file of tests. The real ones would make copies of their own, without end. */
const A_TEST_THAT_PASSES =
  "import { test } from 'vitest';\n\ntest('stands in for the real tests', () => {});\n";

/** All the pages in one. A file of tests that no page names is left out of the copies, because each of them takes time. */
const PAGES = here.files
  .filter((path) => path.endsWith('.md'))
  .map((path) => here.text(path))
  .join('\n');

export interface Answer {
  readonly passed: boolean;
  /** The checks whose line said FAIL. */
  readonly failed: readonly string[];
  readonly said: string;
}

/** Runs the one command on a copy of this repository, with some files added to it or changed. */
export async function verifyWith(planted: Readonly<Record<string, string>>): Promise<Answer> {
  const copy = mkdtempSync(join(realpathSync(tmpdir()), 'omnia-copy-'));
  try {
    for (const path of here.files) {
      if (!A_TEST.test(path)) cpSync(join(here.root, path), join(copy, path));
      else if (PAGES.includes(basename(path))) write(copy, path, A_TEST_THAT_PASSES);
    }
    for (const [path, text] of Object.entries(planted)) write(copy, path, text);
    symlinkSync(join(here.root, 'node_modules'), join(copy, 'node_modules'), 'junction');
    execFileSync('git', ['init', '--quiet'], { cwd: copy, env: ownSettings() });
    return await verify(copy);
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

function write(folder: string, path: string, text: string): void {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  writeFileSync(join(folder, path), text);
}

function verify(folder: string): Promise<Answer> {
  return new Promise((resolve) => {
    execFile(
      'npm',
      ['run', '--silent', 'verify'],
      { cwd: folder, env: ownSettings(), shell: process.platform === 'win32' },
      (error, out, wrong) => {
        const said = out + wrong;
        const failed = [...said.matchAll(/^FAIL {2}(\S+(?: \S+)*)/gm)].map(([, name = '']) => name);
        resolve({ passed: error === null, failed, said });
      },
    );
  });
}

/** Without what npm, git and the test runner say about the run that this one is inside. */
function ownSettings(): NodeJS.ProcessEnv {
  const inherited = /^(?:npm_|GIT_|VITEST|NODE_ENV$|TEST$)/;
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !inherited.test(name)));
}
