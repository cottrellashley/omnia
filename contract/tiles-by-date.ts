import type { MapOutside } from './outside.ts';
import type { Tile } from './tiles.ts';
import type { ExactDate } from './time/dates.ts';
import { notchAt } from './time/notches.ts';

/*
 * The pages of the directory for the tiles of a map, and for what stands on the ground, cut by date.
 *
 * Mostly one page tells all the dates of its tiles. Where so much changes that one could not, there is a page for each
 * piece of the dates. A tile close by changes on fewer dates than the whole globe does. So the further down a page lies,
 * the longer its pieces may be.
 */

/** From when on the pages for the tiles of a map speak, or those for what stands on the ground. */
export interface MapPieces {
  /**
   * The dates on which the shortest pieces begin, in order. The first is the start of the map, and what it begins speaks
   * of all dates before it as well. On the ground it is the start of the first that stands there, and nothing stands there
   * before it. The last one goes on for good.
   */
  readonly starts: readonly ExactDate[];
  /**
   * How many of the shortest pieces one page takes together, by the level of the tile that stands over all that the page
   * speaks of. Each is a power of two, so a piece lies whole in one piece of any other level, or the other way round.
   */
  readonly together: readonly number[];
}

/**
 * Which piece of the dates the page over some tiles has to be asked for at a date. A map without pieces has one page for
 * all dates, and its address names no piece.
 */
export function pieceAt(
  { pieces }: Pick<MapOutside, 'pieces'>,
  over: Tile,
  date: ExactDate,
): number | undefined {
  return pieces && pieceWith(pieces, shortestAt({ pieces }, date), over.level);
}

/** Which piece of the dates one of the shortest lies in, for the page over some tiles, by the level of the tile over them. */
export function pieceWith(pieces: MapPieces, shortest: number, level: number): number {
  return Math.floor(shortest / togetherAt(pieces, level));
}

/** The piece of the dates of the next finer level that holds a piece of a level, where that level has no longer ones. */
export function pieceBelow(pieces: MapPieces, piece: number, level: number): number {
  return pieceWith(pieces, piece * togetherAt(pieces, level), level + 1);
}

/** Which of the shortest pieces a date lies in. On two dates in the same one, a map is read from the same pages. */
export function shortestAt({ pieces }: Pick<MapOutside, 'pieces'>, date: ExactDate): number {
  return pieces ? Math.max(0, notchAt(pieces.starts, date)) : 0;
}

/** One piece of the dates of a map. The first has no start, and the last no end. */
export interface MapPiece {
  readonly piece?: number;
  readonly from?: ExactDate;
  readonly to?: ExactDate;
}

/** Every piece of the dates that there is a page for over some tiles, in order. Without pieces, all dates are one. */
export function piecesOver({ pieces }: Pick<MapOutside, 'pieces'>, over: Tile): MapPiece[] {
  if (!pieces) return [{}];
  const { starts } = pieces;
  const together = togetherAt(pieces, over.level);
  return Array.from({ length: Math.ceil(starts.length / together) }, (_, piece): MapPiece => {
    const [from, to] = [starts[piece * together], starts[(piece + 1) * together]];
    return { piece, ...(piece > 0 && from && { from }), ...(to && { to }) };
  });
}

function togetherAt({ together }: MapPieces, level: number): number {
  return together[level] ?? 1;
}
