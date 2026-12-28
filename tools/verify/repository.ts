import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** One copy of the repository, as the checks see it. */
export interface Repository {
  readonly root: string;
  /** Every file that git keeps, or would keep. Each path starts at the root and uses forward slashes. */
  readonly files: readonly string[];
  text(path: string): string;
}

export function openRepository(root: string): Repository {
  const listed = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  // A file that was deleted but not yet committed is still listed, and so is the folder of a repository inside this one.
  const files = [...new Set(listed.split('\0'))].filter(
    (path) => path !== '' && !path.endsWith('/') && existsSync(join(root, path)),
  );
  return { root, files: files.sort(), text: (path) => readFileSync(join(root, path), 'utf8') };
}

/** Whether a path lies in one of the folders. */
export function isIn(folders: readonly string[], path: string): boolean {
  return folders.some((folder) => path.startsWith(`${folder}/`));
}

/** "engine/, cook/ or kit/" */
export function namesOf(folders: readonly string[], join: 'and' | 'or'): string {
  const names = folders.map((folder) => `${folder}/`);
  const last = names.pop();
  return names.length === 0 ? `${last}` : `${names.join(', ')} ${join} ${last}`;
}
