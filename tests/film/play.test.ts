import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { pixelsTo, planOf } from '../../tools/film/steps.ts';

const PLANS = resolve(import.meta.dirname, '../../tools/film/plans');

describe('a plan of what a hand does on the page', () => {
  test.each(readdirSync(PLANS))('%s can be read', (name) => {
    expect(planOf(readFileSync(join(PLANS, name), 'utf8')).steps.length).toBeGreaterThan(1);
  });

  test('says which step it does not understand, and what there is', () => {
    const plan = { steps: [{ shot: 'first' }, { zoom: 3 }] };
    expect(() => planOf(JSON.stringify(plan))).toThrow('Step 2 has "zoom". There are point, click,');
  });

  test('says which value of a step it cannot use', () => {
    const plan = { steps: [{ to: '3 km' }] };
    expect(() => planOf(JSON.stringify(plan))).toThrow('Step 1 cannot use "3 km" as "to".');
  });

  test('without a step it is none', () => {
    expect(() => planOf('{ "steps": [] }')).toThrow('no "steps"');
  });
});

test('100 pixels of the wheel make a view 4.9% wider, and as many the other way undo that', () => {
  expect(pixelsTo(1000, 1049)).toBeCloseTo(100, 9);
  expect(pixelsTo(1049, 1000)).toBeCloseTo(-100, 9);
});
