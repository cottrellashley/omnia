import { namesInTheKit } from '../looks.ts';
import type { Say } from './cook.ts';
import { worldAsked } from './recipes.ts';
import { describedBy, notCooked, notMadeYet } from './summary.ts';

/** Reads the recipes of a world and proves all that needs no page. It answers whether they are sound. */
export function check(given: readonly string[], say: Say): boolean {
  const asked = worldAsked('check', given, { check: namesInTheKit });
  if ('fault' in asked) {
    say(asked.fault);
    return false;
  }
  const { world, folder } = asked;
  say(`The recipes in ${folder} are sound. ${describedBy(world)}`);
  say('');
  for (const line of notMadeYet(world)) say(line);
  say(`\nNo page can hold these yet: ${notCooked(world).join('; ')}.`);
  return true;
}
