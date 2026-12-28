import { oneOf } from './reading.ts';

/**
 * The ways in which the ground of a globe can be drawn, with all that stands on it. From space every theme shows the same,
 * as a camera sees it. A visitor chooses one, and a link may name one. A theme changes how things look, and never which of
 * them are there or where they stand. Whoever has chosen none sees the first.
 */
export const THEMES = ['ink', 'survey', 'sunbeam', 'diorama', 'nocturne'] as const;

export type Theme = (typeof THEMES)[number];

/** Reads a theme that comes from outside, such as the one that a link names. */
export const theme = oneOf(...THEMES);
