import type { Bridge } from '../../contract/bridges.ts';
import type { Building } from '../../contract/buildings.ts';
import type { Offset } from '../../contract/plane.ts';
import { compareDates } from '../../contract/time/dates.ts';
import type { DateWithDoubt } from '../../contract/time/given.ts';
import type { Life } from '../../contract/time/life.ts';
import { middleOf } from '../../kit/templates/building/from-recipe.ts';
import { STRAY } from './cover.ts';
import { cornersOf, lengthOf } from './lines.ts';
import type { Lying } from './lying.ts';

/*
 * Where the decks of the bridges of a ground run, and what else on that ground goes along them.
 *
 * A map tells a bridge many times over: as an outline, as the middle of each road on it, and as the lines along which its
 * cars go. All of these lie flat on the sheet of the ground, and its towers may stand there as houses. Once the bridge has a
 * deck of its own, that carries whoever goes along it, and all else that told of the bridge is left out. This holds for the
 * years of the bridge alone.
 */

/** The middle of a deck: how far along the bridge a place on it lies, and how high, in metres over the ball. */
export interface OnMiddle {
  readonly at: Offset;
  readonly along: number;
  readonly high: number;
}

export interface Deck {
  readonly bridge: Bridge;
  readonly life: Life;
  readonly middle: readonly OnMiddle[];
  /** How far along each place of the recipe lies. */
  readonly places: readonly number[];
  /** The least and the most of its middle, to the east and to the north. */
  readonly box: Box;
}

type Box = readonly [least: Offset, most: Offset];

/** A place that lies on a deck. */
export interface OnDeck extends OnMiddle {
  /** How far off the middle it lies, in metres. */
  readonly beside: number;
  /** The way that the deck runs there. Its length is 1. */
  readonly way: Offset;
}

/** No two corners of a deck lie further apart than this, in metres. So it bends up and down smoothly. */
const FURTHEST = 40;

const KNOWN = new WeakMap<Lying, readonly Deck[]>();

export function decksOn(lying: Lying): readonly Deck[] {
  const known = KNOWN.get(lying) ?? lying.ground.bridges.map((bridge) => deckOf(lying, bridge));
  KNOWN.set(lying, known);
  return known;
}

function deckOf(lying: Lying, bridge: Bridge): Deck {
  const { along, bends, life = lying.life } = bridge;
  const line = cornersOf(
    along.map(({ at }) => at),
    { bends, isClosed: false, most: lying.ground.detail * STRAY },
  );
  const middle: { at: Offset; along: number }[] = [];
  const places: number[] = [];
  const isPlace = new Set(along.map(({ at }) => at));
  let gone = 0;
  for (const [corner, to] of line.entries()) {
    const from = line[corner - 1];
    const long = from ? lengthOf([from, to]) : 0;
    const pieces = Math.ceil(long / FURTHEST);
    for (let piece = 1; from && piece < pieces; piece += 1) {
      middle.push({ at: between(from, to, piece / pieces), along: gone + (piece / pieces) * long });
    }
    gone += long;
    middle.push({ at: to, along: gone });
    if (isPlace.has(to)) places.push(gone);
  }
  const highAt = highsThrough(
    places,
    along.map(({ height }) => height),
    bends === 'smoothly',
  );
  return {
    bridge,
    life,
    places,
    middle: middle.map((one) => ({ ...one, high: highAt(one.along) })),
    box: boxOf(middle.map(({ at }) => at)),
  };
}

function boxOf(places: readonly Offset[]): Box {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of places) {
    [west, east] = [Math.min(west, x), Math.max(east, x)];
    [south, north] = [Math.min(south, y), Math.max(north, y)];
  }
  return [
    [west, south],
    [east, north],
  ];
}

/**
 * How high a deck lies between the places that a recipe tells. Where it goes on smoothly, it follows the curve of Fritsch
 * and Carlson (1980), which never rises over the higher of two places next to each other, nor falls under the lower one.
 */
