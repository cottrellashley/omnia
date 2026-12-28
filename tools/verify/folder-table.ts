import type { Page, Words } from './markdown.ts';
import type { Result } from './readings.ts';
import { CODE } from './syntax.ts';

/** The table of folders in docs/plan.md, "The repository", and the six lines under it. */
export interface FolderTable {
  /**
   * What each folder may use. A name such as `engine` stands for every folder under it, and `*` for them all. A file of
   * code, such as `engine/run/worker.ts`, may be named as the address that a worker starts from, and in no other way.
   */
  readonly mayUse: Readonly<Record<string, readonly string[]>>;
  /** The folders that hold data and no code. */
  readonly dataOnly: readonly string[];
  readonly lines: readonly string[];
}

/** Reads the table and the lines from docs/plan.md. */
export function foldersFrom(page: Page): Result<FolderTable> {
  const mayUse: Record<string, readonly string[]> = {};
  const dataOnly: string[] = [];
  const faults: string[] = [];
  const section = page.sections.find(({ heading }) => heading === 'The repository');
  for (const { line, cells } of section?.tables[0]?.rows ?? []) {
    const [folder, holds, uses] = cells;
    if (!folder || !holds || !uses) continue;
    const used = uses.words === 'Everything' ? ['*'] : foldersIn(uses);
    if (used.length === 0 && !/^Nothing\b/.test(uses.words)) {
      faults.push(
        `:${line} says that ${folder.words} may use "${uses.words}". Name the folders, or say Nothing.`,
      );
    }
    for (const name of foldersIn(folder)) {
      mayUse[name] = used;
      if (/\bno code\b|\bas data\b/.test(holds.words)) dataOnly.push(name);
    }
  }
  const lines = (section?.passages ?? []).filter(({ numbered }) => numbered).map(({ words }) => words);
  const table = { mayUse, dataOnly, lines };
  const known = Object.keys(mayUse);
  for (const [folder, used] of Object.entries(mayUse)) {
    for (const name of used) {
      if (name === '*' || known.some((row) => row === name || row.startsWith(`${name}/`))) continue;
      if (CODE.test(name) && folderOf(name, table)) continue;
      faults.push(` says that ${folder} may use ${name}, which has no row in the table of folders.`);
    }
  }
  if (known.length === 0) faults.push(' has lost the table of folders under "The repository".');
  if (lines.length !== 6)
    faults.push(` should list six lines under "The repository", and lists ${lines.length}.`);
  return { value: table, faults };
}

function foldersIn(cell: Words): string[] {
  return [...cell.source.matchAll(/`([^`]+?)\/?`/g)].map(([, name = '']) => name);
}

/** The folder of the table that a file lies in. */
export function folderOf(path: string, table: FolderTable): string | undefined {
  return Object.keys(table.mayUse).find((folder) => path.startsWith(`${folder}/`));
}

/** Says why one file may not use another, or nothing if it may. `startsWorker` is said of the address of a new worker. */
export function whyNot(
  from: string,
  to: string,
  table: FolderTable,
  startsWorker = false,
): string | undefined {
  const [user, used] = [folderOf(from, table), folderOf(to, table)];
  if (user === undefined) return `${from} lies in no folder of the table.`;
  const allowed = table.mayUse[user] ?? [];
  if (allowed.includes('*') || (startsWorker && allowed.includes(to))) return undefined;
  if (used === undefined) return `${to} lies in no folder of the table.`;
  if (user === used) return stageOf(from) === stageOf(to) ? undefined : quote(2, table);
  if (allowed.some((name) => name === used || used.startsWith(`${name}/`))) return undefined;

  const line = lineBetween(user, used);
  const names = allowed.map((name) => (CODE.test(name) ? `${name} in new Worker(new URL(…))` : name));
  const list = names.length === 0 ? 'nothing of ours' : `only ${names.join(', ')}`;
  return `${user} may use ${list}.${line ? ` ${quote(line, table)}` : ''}`;
}

/** The four stages share one row of the table, and are kept apart by line 2 alone. Each is a folder, a file, or both. */
function stageOf(path: string): string | undefined {
  return /^engine\/stages\/([^/.]+)/.exec(path)?.[1];
}

/** The number of the line that a forbidden use crosses. Some are forbidden by the table alone. */
function lineBetween(user: string, used: string): number | undefined {
  const inTheEngine = used.startsWith('engine/');
  if (user === 'content' && (inTheEngine || used === 'top')) return 1;
  if (user === 'engine/brain' && used === 'engine/gpu') return 3;
  if ((user === 'apps/omnia' || user === 'top') && inTheEngine) return 4;
  if (user === 'cook' && inTheEngine) return 5;
  if (user.startsWith('engine/') && inTheEngine) return 6;
  return undefined;
}

function quote(line: number, table: FolderTable): string {
  return `Folder line ${line} says: "${table.lines[line - 1]}"`;
}
