import type { Dots, Form, Grains, Surface } from '../../contract/forms.ts';
import type { Id } from '../../contract/names.ts';
import { type SpecimenHeader, VERSION } from '../../contract/pages.ts';
import type { Point } from '../../contract/places.ts';
import {
  type BlockOnPage,
  BYTES_A_ROW,
  type DotsOnPage,
  FORMS,
  MOST_OF,
  MOST_ROWS,
  type PieceOnPage,
  ROWS,
  type Some,
  type SpecimenOnPage,
  type SurfaceOnPage,
} from '../../contract/specimen-page.ts';
import type { Moves, Piece, Specimen } from '../../contract/specimens.ts';
import { facesOf, MOST_FACES, type SolidFaces } from '../../kit/templates/solid/faces.ts';
import { CannotCook } from '../cannot.ts';
import { contentPage, type PageFile } from '../page.ts';
import { type Copy, type Laid, laidOut, oneByOne } from './arrange.ts';
import { grown, NEAR, widthOfGrain } from './grains.ts';
import { boxOf, type Flat, solidRound, wornBox } from './solids.ts';
import { type Stretch, stretchesOf, tangled } from './threads.ts';
import { minus, times } from './turns.ts';

/** Everything of a specimen as its page holds it, before it is written down. */
interface Rows {
  readonly forms: FormInRows[];
  readonly sides: (readonly [number, number, number, number])[];
  readonly copies: Copy[];
  readonly grains: { readonly at: Point; readonly grown: number; readonly sort: number }[];
  /** `NEAR` seeds for each cell. */
  readonly near: number[];
}

interface FormInRows {
  readonly form: number;
  readonly surface: number;
  readonly from: Point;
  readonly radius: number;
  readonly to: Point;
  readonly end: number;
  readonly along: readonly [start: number, end: number];
  /** Its flat sides, or nothing. */
  readonly sides: Some;
}

/** All that settles the page of a specimen. Its names, its words and its evidence are told in the directory. */
export type SampleToLayOut = Pick<
  Specimen,
  'id' | 'shows' | 'reach' | 'surface' | 'next' | 'medium' | 'pieces'
>;

export function toLayOut({ id, shows, reach, surface, next, medium, pieces }: Specimen): SampleToLayOut {
  return { id, shows, reach, ...(surface && { surface }), ...(next && { next }), medium, pieces };
}

/** Makes the page of a specimen. */
export function pageOfSpecimen(specimen: SampleToLayOut): Promise<PageFile> {
  const { entry, rows, head } = onPage(specimen);
  const bytes = written(rows);
  checkFaces(facesOf(head, { entry, rows: bytes }), specimen.id);
  return contentPage(head, [entry], [bytes]);
}

