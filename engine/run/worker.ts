import { keepChip } from '../gpu/keep.ts';
import type { Parts } from './parts.ts';
import { runEngine } from './run.ts';
import { whenStarted } from './threads.ts';

/*
 * The worker of the engine, and the one place that joins its parts. So far it keeps the chip and runs the loop. The
 * brain of change 9 and the pages of change 8 are wired in here once they are on main. Until then the root of a release
 * never comes, so the page goes on saying that the world is being opened.
 */

const nothing = () => {
  throw new Error('No release is here, so there is nothing to move about in.');
};

const NOTHING_YET: Parts = {
  takeIn: () => false,
  release: undefined,
  wayTo: () => undefined,
  moves: { aboutAt: nothing, chosen: nothing, turned: nothing, zoomed: nothing, dated: nothing },
  show: () => 'not here yet',
  moved: () => {},
};

whenStarted(({ port }) => {
  runEngine(port, () => NOTHING_YET);
  // Nothing is drawn before change 12, so nothing has to be built on the chip.
  keepChip(
    async () => 'nothing yet',
    (notice) => port.postMessage(notice),
  );
});
