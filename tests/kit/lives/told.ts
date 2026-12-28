import { STAYS_A_PAGE } from '../../../contract/lives.ts';
import limits from '../../../limits/limits.json' with { type: 'json' };

/*
 * The picture in which the chip tells of every stay. Each page of stays has a row of its own, and each stay has a pixel in
 * it. A pixel holds eight words of 4 bytes. They are 0 where the stay is not drawn.
 */

export const [ACROSS, DOWN] = [STAYS_A_PAGE, limits.line.stays.atMostPages];
export const WORDS = 8;

/** What the chip is asked about each stay. */
export type Question = 'who and where' | 'how it is turned';
