import { seedIn } from '../../../contract/seeds.ts';
import type { Direction } from '../../../contract/tiles.ts';
import type { KindOfGround, TypicalCover } from '../../../contract/typical.ts';
import { numberOfGround } from '../../looks/grounds.ts';
import type { GroundToMake } from './lie.ts';
import { noiseAt } from './noise.ts';

/*
 * Which places a cover of made ground lies on.
 *
 * Every cover has a number for each place, and lies wherever that is more than 0. The number comes out of a noise, so its
 * patches have no even form, and it is held against a mark that leaves just so much of the ground as the rules say.
 */

/** So many of the cubes of the noise go to one patch. */
const CUBES_A_PATCH = 0.6;

/** A finer noise is laid over the first one, and one finer still over that, so that the edge of a patch is rough. */
const ROUGH = [
  [1, 1],
  [2.03, 0.5],
  [4.11, 0.25],
  [8.3, 0.12],
] as const;

/**
 * Below which number of that noise a share of all places lies. Measured, and the same for every seed. Above 0 lies as much
 * as below it, so the other half of the shares follows from this one.
 */
const MARKS = [
  [0, -1.35],
  [0.001, -0.885],
  [0.005, -0.761],
  [0.01, -0.698],
  [0.02, -0.626],
  [0.05, -0.512],
  [0.1, -0.406],
  [0.15, -0.331],
  [0.2, -0.27],
  [0.3, -0.17],
  [0.4, -0.082],
  [0.5, 0],
] as const;

/** The number of the noise that a share of all places lies below. */
function markOf(share: number): number {
  if (share > 0.5) return -markOf(1 - share);
  const above = Math.max(
    1,
    MARKS.findIndex(([mark]) => mark >= share),
  );
  const [[from, low], [to, high]] = [MARKS[above - 1], MARKS[above]] as [Mark, Mark];
  return low + ((Math.max(0, share) - from) / (to - from)) * (high - low);
}

type Mark = readonly [share: number, noise: number];

/** The number of a place, for whoever asks whether something lies there. It lies there where this is more than 0. */
export type LiesAt = (way: Direction) => number;

/** The noise that settles where the kinds lie, and the covers of one kind. */
function rough(seed: number, across: number, radius: number): LiesAt {
  const by = (radius * CUBES_A_PATCH) / across;
  return ([x, y, z]) => {
    let sum = 0;
    for (const [at, [finer, much]] of ROUGH.entries()) {
      const often = by * finer;
      sum += much * noiseAt(seed + at, x * often, y * often, z * often);
    }
    return sum;
  };
}

/** What covers the ground of one kind, with where it lies. */
export interface CoverToMake {
  readonly kind: KindOfGround;
  readonly cover: TypicalCover;
  /** The number that the kit has for its look. */
  readonly look: number;
  readonly liesAt: LiesAt;
  /** Whether it covers all of its kind. */
  readonly isAllOver: boolean;
}

/**
 * All covers of a ground, from the lowest layer to the highest.
 *
 * Where two kinds meet, one noise is shared out among them: a kind has the places whose number lies above the share of all
 * kinds before it, and below that share with its own. So every place has one kind, and none is left out.
 */
export function coversOf({ rules, radius, sharesAt }: GroundToMake): readonly CoverToMake[] {
  const { seed, kinds, layers } = rules;
  const widest = Math.max(...kinds.map(({ covers }) => covers[0]?.across ?? 0));
  const ofKinds = rough(seedIn(seed, kinds.length), widest, radius);
  const all = kinds.flatMap((kind, which): CoverToMake[] => {
    /** More than 0 where a place is of this kind. */
    const isOfKind: LiesAt = (way) => {
      const shares = sharesAt(way);
      const own = shares[which] ?? 0;
      if (own === 0) return -1;
      const before = shares.slice(0, which).reduce((sum, share) => sum + share, 0);
      const noise = before === 0 && own === 1 ? 0 : ofKinds(way);
      const [from, to] = [
        before <= 0 ? Number.POSITIVE_INFINITY : noise - markOf(before),
        before + own >= 1 ? Number.POSITIVE_INFINITY : markOf(before + own) - noise,
      ];
      return Math.min(1, from, to);
    };
    const own = seedIn(seedIn(seed, which), PATCHES);
    return kind.covers.map((cover, at): CoverToMake => {
      const look = numberOfGround(layers[cover.layer]?.look ?? '');
      if (at === 0) return { kind, cover, look, liesAt: isOfKind, isAllOver: true };
      const [noise, mark] = [rough(seedIn(own, at), cover.across, radius), markOf(cover.share)];
      return {
        kind,
        cover,
        look,
        isAllOver: false,
        liesAt: (way) => Math.min(isOfKind(way), mark - noise(way)),
      };
    });
  });
  return all.sort((one, other) => one.cover.layer - other.cover.layer);
}

/** The seeds of the patches of a kind lie apart from those of its hills. */
const PATCHES = 1_000;
