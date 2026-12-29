import { execFileSync } from 'node:child_process';
import { isLeftToMain } from './left-to-main.ts';
import { openRepository } from './repository.ts';

/**
 * Tells a machine of GitHub whether its share is left to `main`, as in `node tools/verify/touched.ts visits`. It answers
 * `left=yes` or `left=no`, in the way that the next steps can ask for. It runs before anything is installed.
 */
const share = process.argv[2] ?? '';
const isLeft =
  process.env['GITHUB_EVENT_NAME'] === 'pull_request' &&
  isLeftToMain(share, changedFiles(), openRepository(process.cwd()));
console.log(`left=${isLeft ? 'yes' : 'no'}`);
console.error(
  isLeft
    ? `The share "${share}" is left to main. This pull request changes nothing that it is there for (tools/verify/left-to-main.ts).`
    : `The share "${share}" is done here.`,
);

/** The files that a pull request changes. GitHub checks the commit that joins it with `main`, whose first parent is `main`. */
function changedFiles(): string[] {
  const told = execFileSync('git', ['diff', '--name-only', '-z', 'HEAD^1', 'HEAD'], { encoding: 'utf8' });
  return told.split('\0').filter((path) => path !== '');
}
