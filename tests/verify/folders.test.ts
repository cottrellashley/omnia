import { expect, test } from 'vitest';
import { type FolderTable, whyNot } from '../../tools/verify/folder-table.ts';
import { folders } from '../../tools/verify/folders.ts';
import { importsIn } from '../../tools/verify/imports.ts';
import { here, holding } from './repositories.ts';

const TABLE = 'tools/verify/folders.json';
const table: FolderTable = JSON.parse(here.text(TABLE));

/** What the check goes by: the page, the file made from it, and the list of packages. */
const settings = Object.fromEntries(
  ['docs/plan.md', TABLE, 'package.json'].map((path) => [path, here.text(path)]),
);

test.for([
  ['engine/run/loop.ts', 'engine/brain/choose.ts'],
  ['engine/run/loop.ts', 'engine/act/notices.ts'],
  ['engine/brain/choose.ts', 'limits/limits.json'],
  ['engine/draw/draw.ts', 'engine/stages/surface/ground.ts'],
  ['engine/stages/surface/ground.ts', 'engine/stages/surface/tile.ts'],
  ['engine/stages/surface/ground.ts', 'kit/shaders/noise.wgsl'],
  ['apps/omnia/page.ts', 'engine/act/commands.ts'],
  ['apps/omnia/page.ts', 'top/cues.yaml'],
  ['apps/rig/trial.ts', 'engine/gpu/device.ts'],
  ['apps/rig/journeys/films.ts', 'apps/look/films.ts'],
  ['tools/prove/crossing.ts', 'cook/reduce.ts'],
  ['tools/prove/crossing.ts', 'engine/draw/draw.ts'],
  ['tests/oracles/pin.ts', 'engine/brain/pin.ts'],
  ['content/earth.yaml', 'contract/words.json'],
] as const)('%s may use %s', ([from, to]) => {
  expect(whyNot(from, to, table)).toBeUndefined();
});

test.for([
  ['contract/time/date.ts', 'limits/limits.json', 'contract may use nothing of ours.'],
  ['kit/looks/ink.ts', 'cook/reduce.ts', 'kit may use only contract.'],
  ['engine/gpu/device.ts', 'contract/time/date.ts', 'engine/gpu may use nothing of ours.'],
  ['apps/rig/trial.ts', 'cook/reduce.ts', 'apps/rig may use only engine, contract, limits, apps/look.'],
  [
    'engine/draw/draw.ts',
    'apps/look/draw/ink.ts',
    'engine/draw may use only engine/gpu, engine/stages, engine/shared, engine/plan.',
  ],
  ['tools/browser/browser.ts', 'contract/time/date.ts', 'tools/browser may use nothing of ours.'],
  ['tools/verify/verify.ts', 'contract/time/date.ts', 'tools/verify may use only tools/browser.'],
] as const)('%s may not use %s, by the table alone', ([from, to, reason]) => {
  expect(whyNot(from, to, table)).toBe(reason);
});

/** The six lines, written out by hand and apart from the table: the ones that a use of one file by another crosses. */
function linesCrossed(from: string, to: string): number[] {
  const usesTheEngine = to.startsWith('engine/') && !from.startsWith('engine/');
  const joined = ['engine/act/', 'engine/brain/', 'engine/load/', 'engine/draw/', 'engine/run/'];
  const crossed = {
    1: from.startsWith('content/') && (usesTheEngine || to.startsWith('top/')),
    2: from.startsWith('engine/stages/') && to.startsWith('engine/stages/'),
    3: from.startsWith('engine/brain/') && to.startsWith('engine/gpu/'),
    4: /^(?:apps\/omnia|top)\//.test(from) && usesTheEngine && !to.startsWith('engine/act/'),
    5: from.startsWith('cook/') && usesTheEngine,
    6: /^engine\/(?!run\/)/.test(from) && joined.some((folder) => to.startsWith(folder)),
  };
  return Object.entries(crossed).flatMap(([line, is]) => (is ? [Number(line)] : []));
}

