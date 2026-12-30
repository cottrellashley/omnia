import type { PlanStart } from '../act/preload.ts';
import type { Start } from '../act/threads.ts';
import { keepChip } from '../gpu/keep.ts';
import { partsFor } from './open.ts';
import { startPlans } from './preload.ts';
import { runEngine } from './run.ts';
import { openScreen } from './screen.ts';
import { terrainSource } from './terrarium.ts';
import { whenStarted } from './threads.ts';

/* The worker of the engine, and the one place that joins its parts. */

whenStarted<Start | PlanStart>((start) => {
  if ('preload' in start) return startPlans(start);
  const { canvas, port, fetchers } = start;
  runEngine(port, (opening) => {
    if (opening.followStays) {
      return partsFor(opening, fetchers, undefined, (stayEvent) => port.postMessage({ stayEvent }));
    }
    const terrain = opening.terrain && terrainSource(opening.terrain);
    const kept = keepChip(
      (chip) => openScreen(chip, canvas, terrain),
      (notice) => port.postMessage(notice),
    );
    return partsFor(opening, fetchers, () => kept.built);
  });
});
