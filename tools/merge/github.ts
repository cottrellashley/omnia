import { execFileSync } from 'node:child_process';
import type { Asking } from './order.ts';

/** A pull request on GitHub, with the commit that it stands at. */
export interface PullRequest extends Asking {
  readonly isOpen: boolean;
  readonly isMerged: boolean;
  /** The branch that it wants to go into. */
  readonly into: string;
  readonly commit: string;
  /** The names of the checks that still run, and of those that failed. */
  readonly running: readonly string[];
  readonly failed: readonly string[];
}

interface Told {
  readonly number: number;
  readonly title: string;
  readonly draft: boolean;
  readonly state: string;
  readonly merged: boolean;
  readonly additions: number;
  readonly deletions: number;
  readonly base: { readonly ref: string };
  readonly head: { readonly sha: string };
}

interface ToldOfChecks {
  readonly check_runs: readonly {
    readonly name: string;
    readonly status: string;
    readonly conclusion: string | null;
    readonly completed_at: string | null;
  }[];
}

const IS_GOOD = ['success', 'neutral', 'skipped'];

/** Reads and merges pull requests with GitHub's own command, `gh`, which knows who is asking. */
export class GitHub {
  readonly #root: string;
  readonly #name: string;

  constructor(root: string) {
    this.#root = root;
    const from = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' });
    const [, name] = /([^/:]+\/[^/]+?)(?:\.git)?\s*$/.exec(from) ?? [];
    if (!name) throw new Error(`The remote "origin" does not name a repository on GitHub: ${from.trim()}`);
    this.#name = name;
  }

  pullRequest(number: number): PullRequest {
    const told = this.#ask<Told>(`pulls/${number}`);
    const commit = told.head.sha;
    const { check_runs: runs } = this.#ask<ToldOfChecks>(`commits/${commit}/check-runs?per_page=100`);
    const running = runs.filter(({ status }) => status !== 'completed').map(({ name }) => name);
    const failed = runs.flatMap(({ name, conclusion }) =>
      conclusion !== null && !IS_GOOD.includes(conclusion) ? [name] : [],
    );
    const { commit: made } = this.#ask<{ commit: { committer: { date: string } } }>(`commits/${commit}`);
    const times = [made.committer.date, ...runs.flatMap(({ completed_at: ended }) => ended ?? [])];
    return {
      number,
      title: told.title,
      isDraft: told.draft,
      isOpen: told.state === 'open',
      isMerged: told.merged,
      into: told.base.ref,
      commit,
      lines: told.additions + told.deletions,
      // Right after a push GitHub has not named any check yet.
      checks: failed.length > 0 ? 'failed' : running.length > 0 || runs.length === 0 ? 'running' : 'green',
      ready: new Date(Math.max(...times.map((time) => Date.parse(time)))),
      running,
      failed,
    };
  }

  /** The numbers of all the open pull requests into a branch. */
  openInto(branch: string): readonly number[] {
    const told = this.#ask<{ number: number }[]>(`pulls?state=open&base=${branch}&per_page=100`);
    return told.map(({ number }) => number);
  }

  /** Merges a pull request, if it still stands at this commit. */
  merge(number: number, commit: string): void {
    this.#ask(`pulls/${number}/merge`, '-X', 'PUT', '-f', 'merge_method=merge', '-f', `sha=${commit}`);
  }

  #ask<Answer>(path: string, ...how: readonly string[]): Answer {
    const said = execFileSync('gh', ['api', ...how, `repos/${this.#name}/${path}`], {
      cwd: this.#root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return JSON.parse(said);
  }
}
