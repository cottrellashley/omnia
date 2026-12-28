import { execFileSync, spawnSync } from 'node:child_process';

/** Two branches as one: the commit that joins them, or the files in which they clash. */
export type Joined = { readonly commit: string } | { readonly clashes: readonly string[] };

/** Joins two commits without touching any file that lies in the folder. */
export function joined(root: string, one: string, other: string): Joined {
  const tried = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', one, other], {
    cwd: root,
    encoding: 'utf8',
  });
  const [tree = '', ...files] = tried.stdout.trimEnd().split('\n');
  // It answers with the same number for a clash as for a branch that it does not know. Only a clash has a tree.
  if (!/^[0-9a-f]{40,64}$/.test(tree))
    throw new Error(`git could not join ${one} with ${other}: ${tried.stderr.trim()}`);
  if (tried.status !== 0) return { clashes: [...new Set(files)].sort() };
  const named = ['-c', 'user.name=merge', '-c', 'user.email=merge@localhost'];
  const how = [...named, 'commit-tree', tree, '-p', one, '-p', other, '-m', 'A join that is only tried'];
  return { commit: execFileSync('git', how, { cwd: root, encoding: 'utf8' }).trim() };
}

/** Whether a branch that joins `main` now would clash with it as soon as another one is in. */
export function keepsOut(root: string, main: string, own: string, other: string): boolean {
  if ('clashes' in joined(root, main, other)) return false;
  const withOwn = joined(root, main, own);
  return 'commit' in withOwn && 'clashes' in joined(root, withOwn.commit, other);
}
