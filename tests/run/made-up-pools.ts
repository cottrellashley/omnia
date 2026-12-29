import type { Pools } from '../../engine/draw/draw.ts';
import { Slots } from '../../engine/gpu/slots.ts';

/** What was written to the slots of some pools. */
export interface Written {
  readonly pools: Pools;
  /** The tables of what stands on the ground, by their slots. */
  readonly tables: Map<number, Uint8Array>;
  /** Each time that a tile of a picture was told what of its ground changes with the date, in order. */
  readonly times: (readonly [slot: number, numbers: Uint8Array])[];
}

/** The pools of a chip that is made up. They keep the tables that are written to them, and forget all else. */
export function madeUpPools(): Written {
  const tables = new Map<number, Uint8Array>();
  const times: [number, Uint8Array][] = [];
  const keeps = { write: (slot: number, table: Uint8Array) => tables.set(slot, table) };
  const forgets = { write: () => undefined };
  const grids = () => ({ pool: { ...forgets, slots: new Slots(4096) }, across: 1 });
  const pools = {
    tiles: grids(),
    looks: grids(),
    climates: grids().pool,
    heights: forgets,
    stays: keeps,
    faces: forgets,
    solids: forgets,
    pictures: {
      colour: forgets,
      ground: forgets,
      times: { write: (slot: number, numbers: Uint8Array) => times.push([slot, numbers]) },
    },
  };
  return { pools: pools as unknown as Pools, tables, times };
}
