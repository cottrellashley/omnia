import { expect, test } from 'vitest';
import { misnamed } from '../../tools/verify/test-files.ts';
import { holding } from './repositories.ts';

const TEST = "import { expect, test } from 'vitest';\n\ntest('one is one', () => expect(1).toBe(1));\n";
const DRAWS = "import { startBrowser } from '../../tools/browser/browser.ts';\n";

test.for([
  ['tests/brain/choose-test.ts', 'tests/brain/choose.test.ts'],
  ['tests/brain/pins.tests.ts', 'tests/brain/pins.test.ts'],
  ['tests/gpu/moon.test.chip.ts', 'tests/gpu/moon.chip.test.ts'],
  ['engine/brain/choose.ts', 'engine/brain/choose.test.ts'],
  ['tests/test.ts', 'tests/test.test.ts'],
] as const)('the tests in %s would never run', ([path, right]) => {
  expect(misnamed(holding({ [path]: TEST }))).toEqual([
    `${path} holds tests, and under that name they never run. Call it ${right}.`,
  ]);
});

test.for([
  ['tests/gpu/moon.test.ts', 'tests/gpu/moon.chip.test.ts'],
  ['tests/gpu/moon.chip.spec.ts', 'tests/gpu/moon.chip.test.ts'],
  ['tests/gpu/moon.ts', 'tests/gpu/moon.chip.test.ts'],
] as const)('%s draws, and its name does not say so', ([path, right]) => {
  expect(misnamed(holding({ [path]: DRAWS + TEST }))).toEqual([
    `${path} opens the browser, and by its name it is not among the tests that draw. Call it ${right}.`,
  ]);
});

test('a sound name is let through, and so is a file that only helps', () => {
  const files = {
    'tests/brain/choose.test.ts': TEST,
    'tests/brain/choose.spec.ts': TEST.replace('{ expect, test }', '* as vitest'),
    'tests/gpu/moon.chip.test.ts': DRAWS + TEST,
    'tests/gpu/open.ts': `${DRAWS}import { vi } from 'vitest';\n`,
    'tests/verify/planted.ts': `export const planted = ${JSON.stringify(TEST)};\n`,
    'docs/page.md': TEST,
  };
  expect(misnamed(holding(files))).toEqual([]);
});
