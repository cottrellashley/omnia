import type { Repository } from './repository.ts';

/** One thing that the one command looks at. */
export interface Check {
  readonly name: string;
  run(repository: Repository): Outcome | Promise<Outcome>;
}

export interface Outcome {
  /** What was looked at, for the one line that the command prints. It is printed whether the check passes or fails. */
  readonly said: string;
  /** Each fault says where it is, what is wrong and what to do. With none, the check has passed. */
  readonly faults: readonly string[];
}

/** "1 file" or "2 files". */
export function count(number: number, thing: string): string {
  return `${number} ${thing}${number === 1 ? '' : 's'}`;
}
