import { describe, expect, test } from 'vitest';
import { type Asking, goBefore, MINUTES_TO_MERGE } from '../../tools/merge/order.ts';

const NOW = new Date('2026-12-28T19:00:00Z');
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000);

function asking(number: number, more: Partial<Asking> = {}): Asking {
  const usual = { title: `Change ${number}`, isDraft: false, lines: 100, checks: 'green' } as const;
  return { number, ...usual, ready: minutesAgo(5), ...more };
}

const always = () => true;
const numbersOf = (some: readonly Asking[]) => some.map(({ number }) => number);

describe('of two pull requests that clash', () => {
  const own = asking(9);

  test('the larger one goes first', () => {
    const others = [asking(3, { lines: 99 }), asking(4, { lines: 101 }), asking(12, { lines: 5000 })];
    expect(numbersOf(goBefore(own, others, NOW, always))).toEqual([4, 12]);
  });

  test('the older one goes first where both are as large', () => {
    expect(numbersOf(goBefore(own, [asking(8), asking(10)], NOW, always))).toEqual([8]);
  });

  test('never do both wait for each other', () => {
    const some = [asking(1), asking(2), asking(3, { lines: 7 }), asking(4, { lines: 7000 })];
    for (const one of some) {
      for (const other of some) {
        if (one === other) continue;
        const waits = [goBefore(one, [other], NOW, always), goBefore(other, [one], NOW, always)];
        expect(waits.map(({ length }) => length).sort()).toEqual([0, 1]);
      }
    }
  });
});

describe('a larger one keeps nobody waiting', () => {
  const own = asking(9);
  const large = { lines: 5000 };

  test('if the two do not clash', () => {
    expect(goBefore(own, [asking(3, large)], NOW, () => false)).toEqual([]);
  });

  test.each([
    ['if it is a draft', { isDraft: true }],
    ['if one of its checks failed', { checks: 'failed' }],
    ['once it has been green for some time', { ready: minutesAgo(MINUTES_TO_MERGE) }],
  ] as const)('%s', (_, more) => {
    expect(goBefore(own, [asking(3, { ...large, ...more })], NOW, always)).toEqual([]);
  });

  test('and does so while its checks run, however long they stand in line', () => {
    const running = asking(3, { ...large, checks: 'running', ready: minutesAgo(60) });
    expect(goBefore(own, [running], NOW, always)).toEqual([running]);
  });
});
