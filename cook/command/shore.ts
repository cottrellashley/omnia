import type { Offset } from '../../contract/plane.ts';
import { numberOfCrowd, sortOfCrowd } from '../../kit/looks/crowds.ts';

type RecordOf = Record<string, unknown>;
interface Layer {
  name: string;
  look?: string;
  shapes: RecordOf[];
}
type Life = { start?: number | string; end?: number | string };

/** The compact chronology uses whole years for land coming out of the water. An existing,
 * more precise start still wins when it is later in the same year. */
function year(value: number | string | undefined, fallback: number) {
  return value === undefined ? fallback : typeof value === 'number' ? value : Number.parseInt(value, 10);
}

function bounds(outline: Offset[], margin = 0) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  for (const [x, y] of outline) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  return { left: left - margin, right: right + margin, bottom: bottom - margin, top: top + margin };
}

function patch(shape: RecordOf) {
  const outline = shape.outline as Offset[];
  const life = shape.life as Life | undefined;
  return {
    outline,
    ...bounds(outline),
    start: year(life?.start, -Infinity),
    end: year(life?.end, Infinity),
  };
}
type Patch = ReturnType<typeof patch>;

function inside({ outline, left, right, bottom, top }: Patch, x: number, y: number) {
  if (x < left || x > right || y < bottom || y > top) return false;
  let within = false;
  let [a, b] = outline.at(-1) as Offset;
  for (const [c, d] of outline) {
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) within = !within;
    a = c;
    b = d;
  }
  return within;
}

function overlaps(p: Patch, x: number, y: number, x1: number, y1: number) {
  return (
    Math.min(x, x1) <= p.right &&
    Math.max(x, x1) >= p.left &&
    Math.min(y, y1) <= p.top &&
    Math.max(y, y1) >= p.bottom
  );
}

/** Every open interval between crossings is on one surface. Checking vertices alone misses
 * a narrow inlet, and checking at fixed distances can still miss a short gap between decks. */
function crossings(cuts: number[], p: Patch, x: number, y: number, dx: number, dy: number) {
  let [a, b] = p.outline.at(-1) as Offset;
  for (const [c, d] of p.outline) {
    const det = dx * (d - b) - dy * (c - a);
    if (det !== 0) {
      const t = ((a - x) * (d - b) - (b - y) * (c - a)) / det;
      const s = ((a - x) * dy - (b - y) * dx) / det;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
    }
    a = c;
    b = d;
  }
}

/** Work only on the newly exposed ground described by a dated survey. Keep the existing
 * geometry and encode the first supported year in ordinary lives. No per-frame shore tests. */
export function shoreSupport(shores: Layer[], layers: Layer[]) {
  const patches = (list: Layer[]) =>
    list.flatMap((layer) =>
      layer.shapes.filter((s) => Array.isArray(s.outline) && s.outline.length >= 3).map(patch),
    );
  const water = patches(shores.filter((l) => l.look === 'water')).filter((p) => Number.isFinite(p.end));
  const decks = patches(
    layers.filter(
      (l) => l.look === 'bridge' || l.look === 'pier' || (shores.includes(l) && l.look !== 'water'),
    ),
  ).filter((p) => water.some((w) => overlaps(w, p.left, p.bottom, p.right, p.top)));
  // A usable deck can carry a route back before reclamation if support is unbroken.
  function at(x: number, y: number, wet: Patch[], supported: Patch[]) {
    let from = -Infinity;
    for (const p of wet) if (inside(p, x, y)) from = Math.max(from, p.end);
    if (from === -Infinity) return from;
    for (const p of supported) if (p.end >= from && p.start < from && inside(p, x, y)) from = p.start;
    return from;
  }
  decks.sort((a, b) => b.end - a.end);

  function edge(possible: Patch[], x: number, y: number, x1: number, y1: number) {
    const wet = possible.filter((p) => overlaps(p, x, y, x1, y1));
    if (!wet.length) return -Infinity;
    const supported = decks.filter((p) => overlaps(p, x, y, x1, y1));
    const cuts = [0, 1];
    const dx = x1 - x,
      dy = y1 - y;
    for (const p of wet) crossings(cuts, p, x, y, dx, dy);
    for (const p of supported) crossings(cuts, p, x, y, dx, dy);
    cuts.sort((a, b) => a - b);
    let start = -Infinity;
    for (let i = 1; i < cuts.length; i++) {
      const t = ((cuts[i - 1] as number) + (cuts[i] as number)) / 2;
      start = Math.max(start, at(x + dx * t, y + dy * t, wet, supported));
    }
    return start;
  }

  /** A moving group loops over its whole route. Never re-time its vehicles by cutting it
   * into short independent loops. Include the lanes on either side of the centre line. */
  function on(shape: RecordOf) {
    const line = (shape.outline ?? shape.along) as Offset[] | undefined;
    if (!line?.length) return -Infinity;
    const lanes = (shape.aside as number[] | undefined) ?? [0];
    // Most of a large survey never meets a moving bank. Reject those shapes once, before
    // walking all their edges. Include the lateral displacement of the furthest lane.
    const { left, right, bottom, top } = bounds(line, shape.aside ? Math.max(0, ...lanes.map(Math.abs)) : 0);
    const possible = water.filter((p) => overlaps(p, left, bottom, right, top));
    if (!possible.length) return -Infinity;
    let [a, b] = (shape.outline ? line.at(-1) : line[0]) as Offset;
    let start = -Infinity;
    for (const [x, y] of line) {
      const length = Math.sqrt((x - a) ** 2 + (y - b) ** 2);
      if (!length) continue;
      for (const side of lanes) {
        const dx = ((y - b) * side) / length,
          dy = ((a - x) * side) / length;
        start = Math.max(start, edge(possible, a + dx, b + dy, x + dx, y + dy));
      }
      a = x;
      b = y;
    }
    return start;
  }

  function crowds(all: RecordOf[]) {
    for (const crowd of all) {
      const look = numberOfCrowd(crowd.look as string);
      if (look === undefined || sortOfCrowd(look)?.foam !== undefined) continue;
      const groups: RecordOf[] = [];
      for (const group of crowd.groups as RecordOf[]) {
        const life = (group.life ?? crowd.life) as Life | undefined;
        const original = year(life?.start, -Infinity);
        const end = year(life?.end, Infinity);
        const dated = (start: number) => (start > original ? { ...group, life: { ...life, start } } : group);
        if (Array.isArray(group.stand)) {
          // Only split stands on a date, never create one group per tree.
          const byYear = Map.groupBy(group.stand, ([x, y]) => Math.max(original, at(x, y, water, [])));
          for (const [start, stand] of byYear) if (start < end) groups.push({ ...dated(start), stand });
        } else {
          const start = on(group);
          if (start < end) groups.push(dated(start));
        }
      }
      crowd.groups = groups;
    }
  }
  return { on, crowds };
}
