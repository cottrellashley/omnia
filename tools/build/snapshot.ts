import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/**
 * The fetcher may keep a directory by address indefinitely. Even its root name depends on the
 * release name, so cooking new bytes under that same name must give the folder a new address.
 * The small mutable pointer is the only request that must bypass the browser cache.
 */
export function stageJourney(from: string, site: string): string {
  const name = basename(from);
  const config = readFileSync(join(from, 'journey.json'), 'utf8');
  const digest = createHash('sha256').update(config);
  const files: string[] = [];
  for (const folder of ['pages', 'matter', 'images']) {
    const root = join(from, folder);
    for (const item of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (item.isSymbolicLink()) throw new Error('Use regular files in a local release.');
      if (item.isFile()) files.push(join(item.parentPath, item.name).slice(from.length + 1));
    }
  }
  for (const file of files.sort()) {
    const body = readFileSync(join(from, file));
    digest.update(JSON.stringify([file, body.length])).update(body);
  }
  const revision = digest.digest('hex');
  const destination = join(site, 'cooked', name);
  for (const file of files) {
    const target = join(destination, revision, name, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(from, file), target);
  }
  writeFileSync(join(destination, 'journey.json'), JSON.stringify({ ...JSON.parse(config), revision }));
  return revision;
}
