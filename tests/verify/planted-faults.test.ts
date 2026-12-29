import { availableParallelism } from 'node:os';
import { beforeAll, expect, test } from 'vitest';
import limits from '../../limits/limits.json' with { type: 'json' };
import { checks } from '../../tools/verify/checks.ts';
import gates from '../gates.json' with { type: 'json' };
import { changed, here, verifyWith } from './repositories.ts';

/**
 * A fault that is planted in a copy of this repository, to see that the one command catches it. Each copy takes half a
 * minute. So all faults share one that a check finds by reading, and each has files that no other has. What is drawn is
 * drawn by the same code everywhere, so a fault in that has a copy to itself, where the command only draws.
 */
interface Fault {
  readonly name: string;
  /** The check that must fail, or the checks. No other may speak of the files of this fault. */
  readonly check: string | readonly string[];
  readonly files: Readonly<Record<string, string>>;
  /** What the command must say, so that its reader knows what is wrong and where. */
  readonly says: readonly string[];
}

const PHOTOGRAPHS = 'tests/photographs/photographs.chip.test.ts';

const faults: readonly Fault[] = [
  {
    name: 'the two sides of a clash that nobody has settled',
    check: 'clashes',
    files: {
      'docs/planted-clash.md': `# A page\n\n${'<'.repeat(7)} HEAD\nOne.\n${'='.repeat(7)}\nTwo.\n${'>'.repeat(7)} main\n`,
    },
    says: [
      'docs/planted-clash.md:3 is a mark that git left',
      'docs/planted-clash.md:7 is a mark that git left',
    ],
  },
  {
    name: 'a style fault',
    check: 'style',
    files: { 'contract/planted-style.ts': 'export const planted = "not the quotes we use"\n' },
    says: ['contract/planted-style.ts format', 'npm run fix'],
  },
  {
    name: 'a type fault that only strict mode sees',
    check: 'types',
    files: { 'contract/planted-type.ts': 'export const planted: string = null;\n' },
    says: ['contract/planted-type.ts(1,14)', "Type 'null' is not assignable to type 'string'"],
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
    check: ['software chip', 'photographs'],
    files: changed(
      'tools/browser/chrome.ts',
      'if (existsSync(path)) return path;',
      "if (path) throw new Error('The line is down.');",
    ),
    says: ['NOTHING WAS DRAWN, because no software chip starts on this machine', 'The line is down.'],
  },
  {
    name: 'a picture that is shifted by one pixel',
    check: 'photographs',
    files: {
      ...changed(
        'engine/gpu/ball.wgsl',
        'vec4f(at / ball.reach, 0, 1)',
        'vec4f(at / ball.reach + vec2f(2.0 / 320, 0), 0, 1)',
      ),
      ...drawn(PHOTOGRAPHS),
    },
    says: [
      'lit-ball is not the same as its last picture. It differs in',
      'tests/photographs/altered/lit-ball.png shows the last picture, the new one, and where they differ.',
      'run `npm run approve`, and say in the pull request why the picture changed',
    ],
  },
  {
    name: 'one step more in 8 bits over 1% of a picture',
    check: 'photographs',
    files: {
      ...changed(
        'engine/gpu/tone.wgsl',
        'textureLoad(light, vec2i(place.xy), 0).rgb)',
        'textureLoad(light, vec2i(place.xy), 0).rgb) + select(0, 1.0 / 255, place.y < 2)',
      ),
      ...drawn(PHOTOGRAPHS),
    },
    says: [
      'It differs in 640 of its 57,600 pixels, by up to 1 step in 8 bits.',
      'These lie in columns 0 to 319 and rows 0 to 1',
    ],
  },
  {
    name: 'a stack that has no last pictures',
    check: 'photographs',
    files: {
      ...changed('tests/photographs/last.ts', '`software-chip-', '`another-chip-'),
      ...drawn(PHOTOGRAPHS),
    },
    says: [
      'There is no last picture of lit-ball for this stack, another-chip-',
      'so nothing was compared. Run `npm run approve`, which makes one',
    ],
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
    files: { 'engine/brain/planted-id.ts': "export const planted = 'block:earth';\n" },
    says: ['engine/brain/planted-id.ts:1 names "block:earth", an id from the block'],
  },
  {
    name: 'a forbidden number in the engine, in the contract, and as a product in a shader',
    check: 'our world',
    files: {
      'engine/brain/planted-number.ts': 'export const planted = 6_371_000;\n',
      'contract/planted-number.ts': 'export const planted = 6_371_000;\n',
      'engine/gpu/planted.wgsl': 'const PLANTED = 24.0 * 60.0 * 60.0;\n',
    },
    says: [
      'engine/brain/planted-number.ts:1 holds 6371000, the radius of the Earth in m',
      'contract/planted-number.ts:1 holds 6371000, the radius of the Earth in m',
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
      'engine/load/planted-wait.ts':
        'export async function planted(address: string): Promise<Response> {\n  return await fetch(address);\n}\n',
    },
    says: [
      'engine/run/planted.ts:2 uses Atomics.wait, which can hold up its whole thread',
      'engine/gpu/planted.ts:2 uses createComputePipeline, and the next picture waits until that shader is built. ' +
        'Use createComputePipelineAsync',
      'engine/load/planted-wait.ts:1 uses an async function, where a picture is worked out',
      'engine/load/planted-wait.ts:2 uses await, where a picture is worked out',
    ],
  },
  {
    name: 'a function in a shader that a chip gets wrong',
    check: 'chips',
    files: { 'kit/shaders/planted.wgsl': 'fn planted(v: vec2f) -> u32 {\n  return pack2x16unorm(v);\n}\n' },
    says: ['kit/shaders/planted.wgsl:2 uses pack2x16unorm.', 'Round and shift by hand'],
  },
  {
    name: 'a power of e in a shader that nothing holds down',
    check: 'chips',
    files: { 'kit/shaders/planted-power.wgsl': 'fn planted(at: f32) -> f32 {\n  return tanh(2 * at);\n}\n' },
    says: ['kit/shaders/planted-power.wgsl:2 uses tanh.', 'Give it a clamp and nothing else'],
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
    files: { 'docs/planted-link.md': '# Planted\n\nSee [the page](no-such-page.md).\n' },
    says: ['docs/planted-link.md:3 links to no-such-page.md. There is no file docs/no-such-page.md'],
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

/** The checks that draw, and the share of the one command that has them both. */
const DRAWN = ['software chip', 'photographs'];
const SHARE_THAT_DRAWS = 'pictures';

beforeAll(async () => {
  const { passed, said } = await verifyWith(sound);
  if (passed) return;
  throw new Error(`No fault was planted, because the command fails without one. Mend that first.\n\n${said}`);
}, PATIENCE);

const checksFor = ({ check }: Fault): readonly string[] => [check].flat();
const isDrawn = (fault: Fault) => checksFor(fault).some((name) => DRAWN.includes(name));
const read = faults.filter((fault) => !isDrawn(fault));
let ofAllRead: ReturnType<typeof verifyWith> | undefined;

/** What the one command says of the copy that a fault is in. */
function answerOn(fault: Fault): ReturnType<typeof verifyWith> {
  if (isDrawn(fault)) return verifyWith(fault.files, SHARE_THAT_DRAWS);
  ofAllRead ??= verifyWith(allFilesOf(read));
  return ofAllRead;
}

test.concurrent.for(faults)('the one command fails on $name', { timeout: PATIENCE }, async (fault) => {
  const { passed, told } = await answerOn(fault);
  expect(passed).toBe(false);
  const beside = isDrawn(fault) ? [fault] : read;
  for (const [name, { failed, said }] of told) {
    expect(failed, said).toBe(beside.some((one) => checksFor(one).includes(name)));
    if (checksFor(fault).includes(name)) for (const words of fault.says) expect(said).toContain(words);
    else expect(Object.keys(fault.files).filter((path) => said.includes(path))).toEqual([]);
  }
});

/** The files of many faults, for one copy. */
function allFilesOf(all: readonly Fault[]): Record<string, string> {
  const paths = all.flatMap(({ files }) => Object.keys(files));
  const [twice] = paths.filter((path, at) => paths.indexOf(path) !== at);
  if (twice)
    throw new Error(`Two faults plant ${twice}, and they share a copy. Give each a file of its own.`);
  return Object.assign({}, ...all.map(({ files }) => files));
}

test.for(checks)('a fault is planted for the check of $name', ({ name }) => {
  expect(faults.flatMap(({ check }) => check)).toContain(name);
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
