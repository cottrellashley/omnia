import { keepChip } from '../gpu/keep.ts';
import { partsFor } from './open.ts';
import { runEngine } from './run.ts';
import { whenStarted } from './threads.ts';

/* The worker of the engine, and the one place that joins its parts. */

whenStarted(({ port, fetchers }) => {
  runEngine(port, (opening) => partsFor(opening, fetchers));
  // Nothing is drawn before change 12, so nothing has to be built on the chip.
  keepChip(
    async () => 'nothing yet',
    (notice) => port.postMessage(notice),
  );
});
