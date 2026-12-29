import { posix } from 'node:path';
import { describe, expect, test } from 'vitest';
import { importsIn } from '../../tools/verify/imports.ts';
import { BY_THEIR_TESTS } from '../../tools/verify/left-to-main.ts';
import { restsOn } from '../../tools/verify/rests-on.ts';
import { here, holding } from './repositories.ts';

/* A pull request leaves some shares to main where it changes nothing that their tests rest on. So nothing may be missed. */

describe('a file rests on', () => {
  const made = holding({
    'tests/a.test.ts': [
      "import { one } from '../engine/one.ts';",
      "const page = await browser.open('tests/page/index.html');",
      `const recipe = new URL(\`./worlds/\${name}/\`, import.meta.url);`,
      "const root = resolve(import.meta.dirname, '../..');",
      "const looks = import.meta.glob('../kit/looks/*.ts');",
      "const why = 'and/or', no = 'tests';",
    ].join('\n'),
    'engine/one.ts': "import text from './one.wgsl?raw';\nimport type { Two } from './two.ts';",
    'engine/one.wgsl': 'fn one() {}',
    'engine/two.ts': "import { one } from './one.ts';",
    'engine/three.ts': "import { one } from './one.ts';",
    'tests/page/index.html': '<script type="module" src="./draws.ts"></script>',
    'tests/page/draws.ts': '',
    'tests/worlds/small/world.yaml': 'name: small',
    'kit/looks/sand.ts': "import '../sands/wind.ts';",
    'kit/sands/wind.ts': '',
    'kit/sands/rain.ts': '',
    'docs/page.md': '[a test](../tests/a.test.ts)',
  });
  const rests = restsOn(['tests/a.test.ts'], made);

  test.for([
    ['itself', 'tests/a.test.ts'],
    ['what it imports', 'engine/one.ts'],
    ['the text of a shader that this brings in', 'engine/one.wgsl'],
    ['what this takes only a type from', 'engine/two.ts'],
    ['a page that it opens, by its name from the root', 'tests/page/index.html'],
    ['the code of that page', 'tests/page/draws.ts'],
    ['all in a folder whose name is worked out', 'tests/worlds/small/world.yaml'],
    ['all that a pattern brings in', 'kit/looks/sand.ts'],
    ['what these import', 'kit/sands/wind.ts'],
    ['a file that is new in such a folder, or gone', 'kit/looks/snow.ts'],
  ])('%s', ([, path = '']) => {
    expect(rests(path)).toBe(true);
  });

  test.for([
    ['what uses the same as it does', 'engine/three.ts'],
    ['what nothing names', 'kit/sands/rain.ts'],
    ['a page of ours that speaks of it', 'docs/page.md'],
    ['all there is, where only the root is named', 'package.json'],
  ])('and not on %s', ([, path = '']) => {
    expect(rests(path)).toBe(false);
  });
});

test.for([...new Set(Object.values(BY_THEIR_TESTS))])(
  'nothing that the tests in %s import is missed',
  (folder) => {
    const known = new Set(here.files);
    const tests = here.files.filter((path) => path.startsWith(folder) && path.endsWith('.test.ts'));
    const rests = restsOn(tests, here);
    const code = here.files.filter((path) => rests(path) && path.endsWith('.ts'));
    expect(code.length).toBeGreaterThan(tests.length);
    const missed = code.flatMap((path) => {
      return importsIn(path, here.text(path)).flatMap(({ names = '' }) => {
        const brought = posix.join(posix.dirname(path), names.replace(/\?.*$/, ''));
        return names.startsWith('.') && known.has(brought) && !rests(brought) ? [`${path}: ${names}`] : [];
      });
    });
    expect(missed).toEqual([]);
  },
);
