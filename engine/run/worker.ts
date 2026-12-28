import { keepChip } from '../gpu/keep.ts';
import { partsFor } from './open.ts';
import { runEngine } from './run.ts';
import { openScreen } from './screen.ts';
import { whenStarted } from './threads.ts';

/* The worker of the engine, and the one place that joins its parts. */

whenStarted(({ canvas, port, fetchers }) => {
  const kept = keepChip(
    (chip) => openScreen(chip, canvas),
    (notice) => port.postMessage(notice),
  );
  runEngine(port, (opening) => partsFor(opening, fetchers, () => kept.built));
});
