import { type Heights, heightAt } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import type { Reach } from './standing.ts';

/** A piece cut out of the heights of a ground, for whoever works on one square of it. */
export interface PieceOfRelief {
  readonly apart: number;
  /** How many rows the whole has, and how many heights lie in each. */
  readonly whole: readonly [down: number, across: number];
  /** Which row of the whole, and which height in it, is the first of the piece. */
  readonly first: readonly [down: number, across: number];
  readonly rows: readonly (readonly number[])[];
}

/** Cuts out all heights that a place in a box goes by. A height follows from the two on each side of it. */
export function pieceUnder({ apart, rows }: Heights, [west, east, south, north]: Reach): PieceOfRelief {
  const [down, across] = [rows.length, rows[0]?.length ?? 1];
  const inside = (at: number, count: number) => Math.min(count - 1, Math.max(0, at));
  const column = (at: number) => at / apart + (across - 1) / 2;
  const row = (at: number) => (down - 1) / 2 - at / apart;
  const [left, right] = [
    inside(Math.floor(column(west)) - 1, across),
    inside(Math.floor(column(east)) + 2, across),
  ];
  const [top, bottom] = [inside(Math.floor(row(north)) - 1, down), inside(Math.floor(row(south)) + 2, down)];
  return {
    apart,
    whole: [down, across],
    first: [top, left],
    rows: rows.slice(top, bottom + 1).map((held) => held.slice(left, right + 1)),
  };
}

/** Reads heights out of a piece, to the last bit as `heightAt` reads them out of the whole. */
export function heightIn(piece: PieceOfRelief | undefined): (at: Offset) => number {
  if (!piece) return () => 0;
  const { apart, whole, first, rows } = piece;
  // Laid out as the whole is. Where the piece holds nothing, nothing is there, and nobody asks.
  const all = Array.from({ length: whole[0] }, (_, row): readonly number[] => {
    const held = rows[row - first[0]];
    return held ? [...Array<number>(first[1]).fill(Number.NaN), ...held] : [];
  });
  const [top] = all;
  all[0] = Object.assign([...(top ?? [])], { length: whole[1] });
  const heights: Heights = { apart, rows: all };
  return (at) => heightAt(heights, at);
}
