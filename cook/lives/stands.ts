import { bridgesOn } from '../ground/bridges.ts';
import { buildingsOn } from '../ground/buildings.ts';
import { crowdsOn } from '../ground/crowds.ts';
import { patchesOn } from '../ground/patches.ts';
import { type Stands, together } from './standing.ts';

/** Everything that the recipes put on the ground of a thing. Each kind that stands or lies there for some time is asked. */
export const standsOn: Stands = async (block, of, memory) => {
  const all = [
    ...(await buildingsOn(block, of, memory)),
    ...(await bridgesOn(block, of, memory)),
    ...(await patchesOn(block, of, memory)),
    ...(await crowdsOn(block, of, memory)),
  ];
  return [...Map.groupBy(all, ({ value }) => value.plate).values()].map(together);
};
