import { availableParallelism } from 'node:os';
import { beforeAll, expect, test } from 'vitest';
import limits from '../../limits/limits.json' with { type: 'json' };
import { checks } from '../../tools/verify/checks.ts';
import gates from '../gates.json' with { type: 'json' };
import { here, verifyWith } from './repositories.ts';

/** A fault that is planted in a copy of this repository, to see that the one command catches it. */
interface Fault {
  readonly name: string;
  /** The one check that must fail. */
  readonly check: string;
  /** Each copy takes seconds, so several faults of one check may share one. */
  readonly files: Readonly<Record<string, string>>;
  /** What the command must say, so that its reader knows what is wrong and where. */
  readonly says: readonly string[];
}

const faults: readonly Fault[] = [
  {
    name: 'a style fault',
    check: 'style',
    files: { 'contract/planted.ts': 'export const planted = "not the quotes we use"\n' },
    says: ['contract/planted.ts format', 'npm run fix'],
  },
  {
    name: 'a type fault that only strict mode sees',
    check: 'types',
    files: { 'contract/planted.ts': 'export const planted: string = null;\n' },
    says: ['contract/planted.ts(1,14)', "Type 'null' is not assignable to type 'string'"],
  },
  {
    name: 'a failing test, and tests that never run',
    check: 'tests',
    files: {
      'tests/planted.test.ts': oneIsTwo('test'),
      'tests/planted/skipped.test.ts': oneIsTwo('test.skip'),
      'tests/planted/to-do.test.ts': oneIsTwo('test.todo'),
      'tests/planted/group.test.ts': "import { describe } from 'vitest';\n\ndescribe.todo('later');\n",
      'tests/planted/moon.test.chip.ts': oneIsTwo('test'),
    },
    says: [
      'tests/planted.test.ts > one is two',
      'expected 1 to be 2',
      'tests/planted/skipped.test.ts > one is two was passed over.',
      'tests/planted/to-do.test.ts > one is two was passed over.',
      'A group under describe.todo was passed over.',
      'tests/planted/moon.test.chip.ts holds tests, and under that name they never run. ' +
        'Call it tests/planted/moon.chip.test.ts.',
    ],
  },
  {
    name: 'a shader that does not build, and a drawing test that is skipped',
    check: 'software chip',
    files: {
      ...changed('engine/gpu/ball.wgsl', 'fwidth(away)', 'fwidth(a_way)'),
      ...drawn('tests/gpu/ball.chip.test.ts'),
      'tests/gpu/planted.chip.test.ts': oneIsTwo('test.skipIf(true)'),
    },
    says: [
      "engine/gpu/ball.wgsl:36:50 unresolved value 'a_way'",
      'tests/gpu/planted.chip.test.ts > one is two was passed over.',
    ],
  },
  {
    name: 'a machine where no software chip starts',
    check: 'software chip',
    files: {
      ...changed('tools/browser/browser.ts', "'--enable-unsafe-webgpu'", "'--no-first-run'"),
      ...drawn('tests/gpu/ball.chip.test.ts'),
    },
    says: ['NOTHING WAS DRAWN, because no software chip starts on this machine', 'offered no chip'],
  },
  {
    // The command has to end as well. A server that was left open here once kept it going for ever.
    name: 'a machine where the browser does not start',
    check: 'software chip',
    files: {
      ...changed('tools/browser/chrome.ts', 'if (existsSync(path)) return path;', "if (path) return 'none';"),
      ...drawn('tests/gpu/ball.chip.test.ts'),
    },
    says: ['NOTHING WAS DRAWN, because no software chip starts on this machine', "doesn't exist at none"],
  },
  {
    name: 'a machine that cannot fetch the browser',
    check: 'software chip',
    files: changed(
      'tools/browser/chrome.ts',
      'if (existsSync(path)) return path;',
      "if (path) throw new Error('The line is down.');",
    ),
    says: ['NOTHING WAS DRAWN, because no software chip starts on this machine', 'The line is down.'],
  },
  {
    name: 'an import across each of the six folder lines',
    check: 'folders',
    files: {
      'content/planted.yaml': 'shown-by: ../top/planted.yaml\n',
      'top/planted.yaml': 'words: none\n',
      ...across(
        'engine/stages/surface/planted.ts',
        '../specimen/other.ts',
        'engine/stages/specimen/other.ts',
      ),
      ...across('engine/brain/planted.ts', '../gpu/other.ts', 'engine/gpu/other.ts'),
      ...across('apps/omnia/planted.ts', '../../engine/brain/other.ts', 'engine/brain/other.ts'),
      ...across('cook/planted.ts', '../engine/plan/other.ts', 'engine/plan/other.ts'),
      ...across('engine/load/planted.ts', '../brain/other.ts', 'engine/brain/other.ts'),
      ...across('engine/act/planted.ts', '../run/worker.ts', 'engine/run/worker.ts'),
    },
    says: [
      'content/planted.yaml:1 uses top/planted.yaml',
      'Folder line 1 says: "Content never uses the engine',
      'engine/stages/surface/planted.ts:1 uses engine/stages/specimen/other.ts',
      'Folder line 2 says: "A stage never uses another stage."',
      'engine/brain/planted.ts:1 uses engine/gpu/other.ts',
      'Folder line 3 says: "The brain never touches the chip."',
      'apps/omnia/planted.ts:1 uses engine/brain/other.ts',
      'Folder line 4 says: "The site, and everything built on top, reaches the engine only through act."',
      'cook/planted.ts:1 uses engine/plan/other.ts',
      'Folder line 5 says: "The cook never uses the engine. Only tools/prove joins them."',
      'engine/load/planted.ts:1 uses engine/brain/other.ts',
      'engine/act/planted.ts:1 uses engine/run/worker.ts',
      'Folder line 6 says: "Only engine/run joins the parts of the engine.',
    ],
  },
  {
    name: 'an id in the engine',
    check: 'ids',
    files: { 'engine/brain/planted.ts': "export const planted = 'block:earth';\n" },
    says: ['engine/brain/planted.ts:1 names "block:earth", an id from the block'],
  },
  {
    name: 'a forbidden number in the engine, in the contract, and as a product in a shader',
    check: 'our world',
    files: {
      'engine/brain/planted.ts': 'export const planted = 6_371_000;\n',
      'contract/planted.ts': 'export const planted = 6_371_000;\n',
      'engine/gpu/planted.wgsl': 'const PLANTED = 24.0 * 60.0 * 60.0;\n',
    },
    says: [
      'engine/brain/planted.ts:1 holds 6371000, the radius of the Earth in m',
      'contract/planted.ts:1 holds 6371000, the radius of the Earth in m',
      'engine/gpu/planted.wgsl:1 holds 86400, the length of a day',
    ],
  },
  {
    name: 'a wait of each sort on the path of a picture',
    check: 'waits',
    files: {
      'engine/run/planted.ts':
        'export function planted(shared: Int32Array<SharedArrayBuffer>): void {\n  Atomics.wait(shared, 0, 0);\n}\n',
      'engine/gpu/planted.ts':
        'export function planted(device: GPUDevice, told: GPUComputePipelineDescriptor): GPUComputePipeline {\n  return device.createComputePipeline(told);\n}\n',
      'engine/load/planted.ts':
        'export async function planted(address: string): Promise<Response> {\n  return await fetch(address);\n}\n',
    },
    says: [
      'engine/run/planted.ts:2 uses Atomics.wait, which can hold up its whole thread',
      'engine/gpu/planted.ts:2 uses createComputePipeline, and the next picture waits until that shader is built. ' +
        'Use createComputePipelineAsync',
      'engine/load/planted.ts:1 uses an async function, where a picture is worked out',
      'engine/load/planted.ts:2 uses await, where a picture is worked out',
    ],
  },
  {
    name: 'a limit that differs from the page',
    check: 'limits',
    files: changed('docs/limits.md', /(?<=\| Held on the chip \| )\d+/, '1'),
    says: [
      `memory.chip.atMostMiB: docs/limits.md says 1, and limits/limits.json says ${limits.memory.chip.atMostMiB}`,
    ],
  },
  {
    name: 'a gate that differs from the page',
    check: 'gates',
    files: changed('docs/gates.md', /(?<=A jump of )[\d.]+(?= pixel or less)/, '99'),
    says: [`4.jumpPixels: docs/gates.md says 99, and tests/gates.json says ${gates[4].jumpPixels}`],
  },
  {
    name: 'a broken link',
    check: 'links',
    files: { 'docs/planted.md': '# Planted\n\nSee [the page](no-such-page.md).\n' },
    says: ['docs/planted.md:3 links to no-such-page.md. There is no file docs/no-such-page.md'],
  },
];

