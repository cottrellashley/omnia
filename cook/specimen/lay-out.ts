import type { PageLink } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { CannotCook } from '../cannot.ts';
import type { PageFile } from '../page.ts';
import { inKiB } from '../words.ts';
import { pageOfSpecimen, type SampleToLayOut } from './page.ts';

/** What comes of a sample that is laid out: its page, or why it can have none as its recipe stands. */
export type LaidOutSample = PageLink | { readonly fault: string };

/** Lays out a sample, and gives the file of its page with it. */
export async function layOut(
  sample: SampleToLayOut,
): Promise<{ readonly laidOut: LaidOutSample; readonly files: readonly PageFile[] }> {
  try {
    const page = await pageOfSpecimen(sample);
    const fault = await tooLarge(sample, page);
    if (fault !== undefined) return { laidOut: { fault }, files: [] };
    return { laidOut: { page: page.name, bytes: page.file.length }, files: [page] };
  } catch (error) {
    if (!(error instanceof CannotCook)) throw error;
    // On its way from one thread to another an error forgets what sort it is of. Its words stay as they are.
    return { laidOut: { fault: error.message }, files: [] };
  }
}

const MOST_KIB = limits.line.firstPage.atMostKiB;

/** What is wrong with the page of a specimen where it is too large. It names the largest of its pieces first. */
async function tooLarge(sample: SampleToLayOut, { file }: PageFile): Promise<string | undefined> {
  if (file.length <= MOST_KIB * 1024) return undefined;
  const { id, pieces } = sample;
  const alone = await Promise.all(
    pieces.map(async (piece, nth) => {
      const { file } = await pageOfSpecimen({ ...sample, pieces: [piece] });
      return { name: piece.name ?? `piece ${nth + 1}`, bytes: file.length };
    }),
  );
  return [
    `The page of the specimen "${id}" takes ${inKiB(file.length)}, and it may take no more than ${MOST_KIB} KiB.`,
    'Whoever zooms into it waits for this page. Each of its pieces takes, by itself:',
    ...alone.toSorted((a, b) => b.bytes - a.bytes).map(({ name, bytes }) => `  ${inKiB(bytes)}  "${name}"`),
    'Lay out fewer copies of the largest, or build it from fewer forms. A crowd or a frame that repeats takes one box of it.',
  ].join('\n');
}
