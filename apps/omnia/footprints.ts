import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { type PlanPage, preloadPlans } from '../../engine/act/engine.ts';
import { appears, type Journey, placements } from './ground.ts';

export interface Sheet {
  canvas: OffscreenCanvas;
  revision: number;
  count: number;
  pages: number;
}

function prepared(batch: PlanPage, route: Journey) {
  const locate = placements(batch, route);
  const marks = batch.plans.map((plan) => {
    const b = locate(plan.row);
    const path = new Path2D();
    const [s, c] = b.north;
    for (const ring of plan.rings) {
      for (const [i, [e, n]] of ring.entries()) {
        const x = b.position[0] + c * e + s * n,
          y = b.position[1] + c * n - s * e;
        if (i === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      path.closePath();
    }
    const colour = Math.round(((plan.seed * 0.61803) % 1) * 255);
    return { b, path, colour };
  });
  return { dates: batch.stays.dates, marks };
}

/** One small plan per patch. Repaint only at a change of membership, never for a camera move. */
export function footprints(
  route: Journey,
  base: string,
  admit: (b: PlanPage) => void,
  clear: () => void,
  changed: () => void,
  fail: (why: string) => void,
) {
  const info = route.aerial;
  const pages = new Map<string, ReturnType<typeof prepared>>();
  let worker: ReturnType<typeof preloadPlans> | undefined;
  let raised = false;
  let sheet: Sheet | undefined;
  let prior = '';
  function end() {
    worker?.end();
    worker = undefined;
    pages.clear();
    sheet = undefined;
    prior = '';
    raised = false;
    clear();
  }
  function receive(batch: PlanPage) {
    if (batch.forms) admit(batch);
    else pages.set(batch.page, prepared(batch, route));
    changed();
  }
  function show(width: number, gap: number, date: ExactDate) {
    if (!info) return;
    const wanted = width < info.span * 1.85 && gap < Math.max(2 * route.across, width * 1.2);
    if (!wanted) {
      if (worker || sheet) end();
      return;
    }
    // Drop the expanded kit on the way out. Keep the flat plans in the aerial range.
    if (raised && width > 4800) {
      worker?.collapse();
      raised = false;
      clear();
    }
    worker ??= preloadPlans(new URL(`${base}pages/`, location.href).href, info.pages, receive, fail);
    if (!raised && width < 3000 && gap < route.across * 1.5) {
      raised = true;
      worker.expand();
    }
    const steps = info.pages.map(
      (key) => pages.get(key)?.dates.findLastIndex((d) => compareDates(d, date) <= 0) ?? -2,
    );
    const key = steps.join(',');
    if (sheet && prior === key) return sheet;
    prior = key;
    sheet ??= { canvas: new OffscreenCanvas(768, 768), revision: 0, pages: 0, count: 0 };
    const ctx = sheet.canvas.getContext('2d');
    if (!ctx) throw new Error('The aerial footprint canvas is unavailable.');
    const half = sheet.canvas.width / 2,
      scale = (2 * half) / route.across;
    ctx.resetTransform();
    ctx.clearRect(0, 0, half * 2, half * 2);
    ctx.setTransform(scale, 0, 0, -scale, half, half);
    sheet.count = 0;
    sheet.pages = pages.size;
    for (const [i, name] of info.pages.entries()) {
      const page = pages.get(name);
      if (!page) continue;
      const reached = steps[i] ?? -1;
      for (const { b, path, colour } of page.marks) {
        if (!appears(b, { reached, least: 0 })) continue;
        ctx.fillStyle = `rgb(${colour},255,0)`;
        ctx.fill(path, 'evenodd');
        sheet.count++;
      }
    }
    sheet.revision++;
    return sheet;
  }
  return { show, end };
}
