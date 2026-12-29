import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { Building, Style } from '../../contract/buildings.ts';
import type { Ground } from '../../contract/ground.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { buildingsOn } from '../../cook/ground/buildings.ts';
import { codeOf } from '../../cook/version.ts';
import type { Crew } from '../../cook/work/crew.ts';
import { keptIn } from '../../cook/work/kept.ts';
import { doStep } from '../../cook/work/steps.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { noMemory } from './cooked.ts';
import { laidIn } from './laid.ts';

/* What the long steps of a town gave, kept in a folder from one cook to the next. */

let folder: string;
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'omnia-kept-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

/** The town of the tiny world, and the same houses once more two kilometres to the east. */
const WORLD = withGround(tinyWorld('one'), (ground) => ({
  ...ground,
  clusters: { size: 120, gaps: 20, upTo: 30 },
  buildings: [...ground.buildings, ...ground.buildings.map(movedEast)],
}));

function movedEast(building: Building): Building {
  const { outline, yards } = building;
  const moved = (ring: Building['outline']) => ring.map(([x, y]) => [x + 2_000, y] as const);
  return { ...building, outline: moved(outline), ...(yards && { yards: yards.map(moved) }) } as Building;
}

function withGround(world: World, change: (ground: Ground) => Ground): World {
  return { ...world, parts: world.parts.map((part) => (part.kind === 'ground' ? change(part) : part)) };
}

/** Everything that stands in the town, made by a program that has just begun, and how many steps it had to do. */
async function standingIn(world: World, steps = folder, tidy = false) {
  const block = blockOf(world);
  const [{ ground }] = laidIn(block) as [ReturnType<typeof laidIn>[number]];
  const ball = block.thing(ground.of).parent as string;
  let done = 0;
  const crew: Crew = {
    work(name, given) {
      done += 1;
      return doStep(name, given);
    },
    dismiss: async () => {},
  };
  const memory = keptIn(steps, crew, noMemory());
  const stands = await buildingsOn(block, ball, memory);
  if (tidy) memory.tidy();
  return { standing: stands.flatMap(({ value }) => value.standing), done };
}

describe('a town whose steps are kept in a folder', { timeout: 60_000 }, () => {
  let first: Awaited<ReturnType<typeof standingIn>>;
  beforeEach(async () => {
    rmSync(folder, { recursive: true });
    first = await standingIn(WORLD);
  });

  test('is the town that a cook without a memory makes', async () => {
    const block = blockOf(WORLD);
    const [{ ground }] = laidIn(block) as [ReturnType<typeof laidIn>[number]];
    const plain = await buildingsOn(block, block.thing(ground.of).parent as string, noMemory());
    expect(first.standing.length).toBeGreaterThan(0);
    expect(first.standing).toEqual(plain.flatMap(({ value }) => value.standing));
  });

  test('is made again without any step', async () => {
    expect(first.done).toBeGreaterThan(4);
    const again = await standingIn(WORLD);
    expect(again.standing).toEqual(first.standing);
    expect(again.done).toBe(0);
  });

  test('takes no more than the steps near a house that has changed', async () => {
    const taller = withGround(WORLD, (ground) => {
      const [house, ...others] = ground.buildings as [Building, ...Building[]];
      return { ...ground, buildings: [{ ...house, height: house.height + 1 }, ...others] };
    });
    const { standing, done } = await standingIn(taller);
    expect(done).toBeGreaterThan(0);
    expect(done).toBeLessThanOrEqual(first.done / 2);
    expect(standing).toEqual((await standingIn(taller, join(folder, 'clean'))).standing);
  });

  test('takes no step at all for another colour, or for a style that no house near by has', async () => {
    const painted = withGround(WORLD, (ground) => {
      const [style] = ground.styles as [Style];
      const buildings = ground.buildings.map((house) => ({ ...house, wallColour: '#a04020' }));
      const grand = { ...style, name: 'a grand one', roof: { shape: 'flat', look: 'gravel' } } as Style;
      return { ...ground, buildings, styles: [grand, ...ground.styles] };
    });
    const { standing, done } = await standingIn(painted);
    expect(done).toBe(0);
    expect(standing).toEqual((await standingIn(painted, join(folder, 'clean'))).standing);
    expect(standing).not.toEqual(first.standing);
  });

  test('forgets what nobody has asked for', async () => {
    const all = readdirSync(folder).length;
    const half = withGround(WORLD, (ground) => {
      return { ...ground, buildings: ground.buildings.slice(0, ground.buildings.length / 2) };
    });
    await standingIn(half, folder, true);
    expect(readdirSync(folder).length).toBeLessThan(all);
    expect((await standingIn(half)).done).toBe(0);
  });

  test('takes a step again whose file never got its name', async () => {
    const [file = ''] = readdirSync(folder);
    const path = join(folder, file);
    writeFileSync(`${path}.unfinished`, readFileSync(path).subarray(0, 10));
    rmSync(path);
    const again = await standingIn(WORLD);
    expect(again.done).toBe(1);
    expect(again.standing).toEqual(first.standing);
  });
});

describe('the word for the code of a step', () => {
  const FILES = {
    'step.ts': `import { a } from './part.ts';\nimport type { B } from './types.ts';\nimport limits from './limits.json' with { type: 'json' };\n`,
    'part.ts': `import {\n  c,\n  type D,\n} from './deep.ts';\nexport const a = c;\n`,
    'deep.ts': `export * from './deeper.ts';\nexport const c = 1;\n`,
    'deeper.ts': `export const d = 1;\n`,
    'types.ts': `export type B = 1;\n`,
    'limits.json': `{ "most": 1 }\n`,
    'other.ts': `export const e = 1;\n`,
  };
  /** The word after one of the files has changed. */
  function wordWith(changed?: keyof typeof FILES): string {
    const code = join(folder, 'code');
    mkdirSync(code, { recursive: true });
    for (const [name, text] of Object.entries(FILES)) {
      writeFileSync(join(code, name), name === changed ? text.replaceAll('1', '2') : text);
    }
    if (changed === 'step.ts') writeFileSync(join(code, changed), `${FILES[changed]}export const f = 1;\n`);
    if (changed === 'part.ts') writeFileSync(join(code, changed), `${FILES[changed]}export const f = 1;\n`);
    return codeOf(join(code, 'step.ts'));
  }

  test.each(['step.ts', 'part.ts', 'deep.ts', 'deeper.ts', 'limits.json'] as const)(
    'changes with %s',
    (name) => {
      expect(wordWith(name)).not.toBe(wordWith());
    },
  );

  test.each(['types.ts', 'other.ts'] as const)('does not change with %s', (name) => {
    expect(wordWith(name)).toBe(wordWith());
  });

  test('takes in all that raises a house', () => {
    // A change to how a roof is made has to make every house again.
    expect(codeOf('cook/ground/raise.ts')).not.toBe(codeOf('cook/ground/clusters.ts'));
    expect(() => codeOf('cook/ground/nowhere.ts')).toThrow();
  });
});
