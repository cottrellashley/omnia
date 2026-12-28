import type { Chip } from '../../engine/gpu/chip.ts';
import type { Pass } from '../../engine/gpu/passes.ts';
import { buildGalaxy } from './cloud/galaxy.ts';
import type { Size } from './draw/eye.ts';
import { buildPicture } from './draw/picture.ts';
import { buildFilm, FILMS, type FilmName, innerOf, lengthOf, partAt } from './films.ts';
import { buildGlobe } from './globe/globe.ts';
import { DAY_LONG, drawMarks, hourAt, sheetAt } from './marks/plate.ts';
import { townAt } from './town/film.ts';

/** Everything that the page of the look can show: the films, two things that a hand can turn, and a sheet of marks. */
export const SCENES = [...FILMS, 'globe', 'sky', 'marks'] as const;
export type SceneName = (typeof SCENES)[number];

/** Two angles in degrees, and how much closer the eye is than at first. */
export interface Held {
  readonly round: number;
  readonly high: number;
  readonly closer: number;
}

export interface Scene {
  readonly passes: readonly Pass[];
  /** How long it runs, in seconds. What a hand can turn has no end. */
  readonly length?: number;
  /** Says which picture the passes draw next. */
  show(seconds: number, held: Held): void;
  /** Tells in words what is shown at some seconds, where something happens. */
  says?(seconds: number): string;
}

/** The gentle loops of a still thing come round once in so many seconds. */
const BEAT = 24;

export async function buildScene(
  name: SceneName,
  chip: Chip,
  format: GPUTextureFormat,
  wanted: { readonly screen: Size; readonly isTiny: boolean },
): Promise<Scene> {
  if (name === 'globe') {
    const globe = await buildGlobe(chip, format, wanted);
    return {
      passes: globe.passes,
      show(seconds, { round, high, closer }) {
        const middle = [within(22 - round), Math.max(-85, Math.min(85, 24 + high))] as const;
        globe.look({ middle, sun: [-52, 23.4], roll: -10, width: 2.36 / closer, beat: beatAt(seconds) });
      },
    };
  }
  if (name === 'sky') {
    const galaxy = await buildGalaxy(chip, format, wanted);
    return {
      passes: galaxy.passes,
      show(seconds, { round, high, closer }) {
        const angles = { round: 20 + round, high: Math.max(8, Math.min(90, 35 + high)), roll: 16 };
        galaxy.look({ ...angles, width: 8.3 / closer, turn: 0, beat: beatAt(seconds) });
      },
    };
  }
  if (name === 'marks') {
    const { screen, isTiny } = wanted;
    const sizes = { screen, inner: innerOf(screen), shade: isTiny ? 256 : 2048 };
    const picture = await buildPicture(chip, format, drawMarks(), sizes);
    return {
      passes: picture.passes,
      length: DAY_LONG,
      show: (seconds) => picture.look(sheetAt(seconds)),
      says: (seconds) => `the four marks at ${hourAt(seconds)} o'clock`,
    };
  }
  const film = await buildFilm(name satisfies FilmName, chip, format, wanted);
  return {
    ...{ passes: film.passes, length: lengthOf(film.parts), show: film.show },
    says(seconds) {
      const shows = partAt(film.parts, seconds)?.shows ?? '';
      return name === 'cloud' ? shows : `${shows}, in the year ${Math.round(townAt(seconds).date)}`;
    },
  };
}

function beatAt(seconds: number): number {
  return (0.2 + seconds / BEAT) % 1;
}

function within(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}
