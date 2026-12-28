import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { GitHub, PullRequest } from './github.ts';
import { joined, keepsOut } from './joined.ts';
import { goBefore, MINUTES_TO_MERGE } from './order.ts';

const MAIN = 'refs/remotes/origin/main';
const TO_JOIN = 'git fetch origin && git merge origin/main';

/** What a pull request waits for, or why it cannot go into `main` as it is. */
export interface Hindrance {
  readonly said: string;
  /** Whether it may be over in a few minutes without anybody doing anything. */
  readonly passes: boolean;
}

/** Why a pull request may not go in yet. Its turn has come if there is nothing. This only reads. */
export function hindranceOf(own: PullRequest, github: GitHub, root: string): Hindrance | undefined {
  if (!own.isOpen) return { said: 'It is closed.', passes: false };
  if (own.isDraft) return { said: 'It is still a draft.', passes: false };
  if (own.into !== 'main') return { said: `It goes into ${own.into}, and not into main.`, passes: false };
  if (own.failed.length > 0) return { said: `These checks failed: ${own.failed.join(', ')}.`, passes: false };

  const branches = ['+refs/heads/main:refs/remotes/origin/main', '+refs/pull/*/head:refs/remotes/pull/*'];
  execFileSync('git', ['fetch', '--quiet', 'origin', ...branches], { cwd: root, stdio: 'inherit' });
  const withMain = joined(root, MAIN, own.commit);
  if ('clashes' in withMain) {
    const said = `It clashes with main in ${withMain.clashes.join(', ')}. Join main first: ${TO_JOIN}`;
    return { said, passes: false };
  }

  const others = github.openInto('main').filter((other) => other !== own.number);
  const before = goBefore(
    own,
    others.map((other) => github.pullRequest(other)),
    new Date(),
    (other) => keepsOut(root, MAIN, own.commit, `refs/remotes/pull/${other.number}`),
  );
  if (before.length > 0) {
    const names = before.map((other) => `${other.number} (${other.title})`).join(', ');
    const why =
      'Larger ones that would clash with yours go first, while their checks run and for ' +
      `${MINUTES_TO_MERGE} minutes after that.`;
    return { said: `Before it comes ${names}. ${why}`, passes: true };
  }

  if (own.checks === 'running') {
    const which = own.running.length > 0 ? `still run: ${own.running.join(', ')}` : 'have not begun';
    return { said: `Its checks ${which}.`, passes: true };
  }
  const wrong = typesOf(root, withMain.commit);
  if (!wrong) return undefined;
  const said = `No line clashes with main, and yet the types of the two do not fit. Join main and mend them: ${TO_JOIN}`;
  return { said: `${said}\n${wrong}`, passes: false };
}

/** What is wrong with the types of a commit. Two pull requests can each be sound, and yet not fit each other. */
function typesOf(root: string, commit: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-merge-'));
  try {
    execFileSync('git', ['worktree', 'add', '--quiet', '--detach', folder, commit], { cwd: root });
    symlinkSync(realpathSync(join(root, 'node_modules')), join(folder, 'node_modules'), 'dir');
    const compiler = join(root, 'node_modules/typescript/bin/tsc');
    const run = spawnSync(process.execPath, [compiler, '--noEmit', '--pretty', 'false'], {
      cwd: folder,
      encoding: 'utf8',
    });
    return run.status === 0 ? '' : `${run.stdout}${run.stderr}`.trim() || 'The compiler did not run.';
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', folder], { cwd: root });
    rmSync(folder, { force: true, recursive: true });
  }
}
