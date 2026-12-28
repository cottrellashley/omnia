import { pageName } from '../../contract/pages.ts';
import { read } from '../../contract/reading.ts';
import type { PlanPage, PlanReply, PlanStart, PlanZoom } from '../act/preload.ts';
import { cookedForm } from '../load/fetcher/cooked.ts';
import { filesUnder } from '../load/fetcher/source.ts';
import { formsOf, plansOf } from '../stages/ground/forms.ts';

type Packed = Pick<PlanPage, 'page' | 'header' | 'stays'>;

/** A worker with no screen or picture loop. Never transfer away the bytes needed for the second pass. */
export function startPlans({ base, preload, port }: PlanStart) {
  const source = filesUnder(base);
  const how = { isAnew: false, signal: new AbortController().signal };
  const held = new Map<string, Packed>();
  let generation = 0;
  let expanded = false;
  const send = (reply: PlanReply) => port.postMessage(reply);
  const fail = (page: string, error: unknown, visit?: number) =>
    send({
      ...(visit !== undefined && { generation: visit }),
      failed: `Could not read building page ${page}. ${error instanceof Error ? error.message : String(error)}`,
    });

  function expand({ page, header, stays }: Packed) {
    try {
      send({ page, generation, forms: formsOf(header, stays) });
    } catch (error) {
      fail(page, error, generation);
    }
  }

  port.onmessage = ({ data }: MessageEvent<PlanZoom>) => {
    if (data.generation <= generation) return;
    generation = data.generation;
    expanded = data.expand;
    if (expanded) for (const packed of held.values()) expand(packed);
  };

  // Share a single iterator between a bounded number of reads. Each name is taken exactly once.
  const names = new Set(preload).values();
  async function load() {
    for (const page of names) {
      try {
        if (read(pageName, page).faults) throw new Error('Give a valid content name.');
        const { bytes } = await source.get(page, how);
        const { unpacked } = await cookedForm.content(bytes, page);
        if (!('stays' in unpacked)) throw new Error('This page holds no stays.');
        const { header, stays } = unpacked;
        const packed = { page, header, stays };
        send({ ...packed, plans: plansOf(header, stays) });
        held.set(page, packed);
        if (expanded) expand(packed);
      } catch (error) {
        fail(page, error);
      }
    }
  }
  for (let i = 0; i < Math.min(3, preload.length); i++) void load();
}
