import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { numberOfCrowd } from '../../kit/looks/crowds.ts';
import { growthIn, longOf, OUTLINES, PICTURES, picturesOf } from '../../kit/looks/plants.ts';
import { CROWNS } from '../../kit/shaders/pieces.ts';
import { KINDS } from '../../kit/templates/crowd/kinds.ts';
import { frontAt, stripsIn } from '../../kit/templates/crowd/leaves.ts';
import { posed } from '../../kit/templates/crowd/met.ts';
import { ABOUT_A_SORT, closeShapeOf, modelsForChip } from '../../kit/templates/crowd/models.ts';
import { insideOf } from '../../kit/templates/crowd/outlines.ts';
import { leavesOf, stalksOf } from '../../kit/templates/crowd/sprays.ts';
import { type OpenPage, type PinnedBrowser, startBrowser } from '../../tools/browser/browser.ts';
import { randomWholes } from '../random.ts';

/*
 * Two rules stand in the kit twice: once for the chip, which draws, and once for whoever has to know what lies in the middle
 * of a picture without asking the chip. Here the one is held against the other: where the leaves of a crown are, and how the
 * limbs of somebody swing who walks.
 */

const PATIENCE = 60_000;
const random = randomWholes(1802n);

let browser: PinnedBrowser;
let shown: OpenPage;
beforeAll(async () => {
  browser = await startBrowser(resolve(import.meta.dirname, '../..'));
  shown = await browser.open('tests/kit/met/index.html', { width: 64, height: 64 });
  await shown.page.waitForFunction(() => 'met' in globalThis);
}, PATIENCE);
afterAll(() => browser?.close());

/** A number of 16 bits, as the chip packs it. */
function fromHalf(bits: number): number {
  const [power, rest] = [Math.floor(bits / 2 ** 10) % 2 ** 5, bits % 2 ** 10];
  return power === 0 ? rest / 2 ** 24 : (1 + rest / 2 ** 10) * 2 ** (power - 15);
}

/** To the right, up in the picture and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: readonly [number, number, number]): readonly number[] {
  return [right, (ahead + up) / Math.SQRT2, (up - ahead) / Math.SQRT2];
}

/** The crowns whose leaves lie along stalks. All others have theirs in clumps. */
const onStalks = Array.from({ length: PICTURES }, (_, picture) => picture).filter((picture) => {
  return growthIn(picture).lies !== 'in clumps';
});

/** Three round crowns and a flat one. */
const SOME_IN_CLUMPS = [0, 3, 9, picturesOf('flat').first];

/** The picture of a crown reaches so far to every side, in halves of the crown's width. */
const REACHES = 1.15;

