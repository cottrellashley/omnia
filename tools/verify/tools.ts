import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { CHROME, pinnedChrome } from '../browser/chrome.ts';
import { type Check, count, type Outcome } from './check.ts';
import { CODE } from './syntax.ts';
import { filesOfTests, misnamed, ON_CHIP } from './test-files.ts';

/** The one file that draws the photographs. Each of its tests is one view on their list. */
const PHOTOGRAPHS = 'tests/photographs/photographs.chip.test.ts';

/** How long the photographs may take, in seconds, before their list has to be split. */
const TEN_MINUTES = 600;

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

/** Every test that needs no graphics chip, and the name of every file that holds tests. */
export const tests: Check = {
  name: 'tests',
  // Each file of tests has a worker to itself. In a shared one, a file would find every module as the last file left it.
  async run(repository) {
    const { root, files } = repository;
    const { said, faults } = await runTests(root, filesOfTests(files, false), [`--exclude=**/*${ON_CHIP}`]);
    return { said, faults: [...misnamed(repository), ...faults] };
  },
};

/** Those of these tests that one machine runs, while others run the rest. */
export function testsWhere(isOwn: (path: string) => boolean): Check {
  return {
    ...tests,
    run({ root, files }) {
      const own = filesOfTests(files, false).filter(isOwn);
      return runTests(root, own, own);
    },
  };
}

/** The name of every file that holds tests, where no single machine runs all of them. */
export const namesOfTests: Check = {
  name: 'names of tests',
  run: (repository) => ({
    said: count(filesOfTests(repository.files, false).length, 'file'),
    faults: misnamed(repository),
  }),
};

/** Every test that draws on a software chip, in the pinned Chrome. The photographs are a check of their own. */
export const softwareChip: Check = {
  name: 'software chip',
  run({ root, files }) {
    const others = filesOfTests(files, true).filter((path) => path !== PHOTOGRAPHS);
    return inTurn(() => drawTests(root, others, [ON_CHIP, `--exclude=${PHOTOGRAPHS}`]));
  },
};

/** Those of these tests that one machine runs, while others run the rest. */
export function drawnWhere(isOwn: (path: string) => boolean): Check {
  return {
    ...softwareChip,
    run({ root, files }) {
      const own = filesOfTests(files, true).filter((path) => path !== PHOTOGRAPHS && isOwn(path));
      return inTurn(() => drawTests(root, own, own));
    },
  };
}

/** Every view on the list of photographs, held against its last picture. */
export const photographs: Check = {
  name: 'photographs',
  run: ({ root }) =>
    inTurn(async () => {
      const started = performance.now();
      const { said, faults } = await drawTests(root, [PHOTOGRAPHS], [PHOTOGRAPHS], 'photograph');
      return { said: `${said}. ${timeSaid((performance.now() - started) / 1000)}`, faults };
    }),
};

/** Says how long the photographs took, and what to do once that is too long. */
export function timeSaid(seconds: number): string {
  const took = `This took ${seconds.toFixed(1)} s`;
  return seconds > TEN_MINUTES ? `${took}, MORE THAN TEN MINUTES. Split the list, by a decision note` : took;
}

/** The last work that draws. The next begins after it, because each keeps the whole machine busy. */
let drawing: Promise<unknown> = Promise.resolve();

function inTurn(work: () => Promise<Outcome>): Promise<Outcome> {
  const outcome = drawing.then(work);
  drawing = outcome.catch(() => {});
  return outcome;
}

/** Runs tests that draw, one file at a time, and says so loudly where nothing can be drawn. */
async function drawTests(
  root: string,
  files: readonly string[],
  which: readonly string[],
  thing?: string,
): Promise<Outcome> {
  // The first run on a machine fetches the browser. That may take minutes, and no test waits so long.
  const unfetched = await whyNot(pinnedChrome);
  if (unfetched !== undefined) return nothingDrawn(unfetched);
  const outcome = await runTests(root, files, [...which, '--no-file-parallelism'], thing);
  if (outcome.faults.length === 0) return { said: `${outcome.said}, in Chrome ${CHROME}`, faults: [] };
  // What drives the browser takes half a second to load, and only a failure needs it here.
  const { startBrowser } = await import('../browser/browser.ts');
  const unstarted = await whyNot(async () => (await startBrowser(root)).close());
  return unstarted === undefined ? outcome : nothingDrawn(unstarted);
}

function nothingDrawn(why: string): Outcome {
  return {
    said: 'NOTHING WAS DRAWN, because no software chip starts on this machine',
    faults: [
      `${why}\nCONTRIBUTING.md, "The software chip", says what it needs. Until it starts here, trust a picture only when ` +
        'the run of this command on GitHub is green.',
    ],
  };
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

/** What Vitest writes down about a run, as far as it is read here. */
interface Report {
  readonly numPassedTests: number;
  /** The groups that are still to be written. */
  readonly numPendingTestSuites: number;
  readonly testResults: readonly {
    readonly name: string;
    readonly status: string;
    readonly assertionResults: readonly { readonly fullName: string; readonly status: string }[];
  }[];
}

/** Runs some of the tests. Every one of these files has to be among them, and no test may be passed over. */
async function runTests(
  root: string,
  files: readonly string[],
  which: readonly string[],
  thing = 'test',
): Promise<Outcome> {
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
    if (!existsSync(report)) return { said: 'no test was run', faults: [output] };
    const told: Report = JSON.parse(readFileSync(report, 'utf8'));
    const run = new Set(told.testResults.map(({ name }) => fromRoot(root, name)));
    return {
      said: passed
        ? `${count(told.numPassedTests, thing)} passed in ${count(run.size, 'file')}`
        : `a ${thing} failed`,
      faults: [
        ...(passed ? [] : [output.replace(/^.*JSON report written.*$/m, '')]),
        ...passedOver(root, told),
        ...files.filter((path) => !run.has(path)).map((path) => `${path} holds tests, and was not run.`),
      ],
    };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The tests that were skipped, or are still to be written. */
function passedOver(root: string, { numPendingTestSuites, testResults }: Report): string[] {
  const tests = testResults
    // In a file that failed, whatever comes after the fault is passed over as well, and that is no fault of its own.
    .filter(({ status }) => status === 'passed')
    .flatMap(({ name, assertionResults }) =>
      assertionResults
        .filter(({ status }) => status !== 'passed')
        .map(({ fullName }) => `${fromRoot(root, name)} > ${fullName}`),
    );
  // Vitest counts these groups, and does not name them.
  if (numPendingTestSuites > 0) tests.push('A group under describe.todo');
  return tests.map(
    (test) =>
      `${test} was passed over. A test that does not run proves nothing. ` +
      'Make it run, or take it out and say so in the pull request.',
  );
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
