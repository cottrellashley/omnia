import { andThen, inside, list, name, number, oneOf, optional, type Reader, record, say } from './reading.ts';
import { type Terms, viewInRecipe } from './release.ts';
import type { View } from './view.ts';

/** A path of stops. The rig plays one to measure, a story is told along one, and the engine loads ahead along it. */
export interface Journey {
  readonly name: string;
  readonly stops: readonly Stop[];
}

export interface Stop {
  readonly view: View;
  /** How many seconds of watching the way here takes from the stop before. The first stop has no way here, and 0. */
  readonly leg: number;
  /** Whether the way here runs at one speed, or sets off and arrives gently. */
  readonly ease: 'steady' | 'gentle';
}

export function journey(terms: Terms): Reader<Journey> {
  const stop = record<Stop>({
    view: viewInRecipe(terms),
    leg: optional(
      number('a number of seconds, 0 or more', (seconds) => seconds >= 0),
      0,
    ),
    ease: optional(oneOf('steady', 'gentle'), 'gentle'),
  });
  return record<Journey>({
    name: { field: 'journey', reader: name },
    stops: andThen(list(stop, 2), (stops, given) => {
      const wrong = stops.findIndex(({ leg }, at) => leg > 0 !== at > 0);
      if (wrong < 0) return stops;
      return wrong === 0
        ? say(
            inside(given, 0, 'leg'),
            'A journey starts at its first stop, so no way leads there. Leave "leg" out.',
          )
        : say(
            inside(given, wrong, 'leg'),
            'Say how long the way to this stop takes: give a "leg" in seconds.',
          );
    }),
  });
}
