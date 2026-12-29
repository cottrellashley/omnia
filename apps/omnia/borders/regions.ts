import type { Pair } from '../../../contract/places.ts';
import { projectAreas, projectLine } from '../../../engine/act/geography.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { earth } from '../history/chronicle.ts';
import type { Polity, Territory } from './records.ts';

export type Point = { x: number; y: number };
export type Path = readonly Point[];

function part(path: Path) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity,
    twice = 0;
  let a = path.at(-1) as Point;
  for (const b of path) {
    left = Math.min(left, b.x);
    right = Math.max(right, b.x);
    top = Math.min(top, b.y);
    bottom = Math.max(bottom, b.y);
    twice += a.x * b.y - a.y * b.x;
    a = b;
  }
  return { path, left, right, top, bottom, area: Math.abs(twice) / 2 };
}

type Part = ReturnType<typeof part>;
export interface Region {
  polity: Polity;
  fills: Part[];
  edges: Path[];
  main: Part;
}

export function regions(shown: Shown, territories: readonly Territory[], width: number, height: number) {
  const project = projectAreas(shown, earth, width, height);
  const result: Region[] = [];
  const seen = new Map<readonly Pair[], Polity>();
  const shared = new Set<readonly Pair[]>();
  for (const { polity, rings, lines } of territories) {
    const fills: Part[] = [];
    const edges: Path[] = [];
    let main: Part | undefined;
    for (const ring of rings) {
      const shape = project(ring);
      for (const path of shape.fills) {
        const piece = part(path);
        fills.push(piece);
        if (!main || piece.area > main.area) main = piece;
      }
      for (const path of shape.edges) edges.push(path);
    }
    if (!main) continue;
    result.push({ polity, fills, edges, main });
    // Only the other polities present on this map count as neighbours.
    for (const line of lines ?? []) {
      const first = seen.get(line);
      if (first && first !== polity) shared.add(line);
      else seen.set(line, polity);
    }
  }
  const frontiers: Path[] = [];
  for (const line of shared) frontiers.push(...projectLine(shown, earth, line, width, height));
  return { visible: result, frontiers };
}

// Both picks and names use even-odd parity across all the rings of one polity.
// At a pick we need only the parity of the crossings to its right.
function crosses(path: Path, y: number, x: number, cuts?: number[]) {
  let odd = false;
  let a = path.at(-1) as Point;
  for (const b of path) {
    if (a.y > y !== b.y > y) {
      const cut = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y);
      if (cut > x) odd = !odd;
      cuts?.push(cut);
    }
    a = b;
  }
  return odd;
}

export function covers({ fills }: Region, x: number, y: number) {
  let inside = false;
  for (const p of fills) {
    if (x < p.left || x > p.right || y < p.top || y > p.bottom) continue;
    if (crosses(p.path, y, x)) inside = !inside;
  }
  return inside;
}

export type Bounds = Pick<Part, 'left' | 'right' | 'top' | 'bottom'>;

// At each candidate height, intersect three strips of the same territory.
// The widest single strip can leave half a title over a bay or an enclave.
export function interior({ main, fills }: Region, occupied: readonly Bounds[], size: number) {
  const depth = main.bottom - main.top;
  const room = Math.min(depth * 0.12, size * 0.8);
  function spans(y: number) {
    const cuts: number[] = [];
    for (const p of fills) {
      if (y >= p.top && y <= p.bottom) crosses(p.path, y, 0, cuts);
    }
    cuts.sort((a, b) => a - b);
    const result: { left: number; right: number }[] = [];
    for (let i = 1; i < cuts.length; i += 2) {
      let left = Math.max(main.left, cuts[i - 1] as number);
      let right = Math.min(main.right, cuts[i] as number);
      for (const box of occupied) {
        if (y < box.top - 6 || y > box.bottom + 6) continue;
        if (box.left - left > right - box.right) right = Math.min(right, box.left - 12);
        else left = Math.max(left, box.right + 12);
      }
      if (right > left) result.push({ left, right });
    }
    return result;
  }

  let best: { x: number; y: number; width: number } | undefined;
  let score = 0;
  for (const portion of [0.5, 0.38, 0.62, 0.26, 0.74, 0.14, 0.86]) {
    const y = main.top + depth * portion;
    const top = spans(y - room);
    const middle = spans(y);
    const foot = spans(y + room);
    // Each list is sorted and disjoint. Skip to the next ending as we go.
    let i = 0,
      j = 0,
      k = 0;
    while (true) {
      const a = top[i],
        b = middle[j],
        c = foot[k];
      if (!a || !b || !c) break;
      const left = Math.max(a.left, b.left, c.left);
      const right = Math.min(a.right, b.right, c.right);
      const width = right - left;
      const value = width * (1 - Math.abs(portion - 0.5));
      if (value > score) {
        best = { x: (right + left) / 2, y, width };
        score = value;
      }
      if (a.right === right) i++;
      if (b.right === right) j++;
      if (c.right === right) k++;
    }
  }
  return best;
}