/** What the page of a specimen says, in the shares and from the place that it counts in. */
export function onPage(specimen: SampleToLayOut): {
  readonly head: SpecimenHeader;
  readonly entry: SpecimenOnPage;
  readonly rows: Rows;
} {
  const { id, reach, shows, surface: around, medium, next } = specimen;
  const pin: Point = next?.at ?? [0, 0, 0];
  const rows: Rows = { forms: [], sides: [], copies: [], grains: [], near: [] };
  const surfaces: SurfaceOnPage[] = [];
  let block: BlockOnPage | undefined;
  let cutOut: SpecimenOnPage['cutOut'];

  const share = (length: number) => length / reach;
  const shares = (point: Point): Point => times(point, 1 / reach);

  function surfaceOf({ wash, rough, clear, glow, look, wide }: Surface): number {
    const surface = {
      wash,
      rough,
      clear,
      glow,
      ...(look !== undefined && { look }),
      ...(wide !== undefined && { wide: share(wide) }),
    };
    const written = JSON.stringify(surface);
    const known = surfaces.findIndex((other) => JSON.stringify(other) === written);
    if (known >= 0) return known;
    surfaces.push(surface);
    return surfaces.length - 1;
  }

  function putFlat(flat: Flat, form: number, surface: number): void {
    const first = rows.sides.length;
    for (const { out, far } of flat.sides) rows.sides.push([...out, share(far)]);
    rows.forms.push({
      form,
      surface,
      from: shares(flat.middle),
      radius: share(flat.radius),
      to: [0, 0, 0],
      end: 0,
      along: [0, 0],
      sides: [first, flat.sides.length],
    });
  }

  function putStretches(stretches: readonly Stretch[], surface: number): void {
    for (const { from, to, radius, end, along } of stretches) {
      putRound(FORMS.rod, surface, from, radius, to, end, [share(along[0]), share(along[1])]);
    }
  }

  function putRound(
    form: number,
    surface: number,
    from: Point,
    radius: number,
    to: Point,
    end: number,
    along: readonly [number, number] = [0, 0],
  ): void {
    rows.forms.push({
      form,
      surface,
      from: shares(from),
      radius: share(radius),
      to: shares(to),
      end: share(end),
      along,
      sides: [0, 0],
    });
  }

  function putGrains(given: Grains, called: string): void {
    if (block) throw new CannotCook(`${called} is a second block of grains. A specimen holds one.`);
    const { box, sorts } = given.grains;
    const { seeds, cells, near } = grown(given);
    block = {
      box: shares(box),
      cells,
      each: share(widthOfGrain(given.grains)),
      sorts: sorts.map((sort) => surfaceOf(sort)),
    };
    for (const { at, grown, sort } of seeds) rows.grains.push({ at: shares(at), grown: share(grown), sort });
    rows.near.push(...near);
    putFlat(boxOf(box), FORMS.grains, block.sorts[0] as number);
  }

  function dotsOnPage({ dots }: Dots, surface: number): DotsOnPage {
    const { count, at, pixels, within, shell, seed } = dots;
    return {
      count,
      at: shares(at),
      pixels,
      ...(within !== undefined && { within: share(within) }),
      ...(shell && { shell: { radius: share(shell.radius), number: shell.number } }),
      seed,
      surface,
    };
  }

  function put(form: Form, called: string, dots: DotsOnPage[]): void {
    if ('grains' in form) {
      putGrains(form, called);
      return;
    }
    const surface = surfaceOf(form);
    if ('ball' in form) {
      const { at, radius } = form.ball;
      putRound(FORMS.ball, surface, at, radius, at, radius);
    } else if ('egg' in form) {
      const { from, to, radius } = form.egg;
      putRound(FORMS.egg, surface, from, radius, to, radius);
    } else if ('rod' in form) {
      const { from, to, radius, end = radius } = form.rod;
      putRound(FORMS.rod, surface, from, radius, to, end);
    } else if ('thread' in form) {
      putStretches(stretchesOf(form), surface);
    } else if ('tangle' in form) {
      putStretches(tangled(form), surface);
    } else if ('solid' in form) {
      putFlat(solidRound(form.solid.corners, called), FORMS.solid, surface);
    } else if ('block' in form) {
      putFlat(wornBox(form.block, called), FORMS.solid, surface);
    } else {
      dots.push(dotsOnPage(form, surface));
    }
  }

  const pieces = specimen.pieces.map((piece, nth): PieceOnPage => {
    const called = `"${piece.name ?? `piece ${nth + 1}`}" of "${id}"`;
    const [firstForm, firstCopy] = [rows.forms.length, rows.copies.length];
    const dots: DotsOnPage[] = [];
    for (const form of piece.madeOf) {
      if ('block' in form) cutOut ??= [nth, rows.forms.length - firstForm];
      put(form, called, dots);
    }
    const laid = laidOut(piece.copies, called);
    // The chip repeats forms by itself. A cloud of dots hangs on copies that are there one by one.
    const { copies, repeat }: Laid = dots.length > 0 ? { copies: oneByOne(laid, called) } : laid;
    for (const { at, turn, size } of copies) rows.copies.push({ at: shares(minus(at, pin)), turn, size });
    const forms: Some = [firstForm, rows.forms.length - firstForm];
    return {
      forms,
      copies: [firstCopy, copies.length],
      ...(repeat && {
        repeat: {
          steps: [shares(repeat.steps[0]), shares(repeat.steps[1]), shares(repeat.steps[2])],
          counts: repeat.counts,
          within: share(repeat.within),
        },
      }),
      dots,
      moves: movesInShares(piece, share),
      inTheWay: piece.inTheWay,
      ...clearness(piece),
    };
  });

  const round = around && surfaceOf({ clear: 0, glow: 0, ...around });
  const entry: SpecimenOnPage = {
    shows,
    middle: shares(minus([0, 0, 0], pin)),
    medium: {
      dark: medium.dark,
      light: medium.light,
      ...(medium.sight !== undefined && { sight: share(medium.sight) }),
    },
    surfaces,
    pieces,
    ...(block && { block }),
    ...(cutOut && { cutOut }),
    ...(round !== undefined && { round }),
  };
  const head: SpecimenHeader = {
    contract: VERSION,
    holds: 'specimen',
    of: id,
    forms: rows.forms.length,
    sides: rows.sides.length,
    copies: rows.copies.length,
    grains: rows.grains.length,
    cells: rows.near.length / NEAR,
  };
  const count = rowsIn(rows);
  if (count > MOST_ROWS) {
    const said = `"${id}" takes ${count} rows, and a page of a specimen holds ${MOST_ROWS} at most. Three rows go to each form and two to each copy. Lay out fewer copies, or build a piece from fewer forms.`;
    throw new CannotCook(said);
  }
  checkRoom(entry, id);
  return { head, entry, rows };
}

