import { isBuiltin } from 'node:module';
import { posix } from 'node:path';
import { type Check, count } from './check.ts';
import { type FolderTable, folderOf, whyNot } from './folder-table.ts';
import { type Import, importsIn, pathsIn } from './imports.ts';
import { FOLDERS, faultsOfMade, GATES, LIMITS } from './made-files.ts';
import type { Repository } from './repository.ts';
import { CODE, withoutComments } from './syntax.ts';

/** Files that are not our code and can still name another file by its path. Python imports only what lies beside it. */
const NAMES_PATHS = /\.(?:json|geojson|dates|atlas|gltf|ya?ml|pack|html|css|svg|wgsl|py|cpp)$/;
/** Files that name no other. */
const NAMES_NOTHING =
  /\.(?:md|txt|csv|tsv|png|jpe?g|webp|avif|gif|ktx2|woff2?|mp3|ogg|wav|mp4|webm|glb|mvt|bin|folded|pdf)$/;

/** Every file lies in a folder of the table in docs/plan.md, and uses only what the table allows. */
export const folders: Check = {
  name: 'folders',
  run(repository) {
    const faults = faultsOfMade(FOLDERS, repository);
    if (!repository.files.includes(FOLDERS.file)) return { said: 'no table to go by', faults };
    const table: FolderTable = JSON.parse(repository.text(FOLDERS.file));
    const packages = packagesOf(repository);
    let imports = 0;
    let files = 0;
    for (const path of repository.files) {
      const fault = faultOfPlace(path, table);
      if (fault) faults.push(`${path} ${fault}`);
      if (fault || !path.includes('/') || path.startsWith('.')) continue;
      files += 1;
      const found = importsOf(path, repository, table);
      imports += found.length;
      for (const one of found) {
        const wrong = faultOfImport(path, one, table, packages);
        if (wrong) faults.push(`${path}:${one.line} ${wrong}`);
      }
    }
    return { said: `${count(imports, 'import')} in ${count(files, 'file')}`, faults };
  },
};

function faultOfPlace(path: string, table: FolderTable): string | undefined {
  // The settings of a tool lie at the top, or in a folder such as .github.
  if (path.startsWith('.')) return undefined;
  if (!path.includes('/'))
    return CODE.test(path) ? 'is code outside every folder. Move it into one.' : undefined;
  const folder = folderOf(path, table);
  if (folder === undefined) {
    return 'lies in no folder of the table in docs/plan.md, "The repository". Move it, or add a row by a decision note.';
  }
  if (CODE.test(path)) {
    return table.dataOnly.includes(folder) ? `is code, and ${folder}/ holds data and no code.` : undefined;
  }
  if (NAMES_PATHS.test(path) || NAMES_NOTHING.test(path) || table.mayUse[folder]?.includes('*'))
    return undefined;
  return 'is of a kind that this check cannot read. Say in tools/verify/folders.ts how it names other files.';
}

function importsOf(path: string, repository: Repository, table: FolderTable): readonly Import[] {
  if (CODE.test(path)) return importsIn(path, repository.text(path));
  // A file made from a page holds the words of the page, and those name folders. A file in docs/ holds what a laptop
  // wrote, and that may name whatever it likes.
  const isMade = [LIMITS, GATES, FOLDERS].some(({ file }) => file === path);
  if (isMade || path.startsWith('docs/') || !NAMES_PATHS.test(path)) return [];
  const tops = [...new Set(Object.keys(table.mayUse).map((folder) => folder.split('/')[0] ?? folder))];
  return pathsIn(withoutComments(path, repository.text(path)), tops).flatMap(({ names = '', line }) => {
    const target = names.startsWith('.') ? posix.join(posix.dirname(path), names) : names.replace(/^\//, '');
    const file = repository.files.find((held) => held === target || held.startsWith(`${target}.`));
    return file ? [{ names: `./${posix.relative(posix.dirname(path), file)}`, line }] : [];
  });
}

function faultOfImport(
  path: string,
  { names, startsWorker }: Import,
  table: FolderTable,
  packages: ReadonlySet<string>,
): string | undefined {
  if (names === undefined) {
    const free = table.mayUse[folderOf(path, table) ?? '']?.includes('*');
    return free
      ? undefined
      : 'works out what it imports while it runs, so no check can follow it. Write the path.';
  }
  if (/^\.\.?(?:\/|$)/.test(names)) {
    const target = posix.join(posix.dirname(path), names);
    const reason = whyNot(path, target, table, startsWorker);
    return reason && `uses ${target}. ${reason}`;
  }
  if (isBuiltin(names) || packages.has(names.split('/', names.startsWith('@') ? 2 : 1).join('/')))
    return undefined;
  if (/^(?:https?|data|blob):/.test(names)) return `imports ${names} from the web. Add it as a package.`;
  return `imports ${names}, which is no package in package.json. Write a file of ours as a path that starts with a dot.`;
}

function packagesOf(repository: Repository): ReadonlySet<string> {
  const { dependencies, devDependencies } = JSON.parse(repository.text('package.json'));
  return new Set(Object.keys({ ...dependencies, ...devDependencies }));
}
