import { describe, expect, test } from 'vitest';
import { Behind, type Part } from '../../engine/draw/behind.ts';
import type { Plan } from '../../engine/plan/plan.ts';

/** A plan that asks for some parts by their names, and for nothing else. */
const asking = (...names: readonly string[]) => ({ names }) as unknown as Plan;
/** Lets everything run that waits for nothing any more. */
const turn = () => new Promise((then) => setTimeout(then, 0));

/** Parts that are built when somebody says so, and a list of what was begun. A name that begins with "rare" is of a rare one. */
function made(...names: readonly string[]) {
  const begun: string[] = [];
  const ends = new Map<string, { done(): void; fail(fault: Error): void }>();
  const watched: Promise<void>[] = [];
  const parts = names.map((name): Part => {
    return {
      isIn: (plan) => (plan as unknown as { names: readonly string[] }).names.includes(name),
      ...(name.startsWith('rare') && { isRare: true }),
      build() {
        begun.push(name);
        return new Promise((done, fail) => ends.set(name, { done, fail }));
      },
    };
  });
  const behind = new Behind(parts, (work) => {
    watched.push(work);
    work.catch(() => undefined);
  });
  const done = async (name: string) => {
    ends.get(name)?.done();
    await turn();
  };
  return { behind, begun, done, ends, watched };
}

describe('what is built behind the pictures', () => {
  test('goes one after the other, in the order that it was given', async () => {
    const { behind, begun, done } = made('near', 'stars', 'ground');
    expect(begun).toEqual([]);
    behind.wants(asking());
    behind.wants(asking());
    expect(begun).toEqual(['near']);
    // No picture has to come for the next to begin.
    await done('near');
    expect(begun).toEqual(['near', 'stars']);
    await done('stars');
    await done('ground');
    expect(begun).toEqual(['near', 'stars', 'ground']);
  });

  test('begins at once where a picture asks for it, whatever is being built', async () => {
    const { behind, begun, done } = made('near', 'stars', 'ground', 'trees');
    behind.wants(asking('stars'));
    expect(begun).toEqual(['stars']);
    behind.wants(asking('ground', 'trees'));
    expect(begun).toEqual(['stars', 'ground', 'trees']);
    await done('stars');
    expect(begun).toHaveLength(3);
    await done('trees');
    await done('ground');
    expect(begun).toEqual(['stars', 'ground', 'trees', 'near']);
  });

  test('is missing from a picture that asks for it until it is built, and from no other', async () => {
    const { behind, done } = made('near', 'stars');
    expect(behind.has(asking())).toBe(true);
    behind.wants(asking('stars'));
    expect(behind.has(asking('stars'))).toBe(false);
    expect(behind.has(asking())).toBe(true);
    await done('stars');
    expect(behind.has(asking('stars'))).toBe(true);
    expect(behind.has(asking('stars', 'near'))).toBe(false);
  });

  test('can be waited for as a whole', async () => {
    const { behind, begun, done } = made('near', 'stars');
    behind.wants(asking());
    let isWhole = false;
    const whole = behind.all().then(() => {
      isWhole = true;
    });
    expect(begun).toEqual(['near', 'stars']);
    await done('stars');
    expect(isWhole).toBe(false);
    await done('near');
    await whole;
    expect(behind.has(asking('near', 'stars'))).toBe(true);
  });

  test('is left alone where it is rare, until a picture asks for it', async () => {
    const { behind, begun, done } = made('rare ice', 'near', 'rare sand');
    behind.wants(asking());
    await done('near');
    await behind.all();
    expect(begun).toEqual(['near']);
    behind.wants(asking('rare ice'));
    expect(begun).toEqual(['near', 'rare ice']);
    let isWhole = false;
    const whole = behind.all().then(() => {
      isWhole = true;
    });
    await turn();
    expect(isWhole).toBe(false);
    await done('rare ice');
    await whole;
    expect(begun).toEqual(['near', 'rare ice']);
    expect(behind.has(asking('rare ice'))).toBe(true);
    expect(behind.has(asking('rare sand'))).toBe(false);
  });

  test('tells whoever watches of a fault, and leaves what comes after it to a picture that asks for it', async () => {
    const { behind, begun, ends, watched } = made('near', 'stars', 'ground');
    behind.wants(asking());
    ends.get('near')?.fail(new Error('A shader is broken.'));
    await expect(watched[0]).rejects.toThrow('A shader is broken.');
    expect(begun).toEqual(['near']);
    behind.wants(asking('ground'));
    expect(begun).toEqual(['near', 'ground']);
  });
});
