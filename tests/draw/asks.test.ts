import { expect, test } from 'vitest';
import { asksForAllLooks } from '../../engine/draw/asks.ts';
import type { Ball, Globe, Plan } from '../../engine/plan/plan.ts';
import { FIRST_LOOKS } from '../../kit/looks/looks.ts';

/** As much of a plan as is asked for its looks. */
const planWith = (ball?: Partial<Ball>, layers: readonly string[] = []) => {
  const things = [{}, ...(ball ? [{ ball: { layers: [], ...ball } }] : [])];
  const globes = [{ layers: layers.map((look) => ({ look })) } as unknown as Globe];
  return { things, globes } as unknown as Plan;
};
const layered = (...looks: readonly string[]) => looks.map((look) => ({ look }) as Ball['layers'][number]);

test('a world of sea, land and ice under its star is drawn in the first looks', () => {
  expect(FIRST_LOOKS.toSorted()).toEqual(['ice', 'land', 'sea', 'star']);
  expect(asksForAllLooks(planWith())).toBe(false);
  expect(asksForAllLooks(planWith({ look: 'star' }))).toBe(false);
  const from = { look: 'ice', gone: 0.5 };
  expect(asksForAllLooks(planWith({ look: 'sea', from, layers: layered('land') }, ['ice', 'land']))).toBe(
    false,
  );
});

test('any other look is waited for, wherever it lies', () => {
  for (const plan of [
    planWith({ look: 'banded gas' }),
    planWith({ look: 'sea', from: { look: 'molten', gone: 0.5 } }),
    planWith({ look: 'sea', layers: layered('land', 'bare land') }),
    planWith({ look: 'sea', layers: layered('land') }, ['land', 'bare land']),
  ]) {
    expect(asksForAllLooks(plan)).toBe(true);
  }
});
