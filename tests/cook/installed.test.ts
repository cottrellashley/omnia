import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { installedSource, installedSurfaces, kindFiles } from '../../cook/modules/index-kinds.ts';
import { surfaces } from '../../cook/modules/index-surfaces.ts';

test('the checked-in index lists exactly the reviewed kinds. Run npm run modules after adding a kind', () => {
  const file = new URL('../../cook/modules/installed.ts', import.meta.url);
  expect(readFileSync(file, 'utf8')).toBe(installedSource(kindFiles()));
});

test('the cook and the renderer see the same installed surface shaders. Run npm run modules after adding one', () => {
  for (const { path, text } of installedSurfaces()) expect(readFileSync(path, 'utf8'), path).toBe(text);
});

test('only direct WGSL files with a first-line opt-in are linked into both registries', () => {
  const root = mkdtempSync(join(tmpdir(), 'omnia-looks-'));
  try {
    const folder = join(root, 'shaders');
    const child = join(folder, 'child');
    mkdirSync(child, { recursive: true });
    const code = '// Surface module 0.25 0 1\nfn snow_field(spot: Spot) -> Skin {}';
    writeFileSync(join(folder, 'snow-field.wgsl'), code);
    writeFileSync(join(folder, 'unused.wgsl'), `// Fragment\n${code}`);
    writeFileSync(join(child, 'hidden.wgsl'), code);
    writeFileSync(join(folder, 'other.ts'), code);
    symlinkSync(child, join(folder, 'linked.wgsl'), 'junction');
    const found = surfaces(folder);
    expect(found['surface-names.ts']).toContain('["snow field"]');
    expect(found['surface-looks.ts']).toContain("import code_snow_field from './snow-field.wgsl?raw';");
    expect(found['surface-looks.ts']).toContain(
      "  'snow field': { code: code_snow_field, afar: [0.25, 0, 1] }",
    );
    const link = join(root, 'link');
    symlinkSync(folder, link, 'junction');
    expect(() => surfaces(link)).toThrow(/directory/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a surface needs an unreserved name, three colour channels and a real matching function declaration', () => {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-looks-'));
  try {
    const header = '// Surface module 0.4 0.7 1';
    const fn = 'fn coast(spot: Spot) -> Skin {}';
    const file = join(folder, 'coast.wgsl');
    for (const code of [
      `// Surface module 1 0\n${fn}`,
      `// Surface module0 0 1\n${fn}`,
      `// Surface module 0 NaN 1\n${fn}`,
      `// Surface module 0 0 1.01\n${fn}`,
      `${header}\n// ${fn}`,
      `${header}\n/* /* nested */ ${fn} */`,
      `${header}\nfn other(spot: Spot) -> Skin {}`,
    ]) {
      writeFileSync(file, code);
      expect(() => surfaces(folder), code).toThrow(/Invalid surface in coast/);
    }
    rmSync(file);
    writeFileSync(join(folder, 'bare-rock.wgsl'), `${header}\nfn bare_rock(spot: Spot) -> Skin {}`);
    expect(() => surfaces(folder)).toThrow(/built-in look "bare rock"/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('discovery reads only direct TypeScript filenames without executing the code or following links', () => {
  const folder = mkdtempSync(join(tmpdir(), 'omnia-kinds-'));
  try {
    const modules = join(folder, 'kinds');
    mkdirSync(join(modules, 'helpers'), { recursive: true });
    const file = join(modules, 'coast-1.ts');
    writeFileSync(file, "throw new Error('never import a file while indexing it');");
    writeFileSync(join(modules, 'helpers', 'sea-1.ts'), '');
    writeFileSync(join(modules, 'notes.md'), '');
    writeFileSync(join(modules, 'coast-2.json'), '');
    expect(kindFiles(modules)).toEqual(['coast-1.ts']);
    // A directory junction also works without administrator permissions on Windows.
    symlinkSync(join(modules, 'helpers'), join(modules, 'alias-1.ts'), 'junction');
    expect(() => kindFiles(modules)).toThrow(/regular file.*alias-1\.ts/);
    const link = join(folder, 'link');
    symlinkSync(modules, link, 'junction');
    expect(() => kindFiles(link)).toThrow(/directory/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('multiple versions coexist and files in any order give the same static imports and sorted keys', () => {
  const files = ['sea-ice-10.ts', 'river-1.ts', 'sea-ice-2.ts'];
  const source = installedSource(files);
  expect(source).toBe(installedSource(files.toReversed()));
  expect(source).toContain("import kind_sea_ice_10 from './kinds/sea-ice-10.ts';");
  expect([...source.matchAll(/'([^']+\/\d+)':/g)].map((match) => match[1])).toEqual([
    'river/1',
    'sea-ice/2',
    'sea-ice/10',
  ]);
  expect(() => installedSource([...files, 'river-1.ts'])).toThrow(/Two files.*river\/1/);
});

test('paths, ambiguous names and noncanonical versions cannot enter generated code', () => {
  for (const file of [
    '../coast-1.ts',
    'coast-1.ts\n',
    "co'ast-1.ts",
    'Coast-1.ts',
    'coast--1.ts',
    'coast.ts',
    'coast-01.ts',
    'coast-0.ts',
    'coast-9007199254740992.ts',
  ]) {
    expect(() => installedSource([file]), file).toThrow(/Invalid kind/);
  }
});