/** The chip keeps so much room for each specimen, and no more. */
function checkRoom({ pieces, surfaces, block }: SpecimenOnPage, id: Id): void {
  const clouds = pieces.reduce((sum, { dots }) => sum + dots.length, 0);
  const own: readonly [has: number, what: keyof typeof MOST_OF, said: string, todo: string][] = [
    [
      pieces.length,
      'pieces',
      'pieces',
      'Build two of them as one. A piece can have many forms, and many copies.',
    ],
    [clouds, 'clouds', 'clouds of dots', 'Leave some out, or give one cloud more dots.'],
    [
      surfaces.length,
      'surfaces',
      'surfaces that differ',
      'Give more of its forms the same wash, look and roughness.',
    ],
    [block?.sorts.length ?? 0, 'sorts', 'sorts of grain', 'Build its block from fewer sorts.'],
  ];
  for (const [has, what, said, todo] of own) {
    if (has <= MOST_OF[what]) continue;
    throw new CannotCook(
      `"${id}" has ${has} ${said}, and a page of a specimen holds ${MOST_OF[what]} at most. ${todo}`,
    );
  }
}

/** A visitor's machine makes the solids into triangles, and has room for so many of them. */
function checkFaces({ corners, triangles }: SolidFaces, id: Id): void {
  const own = { corners: corners.length / 4, triangles: triangles.length / 3 };
  if (own.corners <= MOST_FACES.corners && own.triangles <= MOST_FACES.triangles) return;
  throw new CannotCook(
    `The solids of "${id}" have ${own.corners} corners and ${own.triangles} triangles, and a page holds ${MOST_FACES.corners} and ${MOST_FACES.triangles} at most. Build a piece from fewer solids, or from ones with fewer sides. More copies of a piece cost nothing here.`,
  );
}

/** Whether any form of a piece is clear, and whether any is not. */
function clearness({ madeOf }: Piece): { hasClear: boolean; hasSolid: boolean } {
  const solid = madeOf.filter((form) => !('dots' in form));
  const isClear = (form: Form) => !('grains' in form) && form.clear > 0;
  return { hasClear: solid.some(isClear), hasSolid: solid.some((form) => !isClear(form)) };
}

function movesInShares({ moves }: Piece, share: (length: number) => number): Moves {
  const { stray, wave } = moves;
  return {
    ...moves,
    ...(stray !== undefined && { stray: share(stray) }),
    ...(wave && { wave: { ...wave, aside: share(wave.aside), long: share(wave.long) } }),
  };
}

function rowsIn({ forms, sides, copies, grains, near }: Rows): number {
  return (
    forms.length * ROWS.form +
    sides.length * ROWS.side +
    copies.length * ROWS.copy +
    grains.length * ROWS.grain +
    (near.length / NEAR) * ROWS.cell
  );
}

/** Writes the rows as the chip reads them, with the lowest byte of each number first. */
function written(rows: Rows): Uint8Array<ArrayBuffer> {
  const { forms, sides, copies, grains, near } = rows;
  const bytes = new Uint8Array(rowsIn(rows) * BYTES_A_ROW);
  const view = new DataView(bytes.buffer);
  let at = 0;
  const number = (value: number) => {
    view.setFloat32(at, value, true);
    at += 4;
  };
  const whole = (value: number) => {
    view.setUint32(at, value, true);
    at += 4;
  };
  for (const { form, surface, from, radius, to, end, along, sides } of forms) {
    for (const value of [...from, radius, ...to, end, ...along]) number(value);
    whole(form + (surface << 8));
    whole(sides[0] + (sides[1] << 16));
  }
  for (const side of sides) for (const value of side) number(value);
  for (const { at: place, size, turn } of copies)
    for (const value of [...place, size, ...turn]) number(value);
  for (const { at: place, grown, sort } of grains) {
    for (const value of [...place, grown]) number(value);
    for (const value of [sort, 0, 0, 0]) whole(value);
  }
  for (const [nth, seed] of near.entries()) {
    bytes[at + nth + 4 * Math.floor(nth / NEAR)] = seed;
  }
  return bytes;
}