function highsThrough(
  places: readonly number[],
  highs: readonly number[],
  isSmooth: boolean,
): (along: number) => number {
  const count = places.length;
  const [place, high] = [(at: number) => places[at] as number, (at: number) => highs[at] as number];
  const slopeAfter = (at: number) => (high(at + 1) - high(at)) / (place(at + 1) - place(at));
  const slopeAt = (at: number): number => {
    if (at === 0) return slopeAfter(0);
    if (at === count - 1) return slopeAfter(count - 2);
    const [before, after] = [slopeAfter(at - 1), slopeAfter(at)];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  };
  const slopes = places.map((_, at) => slopeAt(at));
  return (along) => {
    const next = places.findIndex((far) => far > along);
    const at = next < 0 ? count - 2 : Math.max(0, next - 1);
    const long = place(at + 1) - place(at);
    const gone = Math.min(1, Math.max(0, (along - place(at)) / long));
    const [low, top] = [high(at), high(at + 1)];
    if (!isSmooth) return low + gone * (top - low);
    const left = 1 - gone;
    const [out, into] = [slopes[at] as number, slopes[at + 1] as number];
    return (
      low * left * left * (1 + 2 * gone) +
      top * gone * gone * (1 + 2 * left) +
      long * gone * left * (out * left - into * gone)
    );
  };
}

/** How a deck lies over a place, if the place is no further off its middle than half of its width and so much more. */
export function deckOver({ bridge, middle }: Deck, at: Offset, more = 0): OnDeck | undefined {
  const most = bridge.width / 2 + more;
  let nearest: OnDeck | undefined;
  for (const [corner, to] of middle.entries()) {
    const from = middle[corner - 1];
    if (!from) continue;
    const [x, y] = [to.at[0] - from.at[0], to.at[1] - from.at[1]];
    const long = to.along - from.along;
    if (long <= 0) continue;
    const share = ((at[0] - from.at[0]) * x + (at[1] - from.at[1]) * y) / (long * long);
    const held = Math.min(1, Math.max(0, share));
    const there = between(from.at, to.at, held);
    const beside = lengthOf([there, at]);
    if (beside > most || (nearest && nearest.beside <= beside)) continue;
    nearest = {
      at: there,
      along: from.along + held * long,
      high: from.high + held * (to.high - from.high),
      beside,
      way: [x / long, y / long],
    };
  }
  return nearest;
}

/** Whether a line that runs one way goes along a deck that runs another: they are less than 30 degrees apart. */
const ALONG = 0.866;
/** So finely is a line looked at, in metres. */
const LOOK = 12;
/** Somebody who goes along a line at the edge of a deck is still on it. So the edge counts as so much further out. */
const EDGE = 0.75;

/** A piece of a line, and the deck that it goes along. */
interface PieceOfLine {
  readonly from: Offset;
  readonly to: Offset;
  readonly deck: Deck | undefined;
}

/** Cuts a line into short pieces, and says of each which deck it goes along. */
function piecesAlong(lying: Lying, line: readonly Offset[]): PieceOfLine[] | undefined {
  const near = decksBy(lying, line, EDGE);
  if (near.length === 0) return undefined;
  return line.slice(1).flatMap((to, at) => {
    const from = line[at] as Offset;
    const long = lengthOf([from, to]);
    const way: Offset = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const count = Math.max(1, Math.ceil(long / LOOK));
    return Array.from({ length: count }, (_, piece): PieceOfLine => {
      const [begins, ends] = [between(from, to, piece / count), between(from, to, (piece + 1) / count)];
      const middle = between(begins, ends, 0.5);
      const deck = near.find((one) => {
        const over = deckOver(one, middle, EDGE);
        return over && Math.abs(over.way[0] * way[0] + over.way[1] * way[1]) > ALONG;
      });
      return { from: piece === 0 ? from : begins, to: piece === count - 1 ? to : ends, deck };
    });
  });
}

/** The decks whose box is met by the one round some places, or comes as near to it as so many metres. */
export function decksBy(lying: Lying, places: readonly Offset[], more: number): readonly Deck[] {
  const all = decksOn(lying);
  if (all.length === 0) return all;
  const [least, most] = boxOf(places);
  return all.filter(({ bridge, box: [from, to] }) => {
    const off = bridge.width / 2 + more;
    return ([0, 1] as const).every((axis) => most[axis] >= from[axis] - off && least[axis] <= to[axis] + off);
  });
}

/**
 * The ground for a line, and the years in which it is so. Where the line goes along a bridge, the ground is as high as its
 * deck, for as long as that is there. A line that only crosses a bridge goes under it.
 */
export function liftedOnDecks(
  lying: Lying,
  line: readonly Offset[],
  life: Life,
): readonly { readonly lying: Lying; readonly life: Life }[] {
  const decks = [...new Set(piecesAlong(lying, line)?.flatMap(({ deck }) => deck ?? []))];
  return cutAt(life, decks).map((years) => {
    const there = decks.filter((deck) => meets(deck.life, years));
    if (there.length === 0) return { lying, life: years };
    const heightAt = (at: Offset) => {
      for (const deck of there) {
        const over = deckOver(deck, at, EDGE);
        if (over) return over.high;
      }
      return lying.heightAt(at);
    };
    return { lying: { ...lying, heightAt }, life: years };
  });
}

