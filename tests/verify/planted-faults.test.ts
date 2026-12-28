import { beforeAll, expect, test } from 'vitest';
import { checks } from '../../tools/verify/checks.ts';
import { here, verifyWith } from './repositories.ts';

/** A fault that is planted in a copy of this repository, to see that the one command catches it. */
interface Fault {
  readonly name: string;
  /** The one check that must fail. */
  readonly check: string;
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
    name: 'a failing test',
    check: 'tests',
    files: {
      'tests/planted.test.ts':
        "import { expect, test } from 'vitest';\n\ntest('one is two', () => {\n  expect(1).toBe(2);\n});\n",
    },
    says: ['tests/planted.test.ts > one is two', 'expected 1 to be 2'],
  },
  {
    name: 'a shader that does not build',
    check: 'software chip',
    files: {
      ...changed('engine/gpu/ball.wgsl', 'fwidth(away)', 'fwidth(a_way)'),
      ...drawn('tests/gpu/ball.chip.test.ts'),
    },
    says: ["engine/gpu/ball.wgsl:36:50 unresolved value 'a_way'"],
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
    name: 'an import across line 1, from content to what is told on top',
    check: 'folders',
    files: { 'content/planted.yaml': 'shown-by: ../top/planted.yaml\n', 'top/planted.yaml': 'words: none\n' },
    says: [
      'content/planted.yaml:1 uses top/planted.yaml',
      'Folder line 1 says: "Content never uses the engine',
    ],
  },
  {
    name: 'an import across line 2, from one stage to another',
    check: 'folders',
    files: across(
      'engine/stages/surface/planted.ts',
      '../specimen/other.ts',
      'engine/stages/specimen/other.ts',
    ),
    says: [
      'engine/stages/surface/planted.ts:1 uses engine/stages/specimen/other.ts',
      'Folder line 2 says: "A stage never uses another stage."',
    ],
  },
  {
    name: 'an import across line 3, from the brain to the chip',
    check: 'folders',
    files: across('engine/brain/planted.ts', '../gpu/other.ts', 'engine/gpu/other.ts'),
    says: [
      'engine/brain/planted.ts:1 uses engine/gpu/other.ts',
      'Folder line 3 says: "The brain never touches the chip."',
    ],
  },
  {
    name: 'an import across line 4, from the site to the inside of the engine',
    check: 'folders',
    files: across('apps/omnia/planted.ts', '../../engine/brain/other.ts', 'engine/brain/other.ts'),
    says: [
      'apps/omnia/planted.ts:1 uses engine/brain/other.ts',
      'Folder line 4 says: "The site, and everything built on top, reaches the engine only through act."',
    ],
  },
  {
    name: 'an import across line 5, from the cook to the engine',
    check: 'folders',
    files: across('cook/planted.ts', '../engine/plan/other.ts', 'engine/plan/other.ts'),
    says: [
      'cook/planted.ts:1 uses engine/plan/other.ts',
      'Folder line 5 says: "The cook never uses the engine. Only tools/prove joins them."',
    ],
  },
  {
    name: 'an import across line 6, from the loader to the brain',
    check: 'folders',
    files: across('engine/load/planted.ts', '../brain/other.ts', 'engine/brain/other.ts'),
    says: [
      'engine/load/planted.ts:1 uses engine/brain/other.ts',
      'Folder line 6 says: "Only engine/run joins the parts of the engine."',
    ],
  },
  {
    name: 'an id in the engine',
    check: 'ids',
    files: { 'engine/brain/planted.ts': "export const planted = 'block:earth';\n" },
    says: ['engine/brain/planted.ts:1 names "block:earth", an id from the block'],
  },
  {
    name: 'a forbidden number in the engine',
    check: 'our world',
    files: { 'engine/brain/planted.ts': 'export const planted = 6_371_000;\n' },
    says: ['engine/brain/planted.ts:1 holds 6371000, the radius of the Earth in m'],
  },
  {
    name: 'a limit that differs from the page',
    check: 'limits',
    files: changed('docs/limits.md', '| Held on the chip | 512 MiB |', '| Held on the chip | 768 MiB |'),
    says: ['memory.chip.atMostMiB: docs/limits.md says 768, and limits/limits.json says 512'],
  },
  {
    name: 'a gate that differs from the page',
    check: 'gates',
    files: changed('docs/gates.md', 'A jump of 0.25 pixel or less', 'A jump of 0.75 pixel or less'),
    says: ['4.jumpPixels: docs/gates.md says 0.75, and tests/gates.json says 0.25'],
  },
  {
    name: 'a broken link',
    check: 'links',
    files: { 'docs/planted.md': '# Planted\n\nSee [the page](no-such-page.md).\n' },
    says: ['docs/planted.md:3 links to no-such-page.md. There is no file docs/no-such-page.md'],
  },
];

const PATIENCE = 120_000;

beforeAll(async () => {
  const { passed, said } = await verifyWith({});
  if (passed) return;
  throw new Error(`No fault was planted, because this repository has one already. Mend it first.\n\n${said}`);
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

/** A file that imports another, and the file that it imports. */
function across(from: string, path: string, to: string): Record<string, string> {
  return { [from]: `import '${path}';\n`, [to]: 'export {};\n' };
}

/** A real file of tests, in place of the one that stands in for it in a copy. */
function drawn(path: string): Record<string, string> {
  return { [path]: here.text(path) };
}

/** A file of this repository, with one passage changed. */
function changed(path: string, passage: string, planted: string): Record<string, string> {
  const pieces = here.text(path).split(passage);
  if (pieces.length !== 2) throw new Error(`${path} should say "${passage}" once.`);
  return { [path]: pieces.join(planted) };
}
