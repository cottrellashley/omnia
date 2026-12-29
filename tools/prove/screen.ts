import type { Window } from '../../contract/view.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { boxRound, sightOf } from '../../engine/plan/eye.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { startBrowser } from '../browser/browser.ts';
import type { Disc } from './compare.ts';
import type { How } from './page/drawer.ts';
import type { Compared } from './page/page.ts';
import { type Step, WINDOW } from './steps.ts';

/** The pinned browser on its software chip, with a page in it that draws two pictures and compares them. */
export interface Screen {
  /** Draws both sides of a step, and says how far they are apart. */
  compare(step: Step): Promise<Compared>;
  /** A step as a picture, a file in PNG: before it, after it, and eight times the difference, side by side. */
  show(step: Step): Promise<Uint8Array>;
  /** The picture of one plan, in the same form. */
  picture(plan: Plan): Promise<Uint8Array>;
  close(): Promise<void>;
}

/** Opens a screen that draws from the pages on a shelf. It is as large as the window that its plans are made for. */
export async function openScreen(
  repository: string,
  shelf: Shelf,
  how: How = {},
  { across: width, down: height }: Pick<Window, 'across' | 'down'> = WINDOW,
): Promise<Screen> {
  const browser = await startBrowser(repository);
  const { page, faults } = await browser.open('tools/prove/page/index.html', { width, height });
  await page.route('**/pages/*', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1) ?? '';
    const file = shelf.read(name);
    await route.fulfill(file ? { body: Buffer.from(file) } : { status: 404 });
  });
  await page.waitForFunction(() => 'proving' in globalThis);
  await page.evaluate((how) => globalThis.proving.open(how), how);
  const holdsNoFault = () => {
    if (faults.length > 0) throw new Error(`The page says: ${faults.join('\n')}`);
  };
  return {
    async compare({ before, after, theme }) {
      const compared = await page.evaluate(
        ([before, after, discs, theme]) => globalThis.proving.compare(before, after, discs, theme),
        [before, after, discsIn(before, after), theme] as const,
      );
      holdsNoFault();
      return compared;
    },
    async show({ before, after, theme }) {
      const file = await page.evaluate(
        ([before, after, theme]) => globalThis.proving.show(before, after, theme),
        [before, after, theme] as const,
      );
      return Buffer.from(file, 'base64');
    },
    async picture(plan) {
      const file = await page.evaluate((plan) => globalThis.proving.picture(plan), plan);
      holdsNoFault();
      return Buffer.from(file, 'base64');
    },
    close: () => browser.close(),
  };
}

/** The balls that both pictures show whole, as round pieces of the picture. */
function discsIn(before: Plan, after: Plan): Disc[] {
  const balls = new Set(before.things.flatMap(({ thing, ball }) => (ball ? [thing] : [])));
  const { across, down } = after.window;
  const sight = sightOf(after, [across, down]);
  const [aside, up] = sight.reach;
  return after.things.flatMap(({ thing, ball, at, radius }) => {
    const box = ball && balls.has(thing) ? boxRound(at, radius, sight) : undefined;
    if (!box) return [];
    const [left, bottom, right, top] = box;
    if (left <= -aside || bottom <= -up || right >= aside || top >= up) return [];
    const short = Math.min(across, down);
    const middle = [
      across / 2 + ((left + right) / 2) * short,
      down / 2 - ((bottom + top) / 2) * short,
    ] as const;
    // One pixel more, because its edge lies between two.
    return [{ middle, radius: (Math.max(right - left, top - bottom) / 2) * short + 1 }];
  });
}
