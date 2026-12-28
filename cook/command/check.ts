import type { Say } from './cook.ts';
import { worldAsked } from './recipes.ts';
import { describedBy, emptyDates, notCooked } from './summary.ts';

/** Reads the recipes of a world and proves all that needs no page. It answers whether they are sound. */
export function check(given: readonly string[], say: Say): boolean {
  const asked = worldAsked('check', given);
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const { world, folder } = asked;
  say(`The recipes in ${folder} are sound. ${describedBy(world)}`);
  const empty = emptyDates(world);
  if (empty.length > 0) {
    say('\nThe zoom has nothing to show of these, at any width, until recipes say more:');
    for (const line of empty) say(`  ${line}`);
  }
  say(`\nNo page can hold these yet: ${notCooked(world).join('; ')}.`);
  return true;
}
