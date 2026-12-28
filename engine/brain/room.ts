import type { Table, WeighedTable } from '../plan/room.ts';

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

  /** Whether a page needs nobody else to go out: it has a slot, or one is free. */
  function hasRoomFor(page: string): boolean {
    return slots.has(page) || slots.size < count;
  }

  /** The oldest page and its slot, where it may go out. */
  function oldest(): readonly [page: string, slot: number] | undefined {
    const [first] = slots;
    return first && !inUse.has(first[0]) ? first : undefined;
  }

  /** A slot that is free, or that of the oldest page, which goes out. */
  function freed(): number | undefined {
    if (slots.size < count) return slots.size;
    const [page, slot] = oldest() ?? [];
    if (page !== undefined) slots.delete(page);
    return slot;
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
    hasPlaceFor: (page) => hasRoomFor(page) || oldest() !== undefined,
    wouldGoOut: (page) => (hasRoomFor(page) ? undefined : oldest()?.[0]),
  };
}

/** An empty table for pages that take so many bytes in all, of which none takes more than `heaviest`. */
export function weighedTableOf(most: number, heaviest: number): WeighedTable {
  /** What each page takes that is held. The one that was in use the longest time ago comes first. */
  const held = new Map<string, number>();
  /** The pages that have been in use since the picture started. They are the last ones in the table. */
  const inUse = new Set<string>();
  let [bytes, bytesInUse] = [0, 0];

  function use(page: string): void {
    const own = held.get(page);
    if (own === undefined) return;
    held.delete(page);
    held.set(page, own);
    if (!inUse.has(page)) bytesInUse += own;
    inUse.add(page);
  }

  /** Lets the oldest pages go until there is room for so many bytes. */
  function freed(room: number): readonly string[] {
    const out: string[] = [];
    for (const [page, own] of held) {
      if (bytes + room <= most) break;
      held.delete(page);
      bytes -= own;
      out.push(page);
    }
    return out;
  }

  return {
    get bytes() {
      return bytes;
    },
    has: (page) => held.has(page),
    start(restsOn) {
      inUse.clear();
      bytesInUse = 0;
      for (const page of restsOn) use(page);
    },
    use,
    hasPlaceFor: (page) => held.has(page) || bytesInUse + heaviest <= most,
    letIn(page, own) {
      const isHeld = held.has(page);
      if (!isHeld && bytesInUse + own > most) return undefined;
      const out = isHeld ? [] : freed(own);
      if (!isHeld) {
        held.set(page, own);
        bytes += own;
      }
      use(page);
      return out;
    },
    drop(page) {
      const own = held.get(page) ?? 0;
      held.delete(page);
      bytes -= own;
      if (inUse.delete(page)) bytesInUse -= own;
    },
  };
}
