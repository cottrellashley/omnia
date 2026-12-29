import { resolve } from 'node:path';
import { checks } from './checks.ts';
import { openRepository } from './repository.ts';
import { photographs, softwareChip, tests } from './tools.ts';

/**
 * `node tools/verify/quick.ts`: every check of the one command that runs no test and draws nothing, such as the style, the
 * types, the lines between folders, the limits and the links. It takes a quarter of a minute, and proves nothing alone.
 */
const slow = [tests, softwareChip, photographs];
const repository = openRepository(resolve(import.meta.dirname, '../..'));
for (const { name, run } of checks.filter((check) => !slow.includes(check))) {
  const { said, faults } = await run(repository);
  console.log(`${faults.length > 0 ? 'FAIL' : 'ok  '}  ${name.padEnd(28)}  ${said}`);
  for (const fault of faults) console.log(`\n${fault.replace(/^/gm, '      ')}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
