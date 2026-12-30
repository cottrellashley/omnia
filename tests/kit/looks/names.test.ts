import { expect, test } from 'vitest';
import { numberOfLook, piecesOfLooks } from '../../../kit/looks/looks.ts';
import { NAMES_OF_LOOKS } from '../../../kit/looks/names.ts';

test('the names that the cook lets through are those of the looks that shaders have, and no others', () => {
  const files = piecesOfLooks().map(({ file }) => file);
  for (const name of NAMES_OF_LOOKS) {
    expect(files).toContain(`kit/looks/${name.replaceAll(' ', '-')}.wgsl`);
    if (name !== 'plain') expect(numberOfLook(name), name).toBeGreaterThan(0);
  }
  // Each has a number of its own, and the first number that is left stands for no look.
  const numbers = NAMES_OF_LOOKS.map(numberOfLook);
  expect(numbers.toSorted((a, b) => a - b)).toEqual(numbers.map((_, at) => at));
  const code = piecesOfLooks().at(-1)?.code ?? '';
  expect(code.match(/case \d+:/g)).toHaveLength(NAMES_OF_LOOKS.length - 1);
});

test('the close shader samples once per family and has no references to omitted families', () => {
  const skin = (only?: string[]) => piecesOfLooks(only).at(-1)?.code ?? '';
  const full = skin();
  expect(full.match(/land_under\(/g)).toHaveLength(1);
  expect(full.match(/sea_with\(/g)).toHaveLength(1);
  for (const name of ['land', 'bare land', 'mild land', 'sea', 'shallow sea', 'sea under smoke']) {
    const fn = name.replaceAll(' ', '_');
    const family = name.includes('land') ? 'ground_style' : 'water_style';
    const pick = `case ${numberOfLook(name)}: { ${family} = ${fn}();`;
    expect(full).toContain(pick);
    expect(skin([name])).toContain(pick);
  }
  expect(skin(['mild land'])).not.toMatch(/water_style|sea_with/);
  expect(skin(['sea under smoke'])).not.toMatch(/ground_style|land_under/);
  expect(skin(['plain', 'valley ice'])).not.toMatch(/water_style|ground_style|land_under|sea_with/);
});
