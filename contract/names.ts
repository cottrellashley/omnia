import { words } from './reading.ts';

/** The id of a thing, a happening or a source. Each starts with `block:`, so none can be taken for a plain name. */
export type Id = string;

export const id = words(
  'an id: "block:" and then letters, digits, dots, hyphens and slashes, with no space',
  /^block:[\p{L}\p{N}][\p{L}\p{M}\p{N}._/-]*$/u,
);
