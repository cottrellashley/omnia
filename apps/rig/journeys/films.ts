import { buildFilm, type Film, type FilmName, lengthOf, type Part } from '../../look/films.ts';
import type { Bench } from '../bench.ts';
import { film as drawn } from '../film.ts';
import { spreadOf } from '../spread.ts';
import { followFilm } from '../strays.ts';
import { type Needed, timeViews } from '../timing.ts';
import { HURRY, orTrouble, type PartRead, type Ridden, type Ride, rideOf, spreadsOf, WARM } from './ride.ts';

/** What the films are called in a file of numbers, after the word "journey". */
const CALLED: Readonly<Record<FilmName, string>> = {
  town: 'through the town, with its ink at the size of the screen',
  'town-enlarged': 'through the town, drawn small and enlarged',
  cloud: 'through the cloud of the Sun',
};

/** So many pictures are looked at for each second of a film, to see whether its strokes hold to their things. */
const LOOKS_A_SECOND = 30;
/** The chip is timed at so many views in each part of a film. */
const VIEWS_A_PART = 3;

/**
 * Plays one film of the look, and gathers how it went. Then the chip is timed at some views of each part, and the
 * strokes are followed through the whole film.
 */
export async function play(bench: Bench, name: FilmName): Promise<Ridden> {
  const { chip, format, isTiny } = bench;
  const { width, height } = bench.screen.canvas;
  const film = await buildFilm(name, chip, format, { screen: { width, height }, isTiny });
  const [length, hurry] = [lengthOf(film.parts), isTiny ? HURRY : 1];
  let began = 0;
  const pictures = await drawn(bench, {
    passes: film.passes,
    warm: isTiny ? 1 : WARM,
    enough: (count) => count > 2 && (performance.now() - began) * hurry > 1000 * length,
    before(picture, doing) {
      if (picture === 0) began = performance.now();
      const seconds = picture < 0 ? 0 : ((performance.now() - began) / 1000) * hurry;
      doing('finding the view', () => film.show(seconds));
    },
  });
  const costs = await orTrouble(async () => {
    const views = viewsOf(film.parts, VIEWS_A_PART).slice(0, isTiny ? 1 : undefined);
    const needed = await timeViews(bench, film.passes, views.length, (view) => film.show(views[view] ?? 0));
    return needed ? costsOf(film, needed, views) : {};
  });
  const strokes =
    film.trace && (await followFilm(film.trace, looksAt(film, isTiny), Math.min(width, height)));
  return {
    journey: CALLED[name],
    seconds: length / hurry,
    ...rideOf(bench, pictures, []),
    // A film has parts also where none of them could be timed. By that it is told from a journey that answers inputs.
    ...{ parts: [], ...costs },
    ...(strokes && { strokes }),
  };
}

/**
 * The seconds of a film at which the chip is timed, so many in each part. The first few lie in the middle of each part
 * in turn, because a slow laptop gets no further than those.
 */
export function viewsOf(parts: readonly Part[], each: number): number[] {
  const middle = (each - 1) / 2;
  const nearest = Array.from({ length: each }, (_, nth) => nth).sort((one, other) => {
    return Math.abs(one - middle) - Math.abs(other - middle);
  });
  return nearest.flatMap((nth) => {
    return parts.map(({ until }, at) => {
      const from = parts[at - 1]?.until ?? 0;
      return from + ((nth + 0.5) / each) * (until - from);
    });
  });
}

/** What the chip needs for a film: for one picture of it, for each of its parts, and for its surfaces and its ink. */
export function costsOf(
  { parts, shares }: Pick<Film, 'parts' | 'shares'>,
  needed: readonly Needed[],
  views: readonly number[],
): Pick<Ride, 'needed' | 'parts' | 'shares'> {
  const spread = (names: readonly string[]) => {
    return spreadOf(needed.map(({ passes }) => sumOf(names.map((name) => passes[name] ?? 0))));
  };
  return {
    needed: spreadOf(needed.map(({ whole }) => whole)),
    parts: partsOf(parts, needed, views),
    ...(shares && { shares: { surfaces: spread(shares.surfaces), ink: spread(shares.ink) } }),
  };
}

/** What each part needs of the chip. A part in which it was not timed is left out. */
function partsOf(parts: readonly Part[], needed: readonly Needed[], views: readonly number[]): PartRead[] {
  return parts.flatMap(({ shows, until }, at) => {
    const from = parts[at - 1]?.until ?? 0;
    const own = needed.filter(({ view }) => {
      const seconds = views[view] ?? -1;
      return seconds >= from && seconds < until;
    });
    if (own.length === 0) return [];
    return [
      {
        shows,
        needed: spreadOf(own.map(({ whole }) => whole)),
        passes: spreadsOf(own.map(({ passes }) => passes)),
      },
    ];
  });
}

function sumOf(numbers: readonly number[]): number {
  return numbers.reduce((sum, number) => sum + number, 0);
}

/** The seconds of a film at which its strokes are looked at. */
function looksAt({ parts }: Film, isTiny: boolean): number[] {
  const looks = isTiny ? 8 : LOOKS_A_SECOND * lengthOf(parts);
  return Array.from({ length: looks }, (_, nth) => ((nth + 0.5) / looks) * lengthOf(parts));
}
