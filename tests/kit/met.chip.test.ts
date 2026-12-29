import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { numberOfCrowd } from '../../kit/looks/crowds.ts';
import { CROWNS } from '../../kit/shaders/pieces.ts';
import { KINDS } from '../../kit/templates/crowd/kinds.ts';
import { frontAt, stripsIn } from '../../kit/templates/crowd/leaves.ts';
import { posed } from '../../kit/templates/crowd/met.ts';
import { ABOUT_A_SORT, closeShapeOf, modelsForChip } from '../../kit/templates/crowd/models.ts';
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

/** To the right, up in the picture and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: readonly [number, number, number]): readonly number[] {
  return [right, (ahead + up) / Math.SQRT2, (up - ahead) / Math.SQRT2];
}

/** The picture of a crown reaches so far to every side, in halves of the crown's width. */
const REACHES = 1.15;

describe('the rules that stand in the kit twice', { timeout: PATIENCE }, () => {
  test.each([0, 3, 9, 11])('the leaves of crown %i lie where the chip has them', async (crown) => {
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

  test.each([0, 3, 9, 11])('the wood of crown %i grows where the chip has it', async (crown) => {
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
        return Math.abs(half(own[5] as number, nth as 0 | 1) / 65535 / 16 - part);
      });
      return Math.max(...apart, ...widths);
    });
    // A crown is some 10 m wide, so this is about 2 mm.
    expect(Math.max(...furthest)).toBeLessThan(0.0005);
  });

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
