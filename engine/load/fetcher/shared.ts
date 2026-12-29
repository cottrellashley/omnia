/** Several pieces of ground may need the same source while it is being
 * decoded. A limit on kept results must never evict unfinished work. */
export function sharedInputs<Key, Value>(kept: number) {
  const ready = new Map<Key, Value>();
  const pending = new Map<Key, Promise<Value>>();

  function remember(key: Key, value: Value) {
    ready.delete(key);
    ready.set(key, value);
    if (ready.size > kept) {
      const first = ready.keys().next();
      if (!first.done) ready.delete(first.value);
    }
    return value;
  }

  async function read(key: Key, start: (key: Key) => Promise<Value>): Promise<Value> {
    const held = ready.get(key);
    if (held !== undefined) return remember(key, held);
    const active = pending.get(key);
    if (active) {
      try {
        return await active;
      } catch {
        // Another errand owned that request. Its cancellation must not
        // cancel these callers. Recheck both maps before starting a retry.
        return read(key, start);
      }
    }
    const opening = start(key);
    pending.set(key, opening);
    try {
      return remember(key, await opening);
    } finally {
      pending.delete(key);
    }
  }
  return read;
}