test('the table forbids whatever one of the six lines forbids, and the reason names a line', () => {
  const files = Object.keys(table.mayUse).flatMap((folder) =>
    folder === 'engine/stages' ? [`${folder}/surface/a.ts`, `${folder}/specimen/a.ts`] : [`${folder}/a.ts`],
  );
  let crossings = 0;
  for (const from of files) {
    for (const to of files.filter((file) => file !== from)) {
      const lines = linesCrossed(from, to);
      if (lines.length === 0) continue;
      crossings += 1;
      const reason = whyNot(from, to, table) ?? 'It may.';
      const named = lines.map((line) => `Folder line ${line} says: "${table.lines[line - 1]}"`);
      expect(
        named.some((line) => reason.endsWith(line)),
        `${from} uses ${to}, across line ${lines}. ${reason}`,
      ).toBe(true);
    }
  }
  expect(crossings).toBeGreaterThan(60);
});

test('a file may use everything that the table gives its folder', async () => {
  let uses = 0;
  const homes = Object.keys(table.mayUse).filter((folder) => folder !== 'docs');
  const kind = (folder: string) => (table.dataOnly.includes(folder) ? 'yaml' : 'ts');
  const files = homes.map((folder) => {
    const allowed = table.mayUse[folder] ?? [];
    const used = homes.filter(
      (home) => home !== folder && allowed.some((name) => name === '*' || `${home}/`.startsWith(`${name}/`)),
    );
    uses += used.length;
    const lines = used.map((home) => {
      const path = `${'../'.repeat(folder.split('/').length)}${home}/part.${kind(home)}`;
      return kind(folder) === 'ts' ? `import '${path}';` : `- ${path}`;
    });
    return [`${folder}/part.${kind(folder)}`, lines.join('\n')];
  });
  const { said, faults } = await folders.run(holding({ ...settings, ...Object.fromEntries(files) }));
  expect(faults).toEqual([]);
  expect(uses).toBeGreaterThan(60);
  expect(said).toContain(`${uses} imports`);
});

test.for([
  ["import thing from './a.ts';", './a.ts'],
  ["import './a.ts';", './a.ts'],
  ["import type { Thing } from './a.ts';", './a.ts'],
  ["import thing = require('./a.ts');", './a.ts'],
  ["export * from './a.ts';", './a.ts'],
  ["export { thing } from './a.ts';", './a.ts'],
  ["let thing: import('./a.ts').Thing;", './a.ts'],
  ["await import('./a.ts');", './a.ts'],
  ['await import(`./a.ts`);', './a.ts'],
  ["const thing = require('./a.ts');", './a.ts'],
  ["import.meta.resolve('./a.ts');", './a.ts'],
  ["import.meta.glob('./*.ts');", './*.ts'],
  ["new Worker(new URL('./a.ts', import.meta.url), { type: 'module' });", './a.ts'],
  ["new Worker('./a.ts');", './a.ts'],
  ["fetch(new URL('./a.wgsl', import.meta.url));", './a.wgsl'],
  ["importScripts('./a.ts');", './a.ts'],
  ['/// <reference path="./a.ts" />', './a.ts'],
  ["function late() {\n  return () => import('./a.ts');\n}", './a.ts'],
  [`await import(\`./\${name}.ts\`);`, undefined],
  ["await import('./' + name);", undefined],
] as const)('an import is found in: %s', ([code, names]) => {
  expect(importsIn('engine/run/loop.ts', code).map((found) => found.names)).toEqual([names]);
});

test('a comment, a word in quotes and an address on the web are no imports', () => {
  const code = `
    // import './a.ts';
    const words = "import './a.ts'";
    const address = new URL('https://example.com/a.ts');
    export const thing = 1;
  `;
  expect(importsIn('engine/run/loop.ts', code)).toEqual([]);
});

/** How the engine is started. Vite makes a file for the worker only where its address is written like this. */
const START = "new Worker(new URL('../run/worker.ts', import.meta.url), { type: 'module' });";
const WORKER = { 'engine/run/worker.ts': '' };

