import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { startBrowser } from '../browser/browser.ts';
import { CHROME, pinnedChrome } from '../browser/chrome.ts';
import { type Check, count, type Outcome } from './check.ts';
import { CODE } from './syntax.ts';

/** A file of tests, by its name. */
export const A_TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

/** How the name of a file of tests ends when they draw on a software chip. */
const ON_CHIP = '.chip.test.ts';

/** How the code is laid out, and the common mistakes that Biome knows. */
export const style: Check = {
  name: 'style',
  async run({ root }) {
    const { passed, output } = await runTool(root, '@biomejs/biome/bin/biome', [
      'ci',
      '--colors=off',
      '--error-on-warnings',
      '.',
    ]);
    const [, files = 0] = /Checked (\d+) files?/.exec(output) ?? [];
    const advice = '`npm run fix` puts most of these right.';
    return { said: count(Number(files), 'file'), faults: passed ? [] : [`${output}\n${advice}`] };
  },
};

/** The types, in strict mode. */
export const types: Check = {
  name: 'types',
  async run({ root, files }) {
    const { passed, output } = await runTool(root, 'typescript/bin/tsc', [
      '--listFiles',
      '--pretty',
      'false',
    ]);
    const lines = output.split('\n');
    const read = new Set(lines.map((line) => fromRoot(root, line)));
    // --listFiles names every file that was read. What is left is what TypeScript found wrong.
    const wrong = lines.filter((line) => line.trim() !== '' && !/^(?:\/|[A-Za-z]:[\\/])/.test(line));
    const code = files.filter((path) => CODE.test(path));
    const unread = code
      .filter((path) => !read.has(path))
      .map((path) => `${path} is left out by tsconfig.json.`);
    return {
      said: `${count(code.length, 'file')}, in strict mode`,
      faults: passed ? unread : [wrong.join('\n')],
    };
  },
};

/** Every test that needs no graphics chip. */
export const tests: Check = {
  name: 'tests',
  // Each test is a plain sum, so the files can share a worker and need not each start one of their own.
  run: ({ root, files }) =>
    runTests(root, filesOfTests(files, false), [`--exclude=**/*${ON_CHIP}`, '--no-isolate']),
};

/** Every test that draws on a software chip, in the pinned Chrome. */
export const softwareChip: Check = {
  name: 'software chip',
  async run({ root, files }) {
    // The first run on a machine fetches the browser. That may take minutes, and no test waits so long.
    const unfetched = await whyNot(pinnedChrome);
    if (unfetched !== undefined) return nothingDrawn(unfetched);
    // One file at a time, because each keeps the whole machine busy.
    const outcome = await runTests(root, filesOfTests(files, true), [ON_CHIP, '--no-file-parallelism']);
    if (outcome.faults.length === 0) return { said: `${outcome.said}, in Chrome ${CHROME}`, faults: [] };
    const unstarted = await whyNot(async () => (await startBrowser(root)).close());
    return unstarted === undefined ? outcome : nothingDrawn(unstarted);
  },
};

function nothingDrawn(why: string): Outcome {
  return {
    said: 'NOTHING WAS DRAWN, because no software chip starts on this machine',
    faults: [
      `${why}\nCONTRIBUTING.md, "The software chip", says what it needs. Until it starts here, trust a picture only when ` +
        'the run of this command on GitHub is green.',
    ],
  };
}

/** The files that hold tests: those that draw on a software chip, or those that need none. */
function filesOfTests(files: readonly string[], onChip: boolean): readonly string[] {
  return files.filter((path) => A_TEST.test(path) && path.endsWith(ON_CHIP) === onChip);
}

/** Why something cannot be done, or nothing where it can. */
async function whyNot(done: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await done();
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Runs some of the tests, and sees that every one of these files was among them. */
async function runTests(root: string, files: readonly string[], which: readonly string[]): Promise<Outcome> {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-tests-'));
  try {
    const report = join(folder, 'report.json');
    const { passed, output } = await runTool(root, 'vitest/vitest.mjs', [
      'run',
      '--allowOnly=false',
      // Everything runs at once here, so a sound test can be slow, and so can what it needs beforehand. Only one that
      // hangs should fail for its time.
      '--testTimeout=60000',
      '--hookTimeout=60000',
      // A worktree inside the repository, such as one in .claude/, holds tests of its own.
      '--exclude=**/.*/**',
      '--reporter=default',
      '--reporter=json',
      `--outputFile.json=${report}`,
      ...which,
    ]);
    if (!passed) return { said: 'a test failed', faults: [output.replace(/^.*JSON report written.*$/m, '')] };
    const { numPassedTests, numTotalTests, testResults } = JSON.parse(readFileSync(report, 'utf8'));
    const run = new Set(testResults.map(({ name }: { name: string }) => fromRoot(root, name)));
    const passes = `${count(numPassedTests, 'test')} passed in ${count(run.size, 'file')}`;
    const skipped = numTotalTests - numPassedTests;
    return {
      said: skipped > 0 ? `${passes}, and ${skipped} SKIPPED` : passes,
      faults: files.filter((path) => !run.has(path)).map((path) => `${path} holds tests, and was not run.`),
    };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function fromRoot(root: string, path: string): string {
  return relative(root, path.trim()).split(sep).join('/');
}

/** Runs a tool of node_modules, and gathers all that it says. */
function runTool(
  root: string,
  tool: string,
  options: string[],
): Promise<{ passed: boolean; output: string }> {
  return new Promise((resolve, reject) => {
    const { FORCE_COLOR: _, ...env } = process.env;
    const child = spawn(process.execPath, [join(root, 'node_modules', tool), ...options], {
      cwd: root,
      env: { ...env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (data) => {
      output += data;
    });
    child.stderr.on('data', (data) => {
      output += data;
    });
    child.on('error', reject);
    child.on('close', (code, signal) => {
      const silent = `${tool} stopped with ${code ?? signal}, and said nothing.`;
      resolve({ passed: code === 0, output: output.trim() || silent });
    });
  });
}
