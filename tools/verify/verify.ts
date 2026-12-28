import { existsSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Check, Outcome } from './check.ts';
import { count } from './check.ts';
import { openRepository } from './repository.ts';

/**
 * The one command, `npm run verify`. It runs every check on the repository that holds it, prints one line for each,
 * and fails if any of them fails. With the name of a share after it, as in `npm run verify brain`, it does that share
 * alone. GitHub does all of them at once, each on a machine of its own.
 */
const root = realpathSync(resolve(import.meta.dirname, '../..'));
if (!existsSync(join(root, 'node_modules'))) {
  console.error('The tools are not here yet. Run `npm ci` once, and then `npm run verify`.');
  process.exit(1);
}

const { checks: all } = await import('./checks.ts');
const { SHARES, checksOf } = await import('./shares.ts');
const share = process.argv[2];
if (share !== undefined && !SHARES.includes(share)) {
  console.error(
    `There is no share called "${share}". There are ${SHARES.join(', ')}. Without one, all of it is done.`,
  );
  process.exit(1);
}
const checks = share === undefined ? all : checksOf(share);
const started = performance.now();
const repository = openRepository(root);
const outcomes = checks.map((check) => ({ name: check.name, outcome: run(check) }));

const width = Math.max(...checks.map(({ name }) => name.length));
const failed: string[] = [];
for (const { name, outcome } of outcomes) {
  const { said, faults } = await outcome;
  if (faults.length > 0) failed.push(name);
  console.log(`${faults.length > 0 ? 'FAIL' : 'ok  '}  ${name.padEnd(width)}  ${said}`);
  for (const fault of faults) console.log(`\n${fault.replace(/^/gm, '      ')}\n`);
}

const seconds = ((performance.now() - started) / 1000).toFixed(1);
if (failed.length > 0) {
  console.log(`\n${failed.length} of ${count(checks.length, 'check')} failed: ${failed.join(', ')}.`);
  process.exitCode = 1;
} else {
  const what = share === undefined ? `All ${count(checks.length, 'check')}` : `The share "${share}"`;
  console.log(`\n${what} passed in ${seconds} s.`);
}

/** A check that breaks has not passed. */
async function run(check: Check): Promise<Outcome> {
  try {
    return await check.run(repository);
  } catch (error) {
    return { said: 'could not run', faults: [error instanceof Error ? `${error.stack}` : String(error)] };
  }
}
