import type { PiecedRoom, PiecedTable, Stand, Table, WeighedTable } from '../plan/room.ts';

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

/** An empty table for pages that each stand in a slot, and on as many pieces as they need. */
export function piecedTableOf({ slots, blocks, inBlock }: PiecedRoom): PiecedTable {
  /** Where each page stands that is held, and when it was in use last. The one with the longest rest comes first. */
  const held = new Map<string, Stand & { readonly used: number }>();
  /** The pages that have been in use since the picture started. They are the last ones in the table. */
  const inUse = new Set<string>();
  /** How many of those stand in each block, and in how many blocks any does. */
  const usedIn = new Uint32Array(blocks);
  let blocksInUse = 0;
  /** Who stands on each piece. A page keeps a power of two of them from the others, and begins at a multiple of that. */
  const standsOn = new Array<string | undefined>(blocks * inBlock);
  const freeSlots = Array.from({ length: slots }, (_, at) => slots - 1 - at);
  let now = 0;

  const kept = (pieces: number) => 2 ** Math.ceil(Math.log2(Math.max(1, pieces)));

  function use(page: string): void {
    const stand = held.get(page);
    if (!stand) return;
    now += 1;
    held.delete(page);
    held.set(page, { ...stand, used: now });
    if (inUse.has(page)) return;
    inUse.add(page);
    const block = Math.floor(stand.first / inBlock);
    if (usedIn[block] === 0) blocksInUse += 1;
    usedIn[block] = (usedIn[block] as number) + 1;
  }

  /** The oldest page, where it may go out. */
  function oldest(): string | undefined {
    const [page] = held.keys();
    return page !== undefined && !inUse.has(page) ? page : undefined;
  }

  /** The lowest free place of so many pieces, or the one whose pages have all been out of use the longest. */
  function placeOf(size: number): { readonly first: number; readonly out: readonly string[] } | undefined {
    let best: { first: number; out: readonly string[]; newest: number } | undefined;
    for (let first = 0; first < standsOn.length; first += size) {
      const out = [...new Set(standsOn.slice(first, first + size))].filter((page) => page !== undefined);
      if (out.length === 0) return { first, out };
      if (out.some((page) => inUse.has(page))) continue;
      const newest = Math.max(...out.map((page) => held.get(page)?.used ?? 0));
      if (!best || newest < best.newest) best = { first, out, newest };
    }
    return best;
  }

  function goesOut(page: string): void {
    const { slot, first, pieces } = held.get(page) as Stand;
    held.delete(page);
    freeSlots.push(slot);
    standsOn.fill(undefined, first, first + kept(pieces));
  }

  return {
    standOf: (page) => held.get(page),
    start(restsOn) {
      inUse.clear();
      usedIn.fill(0);
      blocksInUse = 0;
      for (const page of restsOn) use(page);
    },
    use,
    hasPlaceFor: (page) => {
      if (held.has(page)) return true;
      return blocksInUse < blocks && (freeSlots.length > 0 || oldest() !== undefined);
    },
    letIn(page, pieces) {
      if (held.has(page)) {
        use(page);
        return [];
      }
      const place = placeOf(kept(pieces));
      if (!place) return undefined;
      const out = [...place.out];
      if (out.length === 0 && freeSlots.length === 0) {
        const last = oldest();
        if (last === undefined) return undefined;
        out.push(last);
      }
      for (const one of out) goesOut(one);
      const { first } = place;
      standsOn.fill(page, first, first + kept(pieces));
      held.set(page, { slot: freeSlots.pop() as number, first, pieces, used: now });
      use(page);
      return out;
    },
  };
}
