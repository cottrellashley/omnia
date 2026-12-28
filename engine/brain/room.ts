import type { Table } from '../plan/room.ts';

/** An empty table of so many slots. */
export function tableOf(count: number): Table {
  /** The slot of each page that is held. The one that was in use the longest time ago comes first. */
  const slots = new Map<string, number>();
  /** The pages that have been in use since the picture started. They are the last ones in the table. */
  const inUse = new Set<string>();

  function use(page: string, slot: number): number {
    slots.delete(page);
    slots.set(page, slot);
    inUse.add(page);
    return slot;
  }

  /** A slot that is free, or that of the oldest page, which goes out. */
  function freed(): number | undefined {
    if (slots.size < count) return slots.size;
    const [oldest] = slots;
    if (!oldest || inUse.has(oldest[0])) return undefined;
    slots.delete(oldest[0]);
    return oldest[1];
  }

  return {
    slotOf: (page) => slots.get(page),
    start(restsOn) {
      inUse.clear();
      for (const page of restsOn) {
        const slot = slots.get(page);
        if (slot !== undefined) use(page, slot);
      }
    },
    letIn(page) {
      const slot = slots.get(page) ?? freed();
      return slot === undefined ? undefined : use(page, slot);
    },
  };
}
