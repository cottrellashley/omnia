/// <reference types="vite/client" />

import type { Theme } from '../../../contract/theme.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { draw, earth, type Mark } from './paint.ts';
import { days, type Episode, intervals, type Stop, sample, series, signed, time } from './records.ts';

// Each event has its own immutable file. Loading the directory must never pull in all the tracks.
const urls = import.meta.glob<string>('./nature/*.json', {
  query: '?url&no-inline',
  import: 'default',
  eager: true,
});
type Detail = { row: Episode; knots: ReturnType<typeof series> };
export function changes(world: HTMLElement, calendar: Calendar, items: readonly Stop[], refresh: () => void) {
  const active = intervals(
    items
      .filter((r) => r.kind !== 'district')
      .map((row) => {
        const from = time(calendar, row.start),
          end = calendar.read(String(row.end));
        if (!end.value) throw new Error(end.fault);
        const to = String(row.end).includes(':') ? days(end.value.from) : days(end.value.to);
        return { row, from, to };
      }),
  );
  const ink = document.createElement('canvas');
  ink.id = 'earth-ink';
  ink.hidden = true;
  ink.setAttribute('aria-hidden', 'true');
  world.insertBefore(ink, document.getElementById('names'));
  const p = ink.getContext('2d');
  const held = new Map<string, Detail>();
  const loading = new Map<string, AbortController>();
  const failed = new Set<string>();
  let desired = new Set<string>();
  let _retry: number | undefined;
  function read(id: string) {
    const url = urls[`./nature/${id}.json`];
    if (!url || failed.has(id) || loading.has(id) || held.has(id) || loading.size >= 4) return;
    const request = new AbortController();
    loading.set(id, request);
    fetch(url, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw Error('Track unavailable');
        const row: Episode = await response.json();
        if (row.id !== id) throw Error('Wrong event');
        const knots = series(row, calendar);
        if (request.signal.aborted) return;
        held.set(id, { row, knots });
        for (const key of held.keys()) {
          if (held.size <= 12) break;
          if (!desired.has(key)) held.delete(key);
        }
      })
      .catch(() => {
        if (request.signal.aborted) return;
        failed.add(id);
        _retry ??= window.setTimeout(() => {
          _retry = undefined;
          failed.clear();
          refresh();
        }, 4500);
      })
      .finally(() => {
        if (loading.get(id) === request) loading.delete(id);
        if (!request.signal.aborted) refresh();
      });
  }
  let width = 0,
    height = 0;
  let painted = '';
  let visible: Episode | undefined;
  function paint(last: Shown, theme: Theme, selected?: string, enabled = true) {
    const { view } = last;
    if (!last.surface && last.referenceSurface) last = { ...last, surface: last.referenceSurface };
    const surface = last.surface;
    const now = days(view.date);
    const here = view.angles.ground;
    const local = enabled && surface?.thing === earth && view.width >= 80 && view.width < 42_000_000;
    const matches = local
      ? active(now).filter(({ row }) => {
          if (row.width / view.width < 0.012 || view.width < row.width * 0.025) return false;
          if (!here) return true;
          const lat = Math.max(Math.abs(here[1]), Math.abs(row.ground[1]));
          const delta = Math.max(
            Math.abs(here[1] - row.ground[1]),
            Math.abs(signed(here[0] - row.ground[0])) * Math.cos((lat * Math.PI) / 180),
          );
          return (
            delta * 110000 <
            Math.max(row.width * 1.2, (row.reach ?? 0) * 6371000) +
              view.width * Math.max(1.5, Math.max(width, height) / Math.max(1, Math.min(width, height)))
          );
        })
      : [];
    desired = new Set(matches.map((m) => m.row.id));
    if (selected) desired.add(selected);
    for (const [id, req] of loading)
      if (!desired.has(id)) {
        req.abort();
        loading.delete(id);
      }
    if (selected) read(selected);
    for (const id of desired) read(id);
    const marks: Mark[] = [];
    for (const { row, from, to } of matches) {
      const item = held.get(row.id);
      if (!item?.knots.length) continue;
      const { knots } = item;
      const end = knots[knots.length - 1];
      if (!end || now < from || now > to) continue;
      const current = sample(knots, Math.min(now, end.at));
      if (!current || current.strength === 0) continue;
      const pixels = (Math.max(current.length, current.breadth) * Math.min(width, height)) / view.width;
      const weight = Math.min(
        1,
        (pixels - 2) / 11,
        (view.width / row.width - 0.025) * 22,
        (view.width - 80) / 150,
      );
      if (weight > 0) marks.push({ ...item, current, weight });
    }
    if (!marks.length || !p) {
      if (!ink.hidden) ink.hidden = true;
      painted = '';
      visible = undefined;
      return;
    }
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const signature = JSON.stringify([
      surface,
      now,
      width,
      height,
      scale,
      theme,
      selected,
      marks.map((v) => v.row.id),
    ]);
    if (signature === painted) return visible;
    painted = signature;
    if (ink.width !== Math.round(width * scale)) ink.width = Math.round(width * scale);
    if (ink.height !== Math.round(height * scale)) ink.height = Math.round(height * scale);
    p.setTransform(scale, 0, 0, scale, 0, 0);
    p.clearRect(0, 0, width, height);
    visible = undefined;
    for (const mark of marks.sort(
      (a, b) => Number(a.row.id === selected) - Number(b.row.id === selected) || a.row.rank - b.row.rank,
    )) {
      if (draw(p, last, width, height, theme, mark)) visible = mark.row;
    }
    ink.hidden = !visible;
    return visible;
  }
  const resize = new ResizeObserver(() => {
    width = world.clientWidth;
    height = world.clientHeight;
    refresh();
  });
  resize.observe(world);
  window.addEventListener('online', () => {
    failed.clear();
    refresh();
  });
  return { paint, get: (id: string) => held.get(id), failed: (id: string) => failed.has(id) };
}
