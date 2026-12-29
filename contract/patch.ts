import { holdsNothing } from './footprints.ts';
import { type Offset, offset } from './plane.ts';
import { andThen, list, type Reader, say } from './reading.ts';

/** The line round a patch of ground, by its corners in order. The last one leads back to the first. */
export const patch: Reader<readonly Offset[]> = andThen(list(offset, 3), (outline, given) => {
  if (!holdsNothing(outline)) return outline;
  const said =
    'Nothing lies inside this line. Give the corners in order. Something long and thin is given as "along", with a "width".';
  return say(given, said);
});