/** What is sound, and could be taken for a fault. The first copy holds all of it, and has to pass. */
const sound: Readonly<Record<string, string>> = {
  // A file from a laptop stays as its browser wrote it, however long it is, and it names what it likes.
  'docs/measurements/planted.json': JSON.stringify(
    { page: '/apps/rig/index.html', gapsMs: Array(200_000).fill(16.7) },
    null,
    2,
  ),
  // Whatever is built lies in a folder that git passes over, and is not ours to check.
  ...Object.fromEntries(
    [...here.text('.gitignore').matchAll(/^(\/?)((?!node_modules).+)\/$/gm)].map(([, atTheTop, folder]) => [
      `${atTheTop ? '' : 'apps/rig/'}${folder}/built.js`,
      'export const built = (a) => a.b;\n',
    ]),
  ),
  // The one folder of the loader that may take its time.
  'engine/load/fetcher/planted.ts':
    'export async function planted(address: string): Promise<ArrayBuffer> {\n  return (await fetch(address)).arrayBuffer();\n}\n',
  // More files of tests than there are workers to run them. Each finds the module that they share as if it were alone.
  'tests/planted/room.ts':
    'let held = 0;\n\nexport function take(): number {\n  held += 1;\n  return held;\n}\n',
  ...Object.fromEntries(
    Array.from({ length: availableParallelism() + 1 }, (_, at) => [
      `tests/planted/room-${at}.test.ts`,
      "import { expect, test } from 'vitest';\nimport { take } from './room.ts';\n\ntest('nothing is held yet', () => {\n  expect(take()).toBe(1);\n});\n",
    ]),
  ),
};