describe('the rules that stand in the kit twice', { timeout: PATIENCE }, () => {
  test.each(SOME_IN_CLUMPS)('the leaves of crown %i lie where the chip has them', async (crown) => {
    const text = await shown.page.evaluate((which) => globalThis.met.crown(which), crown);
    expect(shown.faults).toEqual([]);
    const picture = Buffer.from(text, 'base64');
    const side = CROWNS.side;
    let [same, asked] = [0, 0];
    for (let round = 0; round < 1500; round += 1) {
      const [column, row] = [random(0, side), random(0, side)];
      const place = [column, row].map((at) => (2 * (at + 0.5)) / side - 1) as [number, number];
      const own = frontAt(crown, [place[0] * REACHES, -place[1] * REACHES]);
      const at = 4 * (row * side + column);
      const [toward, isThere] = [picture[at + 2] as number, picture[at + 3] as number];
      asked += 1;
      if (isThere === 0) {
        if (own === Number.NEGATIVE_INFINITY) same += 1;
        continue;
      }
      // The picture tells it in 255 steps.
      if (Math.abs((toward / 127.5 - 1) * REACHES - own) < 0.01) same += 1;
    }
    // Right at the edge of a leaf the two may see another one.
    expect(same / asked).toBeGreaterThan(0.985);
  });

  test.each(SOME_IN_CLUMPS)('the wood of crown %i grows where the chip has it', async (crown) => {
    const words = await shown.page.evaluate((which) => globalThis.met.wood(which), crown);
    expect(shown.faults).toEqual([]);
    const strips = stripsIn(crown);
    expect(words.length).toBe(6 * strips.length);
    const half = (word: number, nth: 0 | 1) => (nth === 0 ? word % 2 ** 16 : Math.floor(word / 2 ** 16));
    const furthest = strips.map(({ starts, bends, ends, wide }, at) => {
      const own = words.slice(6 * at, 6 * at + 6);
      const steps = own.slice(0, 5).flatMap((word) => [half(word, 0), half(word, 1)]);
      const places = [starts, bends, ends].flatMap(asSeen);
      const apart = places.map((part, nth) => {
        const step = steps[nth] as number;
        return Math.abs((step < 2 ** 15 ? step : step - 2 ** 16) / 16384 - part);
      });
      const widths = wide.map((part, nth) => {
        return Math.abs(fromHalf(half(own[5] as number, nth as 0 | 1)) - part);
      });
      return Math.max(...apart, ...widths);
    });
    // A crown is some 10 m wide, so this is about 2 mm.
    expect(Math.max(...furthest)).toBeLessThan(0.0005);
  });

  test.each(onStalks)('the leaves and the stalks of crown %i grow where the chip has them', async (crown) => {
    const [leaves, stalks] = await shown.page.evaluate(
      (which) => Promise.all([globalThis.met.spray(which, 'leaves'), globalThis.met.spray(which, 'stalks')]),
      crown,
    );
    expect(shown.faults).toEqual([]);
    const long = longOf(growthIn(crown).tall);
    const flat = (seen: readonly number[]) => seen.map((part, axis) => (axis === 0 ? part : part / long));
    const isThere = (told: readonly number[]) => (told[11] as number) > 0;
    const apart = (one: readonly number[], other: readonly number[]) => {
      return Math.hypot(...one.map((part, at) => part - (other[at] as number)));
    };

    const onChip = (leaves as number[][]).filter(isThere);
    const own = [...leavesOf(crown)];
    expect(onChip.length).toBe(own.length);
    let [offPlace, offWay, offLook, offSize] = [0, 0, 0, 0];
    for (const [at, { place, points, faces, half }] of own.entries()) {
      const told = onChip[at] as number[];
      const looks = asSeen(faces);
      // Leaves have two sides alike, and the chip keeps the one that the eye sees.
      const side = (looks[2] as number) < 0 ? -1 : 1;
      offPlace = Math.max(offPlace, apart(told.slice(0, 3), flat(asSeen(place))));
      offWay = Math.max(offWay, apart(told.slice(3, 6), asSeen(points)));
      // Of one that is seen from its edge either side may be the one.
      if (Math.abs(looks[2] as number) > 0.02)
        offLook = Math.max(
          offLook,
          apart(
            told.slice(6, 9),
            looks.map((part) => side * part),
          ),
        );
      offSize = Math.max(offSize, ...half.map((part, nth) => Math.abs((told[9 + nth] as number) / part - 1)));
    }
    // The chip counts with fewer digits. That tells most for the thousands of leaves of a cushion of moss, which is some 10 cm
    // wide.
    expect(offPlace).toBeLessThan(0.002);
    expect(offWay).toBeLessThan(0.03);
    expect(offLook).toBeLessThan(0.05);
    expect(offSize).toBeLessThan(0.06);

    const strips = stalksOf(crown);
    expect((stalks as number[][]).filter(isThere).length).toBe(strips.length);
    for (const [at, { starts, bends, ends, wide, isRound }] of strips.entries()) {
      const told = (stalks as number[][])[at] as number[];
      const places = [starts, bends, ends].flatMap((place) => flat(asSeen(place)));
      expect(apart(told.slice(0, 11), [...places, ...wide])).toBeLessThan(0.0015);
      expect(told[11]).toBe(isRound ? 2 : 1);
    }
  });

  test.each(OUTLINES.map((name, which) => [name, which] as const).slice(3))(
    'the outline of %s runs where the chip has it',
    async (name, which) => {
      const onChip = await shown.page.evaluate((which) => globalThis.met.outline(which), which);
      expect(shown.faults).toEqual([]);
      const side = Math.sqrt(onChip.length);
      const furthest = onChip.map((inside, at) => {
        const place = [at % side, Math.floor(at / side)].map((own) => ((own + 0.5) / side) * 2 - 1);
        return Math.abs(inside - insideOf(name, place as [number, number]));
      });
      expect(Math.max(...furthest)).toBeLessThan(0.002);
    },
  );

  test('the limbs of whoever walks swing as the chip has them, and those of a horse', async () => {
    const { rows } = await modelsForChip(async () => {});
    const word = new DataView(rows.buffer, rows.byteOffset);
    for (const [name, chance] of [
      ['person', 0] as const,
      ['person', 1] as const,
      ['person', 4] as const,
      ['person', 12] as const,
      ['rider', 3] as const,
      ['cart', 1] as const,
    ]) {
      const look = numberOfCrowd(name) as number;
      const shape = closeShapeOf(look, chance);
      if (!shape) throw new Error('Nobody looks like that.');
      const told = word.getUint32(16 * (look * (ABOUT_A_SORT + KINDS) + ABOUT_A_SORT + chance), true);
      const [first, many] = [told % 2 ** 20, Math.floor(told / 2 ** 20)];
      expect(many).toBe(shape.faces.length);
      for (const [behind, speed] of [
        [0, 0] as const,
        [100, 1.3] as const,
        [100.31, 1.3] as const,
        [100.9, 1.3] as const,
      ]) {
        const walks = { behind, speed, high: shape.high, first, many };
        const onChip = await shown.page.evaluate((walks) => globalThis.met.pose(walks), walks);
        const own = posed(shape.faces, shape.high, { behind, speed }).flatMap(({ corners }) => corners);
        const furthest = Math.max(
          ...own.map((corner, at) => {
            return Math.hypot(...corner.map((part, axis) => part - (onChip[at]?.[axis] as number)));
          }),
        );
        // The chip has every corner in steps of 1/256 m.
        expect(furthest).toBeLessThan(0.006);
      }
    }
    expect(shown.faults).toEqual([]);
  });
});
