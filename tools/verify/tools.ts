import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { type Check, count } from './check.ts';
import { CODE } from './syntax.ts';

/** A file of tests, by its name. */
export const A_TEST = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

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

/** Every test in the repository. */
export const tests: Check = {
  name: 'tests',
  async run({ root, files }) {
    const folder = mkdtempSync(join(tmpdir(), 'omnia-tests-'));
    try {
      const report = join(folder, 'report.json');
      const { passed, output } = await runTool(root, 'vitest/vitest.mjs', [
        'run',
        '--allowOnly=false',
        // A worktree inside the repository, such as one in .claude/, holds tests of its own.
        '--exclude=**/.*/**',
        '--reporter=default',
        '--reporter=json',
        `--outputFile.json=${report}`,
      ]);
      if (!passed)
        return { said: 'a test failed', faults: [output.replace(/^.*JSON report written.*$/m, '')] };
      const { numPassedTests, numTotalTests, testResults } = JSON.parse(readFileSync(report, 'utf8'));
      const run = new Set(testResults.map(({ name }: { name: string }) => fromRoot(root, name)));
      const left = files.filter((path) => A_TEST.test(path) && !run.has(path));
      const passes = `${count(numPassedTests, 'test')} passed in ${count(run.size, 'file')}`;
      const skipped = numTotalTests - numPassedTests;
      return {
        said: skipped > 0 ? `${passes}, and ${skipped} SKIPPED` : passes,
        faults: left.map((path) => `${path} holds tests, and was not run.`),
      };
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  },
};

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
