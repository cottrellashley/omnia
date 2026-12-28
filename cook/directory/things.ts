import type { ThingEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { type Block, inOrder } from '../block.ts';

/** What the directory says of a thing: the way to it, and whatever can stand in for it while it is not there. */
export function thingEntry(block: Block, id: Id, outside: (id: Id) => Outside): ThingEntry {
  const way = wayTo(block, id);
  const standIns = [...withStandIns(block, way)].slice(way.length).sort(inOrder);
  return { way: way.map(outside), standIns: standIns.map(outside) };
}

/** Everything on the way to a thing, from the root of the tree to the thing itself. */
function wayTo(block: Block, id: Id): Id[] {
  const { parent } = block.thing(id);
  return parent === undefined ? [id] : [...wayTo(block, parent), id];
}

/**
 * A way, and after it all that can stand in for anything on it, by decision note D-0040. A thing becomes another when it
 * ends. Before its start it is seen as what it came from, and where nothing stands in for it, as what it lies in.
 */
function withStandIns(block: Block, way: readonly Id[]): ReadonlySet<Id> {
  const all = new Set(way);
  // A set that grows while it is gone through is gone through to its new end.
  for (const id of all) {
    const { becomes, parent } = block.thing(id);
    const origins = block.origins(id)?.map(({ thing }) => thing) ?? [];
    for (const other of [parent, becomes, ...origins]) if (other !== undefined) all.add(other);
  }
  return all;
}