const PATIENCE = 120_000;

beforeAll(async () => {
  const { passed, said } = await verifyWith(sound);
  if (passed) return;
  throw new Error(`No fault was planted, because the command fails without one. Mend that first.\n\n${said}`);
}, PATIENCE);

test.concurrent.for(faults)(
  'the one command fails on $name',
  { timeout: PATIENCE },
  async ({ check, files, says }) => {
    const { passed, failed, said } = await verifyWith(files);
    expect(passed).toBe(false);
    expect(failed, said).toEqual([check]);
    for (const words of says) expect(said).toContain(words);
  },
);

test.for(checks)('a fault is planted for the check of $name', ({ name }) => {
  expect(faults.map((fault) => fault.check)).toContain(name);
});

/** A file with one test, which fails wherever it runs. */
function oneIsTwo(test: string): string {
  return `import { expect, test } from 'vitest';\n\n${test}('one is two', () => {\n  expect(1).toBe(2);\n});\n`;
}

/** A file that imports another, and the file that it imports. */
function across(from: string, path: string, to: string): Record<string, string> {
  return { [from]: `import '${path}';\n`, [to]: 'export {};\n' };
}

/** A real file of tests, in place of the one that stands in for it in a copy. */
function drawn(path: string): Record<string, string> {
  return { [path]: here.text(path) };
}

/** A file of this repository, with one passage changed. */
function changed(path: string, passage: string | RegExp, planted: string): Record<string, string> {
  const pieces = here.text(path).split(passage);
  if (pieces.length !== 2) throw new Error(`${path} should say "${passage}" once.`);
  return { [path]: pieces.join(planted) };
}
