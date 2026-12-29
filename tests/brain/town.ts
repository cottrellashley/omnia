import type { LivesEntry, Stays } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import type { PageName, StaysHeader } from '../../contract/pages.ts';
import { compassAt, pairOf } from '../../contract/plane.ts';
import type { Tile } from '../../contract/tiles.ts';
import { axesOver } from '../../contract/tilt.ts';
import type { View } from '../../contract/view.ts';
import type { Standing } from '../../cook/lives/standing.ts';
import type { BallSeen } from '../../engine/brain/globe.ts';
import { type StaysRead, staysRead } from '../../engine/brain/lives.ts';
import { staysAsked } from '../../engine/brain/standing.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known, StaysHeld } from '../../engine/plan/known.ts';
import type { Spot } from '../../engine/plan/plan.ts';
import { opened } from '../cook/loader.ts';
import { cookedLives, type Told, toldBy } from '../cook/stays.ts';
import { MIDDLE, RADIUS, type Spot as SpotInTown, TOWN_RELEASE, wayTo } from '../cook/town.ts';
import { heldStays } from './cooked.ts';
import { WINDOW } from './views.ts';

/** The body that the town stands on. It is the only thing there is. */
export const BALL: Id = 'block:town/ball';

/** A page of what stands in the town, and what its table tells. */
export interface PageOfTown extends StaysHeld {
  readonly header: StaysHeader;
  readonly stays: Stays;
  readonly told: readonly Told[];
  /** How many bytes it takes on the line. */
  readonly bytes: number;
}

export interface TownOnBall {
  readonly ball: Outside;
  readonly pages: ReadonlyMap<PageName, PageOfTown>;
  /** What is known by the pages that are held, which each go by their key. Without a word on that, all of them are. */
  known(isHeld?: (key: string) => boolean): Known;
}

/** Cooks what stands in a town on a ball that has nothing else, and answers the brain from the pages. */
export async function townOnBall(standing: readonly Standing[]): Promise<TownOnBall> {
  const { outside, directory, pages: files, shelf } = await cookedLives(standing);
  const opens = files.map(async ({ name, file }) => {
    const page = await opened(shelf, name);
    if (!('stays' in page)) throw new Error('This is no page of stays.');
    const told = toldBy(page.header, page.stays);
    return [name, { ...heldStays(page), told, bytes: file.length }] as const;
  });
  const pages = new Map<PageName, PageOfTown>(await Promise.all(opens));
  const entries = new Map(directory.map(({ address, entries: [entry] }) => [keyOf({ address }), entry]));
  const life = { start: { date: TOWN_RELEASE.start, doubt: { days: 0, nanoseconds: 0 } } };
  const ball: Outside = {
    id: BALL,
    names: [],
    life,
    frame: {},
    rank: 0,
    maps: [],
    body: { phases: [{ radius: RADIUS, look: 'plain', material: 'rock', surface: 'stable' }] },
    lives: [outside],
  };
  const { name: release } = TOWN_RELEASE;
  const lives = (of: Id, part: string, tile: Tile, piece: number, isHeld: (key: string) => boolean) => {
    const key = keyOf({ address: { release, holds: 'lives', of, part, tile, piece } });
    return isHeld(key) ? ((entries.get(key) as LivesEntry | undefined) ?? 'none') : undefined;
  };
  return {
    ball,
    pages,
    known: (isHeld = () => true) => ({
      release: { ...TOWN_RELEASE, layers: [] } as unknown as Known['release'],
      thing: (id) => (id === BALL ? { way: [ball], standIns: [] } : 'none'),
      outside: (id) => (id === BALL ? ball : undefined),
      outsideFrom: () => ({ directory: { release, holds: 'root' } }),
      children: () => undefined,
      looks: () => undefined,
      climate: () => undefined,
      knownGround: () => undefined,
      outlines: () => undefined,
      typical: () => undefined,
      here: () => undefined,
      tiles: () => undefined,
      lives: (of, plate, tile, piece) => lives(of, plate, tile, piece, isHeld),
      stays: (page) => (isHeld(page) ? pages.get(page) : undefined),
      material: () => undefined,
      heights: () => undefined,
      names: () => undefined,
      isHeld: () => false,
    }),
  };
}

/** How an eye looks at a place in the town. */
export interface Look {
  readonly spot: SpotInTown;
  /** How high over the ball the middle of the picture lies, in metres. */
  readonly height: number;
  readonly width: number;
  /** The way on the ground that is up in the picture, in degrees from north toward east, and how far the eye leans back. */
  readonly heading: number;
  readonly tilt: number;
  /** How many widths more the picture takes in for each width that one goes further off. */
  readonly perspective: number;
}

/** How wide the picture is at the side of the ball that faces the eye, as a share of its width at its middle. */
export function wideAtBall({ height, width, perspective }: Look): number {
  return 1 + (perspective * height) / width;
}

/** The ball as that eye sees it. */
export function ballFrom(outside: Outside, look: Look): BallSeen {
  const { spot, height, width, heading, tilt, perspective } = look;
  const way = wayTo(spot);
  const { right, up, toward } = axesOver({ middle: MIDDLE }, { heading, tilt });
  const along = (axis: 0 | 1 | 2): Spot => [right[axis], up[axis], toward[axis]];
  const { up: out } = compassAt(pairOf(way));
  const seen = [right, up, toward].map((axis) => {
    return (-(RADIUS + height) / width) * (out[0] * axis[0] + out[1] * axis[1] + out[2] * axis[2]);
  }) as unknown as Spot;
  return {
    outside,
    axes: [along(0), along(1), along(2)],
    at: seen,
    radius: RADIUS / width,
    perspective,
    wide: wideAtBall(look),
    metre: 1 / width,
    gone: 1,
    pictured: 1,
  };
}

/** What a picture reads of all that stands on some balls. */
export function readOf(known: Known, view: View, balls: readonly BallSeen[]): StaysRead {
  return staysRead(known, view.date, staysAsked(known, view, WINDOW, balls));
}
