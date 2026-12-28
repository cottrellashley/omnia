import type { BuildingForm } from '../../contract/building-form.ts';
import type { Stays } from '../../contract/lives.ts';
import type { PageName, StaysHeader } from '../../contract/pages.ts';
import type { Offset } from '../../contract/plane.ts';

/** One checked page. The first ring is the outline, the others its courtyards. Offsets are relative to the stay. */
export interface PlanPage {
  readonly page: PageName;
  readonly header: StaysHeader;
  readonly stays: Stays;
  readonly plans: readonly {
    readonly row: number;
    readonly seed: number;
    readonly rings: readonly (readonly Offset[])[];
  }[];
  readonly forms?: readonly BuildingForm[];
}

export interface PlanStart {
  readonly preload: readonly PageName[];
  readonly base: string;
  readonly port: MessagePort;
}

/** The generation changes at each crossing, so a late set of faces cannot enter a later visit. */
export interface PlanZoom {
  readonly expand: boolean;
  readonly generation: number;
}

/** On expansion only the new faces need to cross the thread boundary. */
export type PlanReply =
  | PlanPage
  | { readonly page: PageName; readonly forms: readonly BuildingForm[]; readonly generation: number }
  | { readonly failed: string; readonly generation?: number };

/**
 * Read named pages from the folder containing the files. A page comes first with its outlines.
 * An expansion brings each page again with faces, even if the call came before the page.
 * Collapse stops delivery of faces. The caller can drop them and expand again without another read.
 * This tells what was packed. Only the planner says when or whether a stay is visible.
 */
export function preloadPlans(
  base: string,
  pages: readonly PageName[],
  hear: (batch: PlanPage) => void,
  fail: (why: string) => void,
): { expand(): void; collapse(): void; end(): void } {
  const outlines = new Map<PageName, PlanPage>();
  let ended = false;
  let expanded = false;
  let generation = 0;
  let worker: Worker | undefined;
  let port: MessagePort | undefined;
  function end() {
    if (ended) return;
    ended = true;
    outlines.clear();
    port?.close();
    worker?.terminate();
  }
  function broken(why: string) {
    if (ended) return;
    end();
    fail(why);
  }
  try {
    const folder = new URL(base.endsWith('/') ? base : `${base}/`, document.baseURI);
    worker = new Worker(new URL('../run/worker.ts', import.meta.url), { type: 'module' });
    const { port1, port2 } = new MessageChannel();
    port = port1;
    port.onmessage = ({ data }: MessageEvent<PlanReply>) => {
      if (ended) return;
      if ('generation' in data && (!expanded || data.generation !== generation)) return;
      if ('failed' in data) {
        fail(data.failed);
      } else if ('plans' in data) {
        outlines.set(data.page, data);
        hear(data);
      } else {
        const first = outlines.get(data.page);
        if (!first) return;
        hear({ ...first, forms: data.forms });
      }
    };
    port.onmessageerror = () => broken('The page cannot read the building plans.');
    worker.onerror = ({ message }) => broken(message || 'The worker for the building plans could not start.');
    worker.postMessage({ preload: pages, base: folder.href, port: port2 } satisfies PlanStart, [port2]);
  } catch (error) {
    queueMicrotask(() => broken(error instanceof Error ? error.message : String(error)));
  }
  function zoom(expand: boolean) {
    if (ended || expand === expanded) return;
    expanded = expand;
    generation++;
    port?.postMessage({ expand, generation } satisfies PlanZoom);
  }
  return { expand: () => zoom(true), collapse: () => zoom(false), end };
}
