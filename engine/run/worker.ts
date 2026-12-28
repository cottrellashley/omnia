import { keepChip } from '../gpu/keep.ts';
import { partsFor } from './open.ts';
import { runEngine } from './run.ts';
import { openScreen } from './screen.ts';
import { whenStarted } from './threads.ts';

/* The worker of the engine, and the one place that joins its parts. */

whenStarted(({ canvas, port, fetchers }) => {
  runEngine(port, (opening) => {
    if (opening.followStays) {
      return partsFor(opening, fetchers, undefined, (stayEvent) => port.postMessage({ stayEvent }));
    }
    const kept = keepChip(
      (chip) => openScreen(chip, canvas),
      (notice) => port.postMessage(notice),
    );
    return partsFor(opening, fetchers, () => kept.built);
  });
});
