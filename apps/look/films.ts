import type { Chip } from '../../engine/gpu/chip.ts';
import type { Pass } from '../../engine/gpu/passes.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { buildCloud } from './cloud/cloud.ts';
import { PARTS as CLOUD_PARTS, cloudAt } from './cloud/film.ts';
import { enlarge } from './draw/enlarged.ts';
import type { Size } from './draw/eye.ts';
import { buildPicture } from './draw/picture.ts';
import { type Trace, traceStrokes } from './draw/traced.ts';
import { PARTS as TOWN_PARTS, townAt } from './town/film.ts';
import { buildTown } from './town/town.ts';

/** A film. Each picture of it follows from the seconds alone, so it can be stopped and turned back. */
export interface Film {
  readonly passes: readonly Pass[];
  /** What it shows, one part after another. The last one ends the film. */
  readonly parts: readonly Part[];
  /** Says which picture the passes draw next. */
  show(seconds: number): void;
  /** The passes that draw surfaces and their light, and the ones that draw ink and the sheet. A cloud is all ink. */
  readonly shares?: Readonly<Record<'surfaces' | 'ink', readonly string[]>>;
  /**
   * Tells where points of its strokes are drawn, and where they belong. A film whose strokes lie on no thing has none.
   */
  readonly trace?: Trace;
}

export interface Part {
  readonly shows: string;
  /** The second at which it ends. */
  readonly until: number;
}

/** The films by name. The town comes twice, so that both ways to draw its ink can be compared. */
export const FILMS = ['town', 'town-enlarged', 'cloud'] as const;
export type FilmName = (typeof FILMS)[number];

export interface Wanted {
  readonly screen: Size;
  /** Only the way to the end is of interest. Everything is then small, and the town has no country round it. */
  readonly isTiny?: boolean;
}

/** The side of the picture that the lamp sees, in pixels. */
const SHADE = 2048;
/** How many parcels of gas the cloud has. Each is one stroke. */
const PARCELS = 9600;
const TOWN = {
  parts: TOWN_PARTS,
  shares: { surfaces: ['shadow', 'surfaces', 'light'], ink: ['ink and paper', 'enlarged'] },
} as const;

export async function buildFilm(
  name: FilmName,
  chip: Chip,
  format: GPUTextureFormat,
  { screen, isTiny = false }: Wanted,
): Promise<Film> {
  if (name === 'cloud') {
    const cloud = await buildCloud(chip, format, screen, isTiny ? PARCELS / 40 : PARCELS);
    return { passes: cloud.passes, parts: CLOUD_PARTS, show: (seconds) => cloud.look(cloudAt(seconds)) };
  }
  const inner = innerOf(screen);
  const scene = buildTown({ isSmall: isTiny });
  const shade = isTiny ? SHADE / 8 : SHADE;
  if (name === 'town-enlarged') {
    const picture = await buildPicture(chip, format, scene, { screen: inner, inner, shade });
    const passes = await enlarge(chip, format, inner, picture.passes);
    return { ...TOWN, passes, show: (seconds) => picture.look(townAt(seconds)) };
  }
  const picture = await buildPicture(chip, format, scene, { screen, inner, shade });
  const trace = await traceStrokes(chip, scene.strokes.all, screen, townAt, lengthOf(TOWN_PARTS));
  return { ...TOWN, passes: picture.passes, trace, show: (seconds) => picture.look(townAt(seconds)) };
}

/** How long a film runs, in seconds. */
export function lengthOf(parts: readonly Part[]): number {
  return parts.at(-1)?.until ?? 0;
}

/** The part of a film that is shown at some seconds. */
export function partAt(parts: readonly Part[], seconds: number): Part | undefined {
  return parts.find(({ until }) => seconds < until) ?? parts.at(-1);
}

const { widthPixels, heightPixels } = limits.time.chip;

/** The size that surfaces and light are worked at. It has the shape of the screen, and the pixels of 1280 x 720. */
export function innerOf({ width, height }: Size): Size {
  const share = Math.min(1, Math.sqrt((widthPixels * heightPixels) / (width * height)));
  return { width: Math.round(width * share), height: Math.round(height * share) };
}
