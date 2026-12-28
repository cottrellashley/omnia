import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { FOLDERS, GATES, LIMITS, readMade } from './made-files.ts';
import { openRepository } from './repository.ts';

/** `npm run tables`: makes the files that code reads again, from the tables in docs/. */
const root = resolve(import.meta.dirname, '../..');
const repository = openRepository(root);
for (const made of [LIMITS, GATES, FOLDERS]) {
  const { value, faults } = readMade(made, repository);
  if (faults.length > 0) {
    console.error(`${made.file} was not made, because the page cannot be read.\n${faults.join('\n')}`);
    process.exitCode = 1;
    continue;
  }
  const file = join(root, made.file);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
  execFileSync(
    process.execPath,
    [join(root, 'node_modules/@biomejs/biome/bin/biome'), 'format', '--write', file],
    {
      cwd: root,
      stdio: 'ignore',
    },
  );
  console.log(`${made.file} is made from ${made.page}.`);
}
