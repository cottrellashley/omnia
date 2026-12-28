import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readNumbers } from '../../apps/rig/numbers.ts';
import { accountOf } from './account.ts';

/**
 * `npm run numbers -- <file>`: says which limits a run of the measuring page holds and which it misses. It fails where
 * one is missed from a worker, and where the numbers do not count.
 */
const [file] = process.argv.slice(2);
if (file === undefined) {
  console.error('Say which file to read, as in: npm run numbers -- docs/measurements/the-file.json');
  process.exit(1);
}
// npm runs this in the folder of the repository, and a person names the file from where they are.
const path = resolve(process.env.INIT_CWD ?? '.', file);
if (!existsSync(path)) {
  console.error(`There is no file ${file}.`);
  process.exit(1);
}
const { value, faults } = readNumbers(readFileSync(path, 'utf8'));
if (value === undefined) {
  for (const { line, said } of faults) console.error(`${file}:${line}: ${said}`);
  process.exit(1);
}
const { lines, isGood } = accountOf(value);
console.log(lines.join('\n'));
if (!isGood) process.exitCode = 1;
