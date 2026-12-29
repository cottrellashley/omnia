import { beforeAll, describe, expect, test } from 'vitest';
import type { Point } from '../../contract/places.ts';
import type { Specimen } from '../../contract/specimens.ts';
import { type Block, blockOf } from '../../cook/block.ts';
import { worldAsked } from '../../cook/command/recipes.ts';
import { stepsFrom } from '../../cook/directory/materials.ts';
import { pageOfSpecimen } from '../../cook/specimen/page.ts';
import { openedSpecimen, sampleOf } from '../cook/samples.ts';
import { type Tie, tiesIn } from './ties.ts';

/* Where two solids share a part of a face, a chip shows the one in this pixel and the other in the next. */

async function tiesOf(specimen: Specimen): Promise<Tie[]> {
  const { header, specimen: opened } = await openedSpecimen(await pageOfSpecimen(specimen));
  return tiesIn(header, opened);
}

/** A box with a colour, from its lowest corner to its highest. */
function box(wash: string, from: Point, to: Point): string {
  const [low, high] = [from, to];
  const corners = [low[0], high[0]].flatMap((x) =>
    [low[1], high[1]].flatMap((y) => [low[2], high[2]].map((z) => `[${x}, ${y}, ${z}]`)),
  );
  return `  - { name: a box, made of: [{ solid: { corners: [${corners.join(', ')}] }, wash: "${wash}" }] }`;
}

/** Two boxes that lie half in each other, the second one so much higher than the first, and what more there is. */
const boxes = (higher: number, wash = '#304050', more = '') =>
  sampleOf(
    [
      box('#c08050', [-0.2, -0.2, -0.1], [0.2, 0.2, 0.1]),
      box(wash, [0, 0, -0.1 + higher], [0.4, 0.4, 0.1 + higher]),
      more,
    ].join('\n'),
  );

describe('two solids', () => {
  test('that share a part of a face are found, with where that lies', async () => {
    const ties = await tiesOf(boxes(0));
    expect(ties.map(({ pieces }) => pieces)).toEqual([
      [0, 1],
      [0, 1],
    ]);
    // The upper faces share a square, and so do the lower ones.
    for (const { at, wide } of ties) {
      expect(wide).toBeCloseTo(0.2, 2);
      expect([at[0], at[1], Math.abs(at[2])].map((part) => part.toFixed(2))).toEqual([
        '0.10',
        '0.10',
        '0.10',
      ]);
    }
  });

  test('that lie a little apart share nothing, and neither do two of one colour', async () => {
    expect(await tiesOf(boxes(0.001))).toEqual([]);
    expect(await tiesOf(boxes(0, '#c08050'))).toEqual([]);
  });

  test('that a third one hides share nothing that anybody sees', async () => {
    const hides = box('#ffffff', [-0.1, -0.1, -0.2], [0.3, 0.3, 0.2]);
    expect(await tiesOf(boxes(0, '#304050', hides))).toEqual([]);
  });
});

describe('the real samples of matter', () => {
  let block: Block;
  beforeAll(() => {
    const asked = worldAsked('check', ['tests/worlds/matter']);
    if ('fault' in asked) throw new Error(asked.fault);
    block = blockOf(asked.world);
  });

  test('have no two solids that share a part of a face', async () => {
    const samples = new Map(
      block.materials
        .flatMap((name) => block.material(name).states)
        .flatMap(({ sample }) => stepsFrom(block, sample))
        .map((specimen) => [specimen.id, specimen]),
    );
    expect(samples.size).toBeGreaterThan(100);
    for (const [id, specimen] of samples) expect(await tiesOf(specimen), id).toEqual([]);
  });
});
