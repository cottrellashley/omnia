import type { Period } from './streets.ts';

/** Detect repeated parcel exteriors in a single survey, before expansion erases the plot keys.
 * A valid simple ring visits its least corner once. Start there and ignore the winding direction.
 * This does not attempt boundary matching between surveys or a polygon intersection test.
 */
function ring(outline: readonly (readonly [number, number])[]) {
  const words = outline.map(([x, y]) => `${x},${y}`);
  if (words.length > 1 && words[0] === words.at(-1)) words.pop();
  const [first] = words.toSorted();
  if (!first) throw new Error('An empty outline has no ground.');
  const start = words.indexOf(first);
  const around = [...words.slice(start + 1), ...words.slice(0, start)];
  const left = around.join(' '),
    right = around.reverse().join(' ');
  return `${first} ${[left, right].sort()[0]}`;
}

export function occupancy() {
  const all = new Map<string, { key: string; life: Period }[]>();
  return {
    add(key: string, outline: readonly (readonly [number, number])[], life: Period) {
      const name = ring(outline);
      const times = all.get(name) ?? [];
      times.push({ key, life });
      all.set(name, times);
    },
    check() {
      for (const times of all.values()) {
        if (times.length === 1) continue;
        times.sort((a, b) => a.life.start - b.life.start);
        for (const [i, next] of times.entries()) {
          const previous = times[i - 1];
          if (previous && (previous.life.end === undefined || next.life.start < previous.life.end))
            throw new Error(
              `Plots ${previous.key} and ${next.key} occupy the same footprint at the same time.`,
            );
        }
      }
    },
  };
}
