import { expect, test } from 'vitest';
import type { Suits } from '../../contract/suits.ts';
import type { Life } from '../../contract/time/life.ts';
import type { KindOfGround, TypicalThing } from '../../contract/typical.ts';
import { type Facts, kindsAt, standingOn, suitedTo } from '../../kit/typical.ts';

const date = { day: 0, nanoseconds: 0 };
const AFTER = { start: { date: { day: 10, nanoseconds: 0 } } } as Life;

function kind(name: string, more: Partial<KindOfGround> = {}): KindOfGround {
  return { name, on: ['land'], onlyKnown: false, waves: [], covers: [], stands: [], ...more };
}

function facts(coldest: number, rain = 500, more: Partial<Facts> = {}): Facts {
  return { surface: 'land', climate: { coldest, warmest: coldest + 10, rain }, date, ...more };
}

const COLD = kind('cold', { coldest: { least: -50, most: 0 } });
const WARM = kind('warm', { coldest: { least: 0, most: 50 } });

test('well inside of its range a kind has all of the ground, and at the border two have half each', () => {
  const kinds = [COLD, WARM];
  expect(names(kindsAt({ kinds }, facts(-20)))).toEqual({ cold: 1 });
  expect(names(kindsAt({ kinds }, facts(0)))).toEqual({ cold: 0.5, warm: 0.5 });
  expect(names(kindsAt({ kinds }, facts(20)))).toEqual({ warm: 1 });
});

test('from one kind to the next the shares go over with no step', () => {
  let before = 0;
  for (let coldest = -4; coldest <= 4; coldest += 0.01) {
    const { warm = 0 } = names(kindsAt({ kinds: [COLD, WARM] }, facts(coldest)));
    expect(warm).toBeGreaterThanOrEqual(before);
    expect(warm - before).toBeLessThan(0.01);
    before = warm;
  }
  expect(before).toBe(1);
});

test('a kind lies only on its own surface, in its own time, and where somebody knows of it if it asks for that', () => {
  const kinds = [
    kind('ice', { on: ['ice on land'] }),
    kind('late', { life: AFTER }),
    kind('field', { onlyKnown: true }),
  ];
  expect(kindsAt({ kinds }, facts(0))).toEqual([]);
  expect(names(kindsAt({ kinds }, facts(0, 500, { surface: 'ice on land' })))).toEqual({ ice: 1 });
  expect(names(kindsAt({ kinds }, facts(0, 500, { known: [{ kind: 'field', share: 0.3 }] })))).toEqual({
    field: 1,
  });
});

test('what is known counts before the climate, unless none of it can be there', () => {
  const kinds = [COLD, WARM, kind('late', { life: AFTER })];
  const known = [
    { kind: 'cold', share: 0.25 },
    { kind: 'warm', share: 0.75 },
  ];
  expect(names(kindsAt({ kinds }, facts(30, 500, { known })))).toEqual({ warm: 0.75, cold: 0.25 });
  const never = [{ kind: 'late', share: 1 }];
  expect(names(kindsAt({ kinds }, facts(30, 500, { known: never })))).toEqual({ warm: 1 });
});

test('an ice sheet that is known lies on what a map shows as land', () => {
  const kinds = [WARM, kind('ice', { on: ['ice on land'] })];
  const known = [{ kind: 'ice', share: 1 }];
  expect(names(kindsAt({ kinds }, facts(30, 500, { known })))).toEqual({ ice: 1 });
  expect(names(kindsAt({ kinds }, facts(30)))).toEqual({ warm: 1 });
});

test('no rain at all suits what asks for none, and not what asks for some', () => {
  const dry: Suits = { rain: { least: 0, most: 100 } };
  expect(suitedTo(dry, { coldest: 0, warmest: 0, rain: 0 })).toBe(1);
  expect(suitedTo({ rain: { least: 100, most: 900 } }, { coldest: 0, warmest: 0, rain: 0 })).toBe(0);
});

test('of the things of a sort those stand that suit the place and the date, each as often as it is met', () => {
  const thing = (name: string, more: Partial<TypicalThing>) => {
    const size = { least: 1, most: 2 };
    return { name, look: name, material: 'wood', sort: 'tree', high: size, wide: size, often: 1, ...more };
  };
  const things = [
    thing('oak', { often: 3 }),
    thing('birch', {}),
    thing('palm', { coldest: { least: 10, most: 50 } }),
    thing('later', { life: AFTER }),
    thing('stone', { sort: 'stone' }),
  ];
  expect(names(standingOn({ things }, { sort: 'tree' }, facts(-5)))).toEqual({ oak: 0.75, birch: 0.25 });
});

function names(all: readonly { readonly of: { readonly name: string }; readonly share: number }[]) {
  return Object.fromEntries(all.map(({ of, share }) => [of.name, share]));
}
