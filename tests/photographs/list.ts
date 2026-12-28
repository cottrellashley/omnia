import type { Window } from '../../contract/view.ts';
import type { Told } from './pixels.ts';

/** One view on the list of photographs. */
export interface Listed {
  /** What it is called. The file of its last picture has the same name. */
  readonly name: string;
  /** The page that draws it, by its path in the repository. It sets `globalThis.photograph`. */
  readonly page: string;
  readonly told: Told;
  /** What this picture guards that no other on the list does. */
  readonly why: string;
}

/** The window of every photograph. It is small, because a software chip is slow, and it is at phase zero of the beat. */
const SMALL: Window = {
  across: 320,
  down: 180,
  quality: { across: 320, down: 180, pictures: 60 },
  beat: 0,
};

/** Every view of which a picture is kept. CONTRIBUTING.md, "The photographs", says how to add one. */
export const LIST: readonly Listed[] = [
  {
    name: 'lit-ball',
    page: 'tests/photographs/ball/index.html',
    told: { window: SMALL },
    why: 'It goes through the whole layer on the chip: a slot of each sort of pool, two passes, and the tone.',
  },
];