test.for<[string, Record<string, string>]>([
  [
    'a page of HTML that names a script beside it',
    { 'apps/omnia/index.html': '<script type="module" src="./page.ts"></script>', 'apps/omnia/page.ts': '' },
  ],
  ['the door of the engine, which starts its worker', { ...WORKER, 'engine/act/start.ts': START }],
  [
    'a stage that has a file and a folder',
    {
      'engine/stages/surface.ts': "import './surface/ground.ts';",
      'engine/stages/surface/ground.ts': "import '../surface.ts';",
    },
  ],
  [
    'a file from a laptop that names a page and a limit',
    {
      'docs/measurements/a.json': '{ "page": "/apps/rig/index.html", "limits": "limits/limits.json" }',
      'apps/rig/index.html': '',
      'limits/limits.json': '',
    },
  ],
  [
    'a comment that names a file, in a shader and in a recipe',
    {
      'kit/shaders/fog.wgsl': '// engine/run/loop.ts says when this is drawn.\nfn fog() {}\n',
      'content/earth.yaml': 'look: ink # as engine/run/loop.ts draws it\n',
      'engine/run/loop.ts': '',
    },
  ],
])('the check lets through %s', async ([, files]) => {
  expect((await folders.run(holding({ ...settings, ...files }))).faults).toEqual([]);
});

test.for<[string, string, string]>([
  ['imports the file of the worker', 'engine/act/start.ts', "import '../run/worker.ts';"],
  [
    'gives its address to something else',
    'engine/act/start.ts',
    "const address = new URL('../run/worker.ts', import.meta.url);",
  ],
  ['starts a worker from another file', 'engine/act/start.ts', START.replace('worker.ts', 'loop.ts')],
  ['starts it from another folder', 'engine/load/start.ts', START],
  ['starts it from the site', 'apps/omnia/start.ts', START.replace('../run', '../../engine/run')],
])('the check refuses code that %s', async ([, path, code]) => {
  const files = { ...settings, ...WORKER, 'engine/run/loop.ts': '', [path]: code };
  const { faults } = await folders.run(holding(files));
  expect(faults).toHaveLength(1);
  expect(faults[0]).toMatch(/^[\w/.]+:1 uses engine\/run\/(?:worker|loop)\.ts\. .* Folder line [46] says: /);
});

test.for<[string, Record<string, string>, string]>([
  ['code at the top', { 'loop.ts': '' }, 'loop.ts is code outside every folder. Move it into one.'],
  [
    'a folder that the table does not have',
    { 'helpers/loop.ts': '' },
    'helpers/loop.ts lies in no folder of the table in docs/plan.md',
  ],
  [
    'code among data',
    { 'content/earth.ts': '' },
    'content/earth.ts is code, and content/ holds data and no code.',
  ],
  [
    'a kind of file that it cannot read',
    { 'engine/gpu/noise.glsl': '' },
    'engine/gpu/noise.glsl is of a kind that this check cannot read.',
  ],
  [
    'a package that is not in package.json',
    { 'engine/gpu/device.ts': "\nimport 'three';" },
    'engine/gpu/device.ts:2 imports three, which is no package in package.json.',
  ],
  [
    'code from the web',
    { 'engine/gpu/device.ts': "import 'https://example.com/three.js';" },
    'engine/gpu/device.ts:1 imports https://example.com/three.js from the web.',
  ],
  [
    'an import that is worked out while the program runs',
    { 'engine/gpu/device.ts': "await import('../' + name);" },
    'engine/gpu/device.ts:1 works out what it imports while it runs',
  ],
  [
    'a recipe that names a file of the engine from the top of the repository',
    { 'content/earth.json': '{\n  "look": "/engine/shared/ink.wgsl"\n}', 'engine/shared/ink.wgsl': '' },
    'content/earth.json:2 uses engine/shared/ink.wgsl.',
  ],
  [
    'a tool in Python that opens a file of another folder',
    {
      'tools/gather/town.py': 'import json\nLIMITS = open("limits/limits.json")\n',
      'limits/limits.json': '{}',
    },
    'tools/gather/town.py:2 uses limits/limits.json.',
  ],
  [
    'a page of HTML that reaches past act',
    {
      'apps/omnia/index.html': '<script type="module" src="../../engine/run/loop.ts"></script>',
      'engine/run/loop.ts': '',
    },
    'apps/omnia/index.html:1 uses engine/run/loop.ts.',
  ],
  [
    'a table that was loosened in its file alone',
    {
      [TABLE]:
        settings[TABLE]?.replace('"engine/brain": ["contract"', '"engine/brain": ["*", "contract"') ?? '',
    },
    'mayUse.engine/brain: docs/plan.md says ["contract","limits","engine/plan"], and tools/verify/folders.json says ["*","contract","limits","engine/plan"].',
  ],
])('the check refuses %s', async ([, files, fault]) => {
  const { faults } = await folders.run(holding({ ...settings, ...files }));
  expect(faults[0]).toContain(fault);
});
