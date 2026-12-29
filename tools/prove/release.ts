import { isMade } from '../../contract/made.ts';
import type { Id } from '../../contract/names.ts';
import type { Child } from '../../contract/outside.ts';
import { nameAt, type PageName } from '../../contract/pages.ts';
import type { View, Window } from '../../contract/view.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { cookedForm } from '../../engine/load/fetcher/cooked.ts';
import { keyOf, type Wanted } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { HeldPages } from '../../engine/run/held.ts';
import { wantedFor } from '../../engine/run/wire.ts';

/** A cooked release that the brain can ask about, in the room that the engine itself keeps its pages in. */
export interface OpenRelease {
  readonly known: Known;
  /** Brings the page that says where a thing lies. */
  bring(id: Id): Promise<void>;
  /** All that lies in a thing, by the page that the outside of that thing names. */
  inside(page: PageName): Promise<readonly Child[]>;
  /** The plan of a view, once every page that it asks for is here. */
  planned(view: View, window: Window): Promise<Plan>;
}

/**
 * Opens a release that lies on a shelf. A page is read when a picture needs it, as it is on a line. `onRead` hears of each
 * page that is read, and whether it is one of the directory.
 */
export async function openRelease(
  shelf: Shelf,
  release: string,
  onRead?: (name: PageName, isOfDirectory: boolean) => void,
): Promise<OpenRelease> {
  const held = new HeldPages(release, undefined, undefined, false);
  await letIn({ address: { release, holds: 'root' } });
  if (!held.known) throw new Error(`No release "${release}" lies on this shelf.`);
  // Here a picture waits for its pages, so none of them comes late.
  const known: Known = { ...held.known, late: new Map() };
  return {
    known,
    bring: (of) => letIn({ address: { release, holds: 'thing', of } }),
    async inside(page) {
      await letIn({ page, bytes: 0, holds: 'outsides' });
      return known.children(page) ?? [];
    },
    async planned(view, window) {
      for (;;) {
        const plan = planOf(known, view, window);
        held.start(plan.restsOn);
        if (plan.needs.length === 0) return plan;
        await Promise.all(plan.needs.map((need) => letIn(wantedFor(need))));
      }
    },
  };

  async function letIn(wanted: Wanted): Promise<void> {
    const key = keyOf(wanted);
    if (held.has(key)) return;
    const name = 'page' in wanted ? wanted.page : await nameAt(wanted.address);
    if (isMade(name)) {
      const make = await cookedForm.toMake(name, async (page) => fileOn(shelf, page));
      held.letIn(key, wanted, make().unpacked);
      return;
    }
    const file = shelf.read(name);
    if (file) {
      onRead?.(name, 'address' in wanted);
      const { unpacked } =
        'page' in wanted
          ? await cookedForm.content(file, name)
          : await cookedForm.directory(file, wanted.address);
      held.letIn(key, wanted, unpacked);
    } else if ('address' in wanted) held.nothingAt(key, wanted.address);
    else throw new Error(`The page ${name} is named, and does not lie on the shelf.`);
  }
}

/** The file of a page that another one names. */
function fileOn(shelf: Shelf, page: PageName): Uint8Array<ArrayBuffer> {
  const file = shelf.read(page);
  if (!file) throw new Error(`The page ${page} is named, and does not lie on the shelf.`);
  return file;
}

/** The same release while some of its tiles are still on their way. */
export function without(known: Known, tiles: ReadonlySet<PageName>): Known {
  return { ...known, isHeld: (page) => !tiles.has(page) && known.isHeld(page) };
}

/** The same release so many seconds after some of its tiles have come late, all of them at once. */
export function after(known: Known, seconds: number, tiles: ReadonlySet<PageName>): Known {
  return { ...known, late: new Map([...tiles].map((page) => [page, seconds])) };
}