/** What is left of a way that lies on the ground. Where it goes along a deck, it lies there while that is not there. */
export function withoutDecks(
  lying: Lying,
  line: readonly Offset[],
  life: Life,
): readonly { readonly line: readonly Offset[]; readonly life: Life }[] {
  const pieces = piecesAlong(lying, line);
  if (!pieces?.some(({ deck }) => deck)) return [{ line, life }];
  const runs: { deck: Deck | undefined; line: Offset[] }[] = [];
  for (const { from, to, deck } of pieces) {
    const run = runs.at(-1);
    if (run && run.deck === deck) run.line.push(to);
    else runs.push({ deck, line: [from, to] });
  }
  return runs.flatMap(({ deck, line }) => {
    return yearsWithout(life, deck ? [deck] : []).map((life) => ({ line, life }));
  });
}

/** The years in which an outline is still drawn on the ground: those in which no deck lies where most of it does. */
export function yearsBesideDecks(
  lying: Lying,
  outline: readonly Offset[],
  life: Life,
  more: number,
): readonly Life[] {
  const over = decksBy(lying, outline, more).filter((deck) => {
    let [on, all] = [0, 0];
    for (const [at, from] of outline.entries()) {
      const to = outline[(at + 1) % outline.length] as Offset;
      const long = lengthOf([from, to]);
      all += long;
      if (deckOver(deck, between(from, to, 0.5), more)) on += long;
    }
    return on > 0.6 * all;
  });
  return yearsWithout(life, over);
}

/** Whatever stands so near to a tower of a bridge, in metres, and is as high as the deck there, is that tower. */
const [BESIDE_A_TOWER, FROM_A_TOWER] = [14, 20];

/**
 * The years in which a building stands. It is gone while a bridge is there whose deck its top would come through, and so is
 * what a map tells of a tower of a bridge as if it were a house.
 */
export function yearsUnderDecks(lying: Lying, { outline, height }: Building, life: Life): readonly Life[] {
  const near = decksBy(lying, outline, BESIDE_A_TOWER);
  if (near.length === 0) return [life];
  const at = middleOf(outline);
  const top = lying.heightAt(at) + height;
  const inTheWay = near.filter((deck) => {
    const { bridge, places } = deck;
    const over = deckOver(deck, at, BESIDE_A_TOWER);
    if (!over || top < over.high - bridge.deep) return false;
    if (over.beside <= bridge.width / 2) return true;
    return bridge.along.some(({ tower }, place) => {
      return tower !== undefined && Math.abs((places[place] as number) - over.along) < FROM_A_TOWER;
    });
  });
  return yearsWithout(life, inTheWay);
}

/** What is left of a life without the years of some decks. */
function yearsWithout(life: Life, decks: readonly Deck[]): readonly Life[] {
  return cutAt(life, decks).filter((years) => !decks.some((deck) => meets(deck.life, years)));
}

/** Cuts a life wherever one of these decks comes or goes in it. Where none does, it is given back as it was. */
function cutAt(life: Life, decks: readonly Deck[]): readonly Life[] {
  const isLater = (one: DateWithDoubt, other: DateWithDoubt) => compareDates(one.date, other.date) > 0;
  const cuts = decks
    .flatMap(({ life: { start, end } }) => (end ? [start, end] : [start]))
    .filter((date) => isLater(date, life.start) && (!life.end || isLater(life.end, date)))
    .sort((one, other) => compareDates(one.date, other.date));
  const starts = [life.start];
  for (const date of cuts) if (isLater(date, starts.at(-1) as DateWithDoubt)) starts.push(date);
  if (starts.length === 1) return [life];
  return starts.map((start, at) => {
    const end = starts[at + 1] ?? life.end;
    return { start, ...(end && { end }) };
  });
}

/** Whether there is an instant at which both are there. */
function meets(one: Life, other: Life): boolean {
  const isOver = ({ end }: Life, { start }: Life) => end && compareDates(end.date, start.date) <= 0;
  return !isOver(one, other) && !isOver(other, one);
}

function between(from: Offset, to: Offset, share: number): Offset {
  return [from[0] + share * (to[0] - from[0]), from[1] + share * (to[1] - from[1])];
}
