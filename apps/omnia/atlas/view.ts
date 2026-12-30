import type { Theme } from '../../../contract/theme.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import { type ExactDate, inSteps, spanBetween, spanOfSteps } from '../../../contract/time/dates.ts';
import { isStill, STILL } from '../../../contract/time/pace.ts';
import type { Engine } from '../../../engine/act/engine.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId, write } from '../by-id.ts';
import data from './directory.json' with { type: 'json' };
import { changes } from './layer.ts';
import { earth } from './paint.ts';
import { type District, days, exact, type Stop, sample, signed, time } from './records.ts';
import './view.css';

const items = data as unknown as Stop[];
function node<T extends keyof HTMLElementTagNameMap>(kind: T, text?: string) {
  const el = document.createElement(kind);
  if (text) el.textContent = text;
  return el;
}
function labelDate(text: string, clock = false) {
  if (clock && text.includes(' ')) return text.split(' ')[1]?.slice(0, 5) + ' UTC';
  const n = Number.parseInt(text, 10);
  if (n <= 0) return `${(1 - n).toLocaleString('en')} BC`;
  return text.split(' ')[0] ?? text;
}
const fold = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const search = items.map((row) => ({
  row,
  terms: fold([row.name, row.location, row.kind, row.period].join(' ')).replaceAll('-', ' '),
}));
export function matches(words: string) {
  const query = fold(words.trim()).replaceAll('-', ' ');
  if (!query) return items;
  return search
    .filter((item) => item.terms.includes(query))
    .sort((a, b) => a.terms.indexOf(query) - b.terms.indexOf(query))
    .map((item) => item.row);
}
export function createAtlas(calendar: Calendar, present: ExactDate, act: Engine['act'], theme: () => Theme) {
  const trigger = byId<HTMLButtonElement>('living');
  const world = byId('universe');
  const box = node('section');
  box.id = 'atlas-panel';
  box.hidden = true;
  box.setAttribute('aria-label', 'Earth atlas');
  box.dataset.overPicture = '';
  const home = node('div');
  home.className = 'atlas-head';
  const button = (label: string, onClick: () => void) => {
    const el = node('button', label);
    el.type = 'button';
    el.onclick = onClick;
    return el;
  };
  const back = button('Earth atlas', () => menu(true));
  const close = button('×', () => menu(false));
  close.setAttribute('aria-label', 'Close Earth atlas');
  home.append(back, close);
  const browse = node('div');
  browse.id = 'atlas-browse';
  const controls = node('div');
  controls.className = 'atlas-tabs';
  const cities = button('Cities', () => tab(true)),
    nature = button('Natural events', () => tab(false));
  controls.append(cities, nature);
  const input = node('input');
  input.type = 'search';
  input.placeholder = 'Find by place, event or date';
  input.setAttribute('aria-label', 'Search Earth atlas');
  const list = node('div');
  list.id = 'atlas-list';
  const count = node('small');
  count.setAttribute('role', 'status');
  browse.append(controls, input, list, count);
  const detail = node('div');
  detail.id = 'atlas-focus';
  detail.hidden = true;
  const label = node('small'),
    title = node('h2'),
    where = node('p');
  const play = button('Play', playPeriod),
    reset = button('Recentre', () => {
      if (chosen) go(chosen);
    });
  const site = button('View archaeological site', () => {
    if (chosen?.site) move(chosen, chosen.site.at, 4100);
  });
  site.className = 'atlas-site';
  const range = node('input');
  range.type = 'range';
  range.min = '0';
  range.max = '10000';
  range.setAttribute('aria-label', 'Explore this period');
  const date = node('output');
  const actions = node('div');
  actions.className = 'atlas-play';
  actions.append(play, date, reset);
  const ends = node('div');
  ends.className = 'atlas-ends';
  const begin = button('', () => seek(0)),
    finish = button('', () => seek(1));
  ends.append(begin, finish);
  const note = node('details');
  note.append(node('summary', 'Evidence and sources'));
  const caption = node('p'),
    refs = node('div');
  note.append(caption, refs);
  const context = node('span');
  context.className = 'atlas-context';
  detail.append(label, title, where, actions, range, ends, context, site, note);
  const toggle = node('label');
  const show = node('input');
  show.type = 'checkbox';
  show.checked = true;
  toggle.append(show, document.createTextNode('Show natural events'));
  toggle.className = 'atlas-enable';
  box.append(home, browse, detail, toggle);
  const key = button('', () => {
    if (nearby) showDetail(nearby);
  });
  key.id = 'atlas-key';
  key.hidden = true;
  key.dataset.overPicture = '';
  world.append(box, key);
  let chosen: Stop | undefined, nearby: Stop | undefined;
  let last: Shown | undefined;
  let city = true;
  let playing = false;
  let fresh = false;
  let clock = false;
  let pending = false;
  let from = 0,
    to = 0;
  let info = '';
  let slider: number | undefined;
  const layer = changes(world, calendar, items, paint);
  function paint() {
    if (!last) return;
    const map = layer.paint(
      last,
      theme(),
      chosen?.kind === 'district' ? undefined : chosen?.id,
      show.checked,
    );
    nearby = map ? items.find((item) => item.id === map.id) : undefined;
    key.hidden = !box.hidden || !map;
    if (map) write(key, `${map.name} · ${map.basis === 'observations' ? 'Modelled view' : 'Illustration'}`);
    if (!chosen) return;
    const row = chosen;
    const now = days(last.view.date);
    const ratio = Math.max(0, Math.min(1, (now - from) / (to - from)));
    if (slider === undefined) range.value = String(Math.round(ratio * 10000));
    const dateLabel = labelDate(calendar.inWords(last.view.date), clock);
    write(date, now < from ? 'Before period' : now > to ? 'After period' : dateLabel);
    const running = !isStill(last.view.pace);
    write(play, running ? 'Pause' : 'Play');
    if (playing && running && now >= to && !pending) {
      pending = true;
      queueMicrotask(() => {
        pending = false;
        if (chosen === row && playing) seek(1);
      });
    }
    if (row.kind === 'district') return;
    const rec = layer.get(row.id)?.row;
    const state = rec?.id ?? (layer.failed(row.id) ? 'failed' : 'waiting');
    if (info === state) return;
    info = state;
    refs.replaceChildren();
    if (!rec) {
      write(context, state === 'failed' ? 'Event unavailable. Retrying…' : 'Loading event…');
      return;
    }
    write(
      context,
      rec.basis === 'observations' ? 'Observations with illustrative detail' : 'Illustrative reconstruction',
    );
    write(caption, rec.note);
    for (const source of rec.sources) link(source.credit, source.link, source.title);
  }
  function link(name: string, href: string, titleText: string) {
    const a = node('a', `${name} ↗`);
    a.href = href;
    a.title = titleText;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    refs.append(a);
  }
  function filter() {
    const rows = matches(input.value).filter((r) => (r.kind === 'district') === city);
    const nodes = rows.map((r) => {
      const el = button('', () => go(r));
      el.dataset.location = r.id;
      el.append(node('strong', r.name), node('span', city ? r.location : `${r.period} · ${r.location}`));
      return el;
    });
    list.replaceChildren(...nodes);
    list.scrollTop = 0;
    write(count, `${rows.length} ${city ? 'survey areas' : 'episodes'}`);
    if (!nodes.length) list.append(node('p', 'No matches in this collection.'));
  }
  function tab(value: boolean) {
    city = value;
    cities.setAttribute('aria-pressed', String(value));
    nature.setAttribute('aria-pressed', String(!value));
    input.value = '';
    filter();
  }
  function menu(on: boolean) {
    release();
    chosen = undefined;
    setReadingKey('atlas', undefined);
    box.hidden = !on;
    trigger.setAttribute('aria-expanded', String(on));
    back.textContent = 'Earth atlas';
    back.disabled = true;
    browse.hidden = false;
    detail.hidden = true;
    if (on) {
      tab(city);
      input.focus({ preventScroll: true });
    } else byId('place').focus({ preventScroll: true });
    paint();
  }
  function release() {
    if (slider !== undefined) cancelAnimationFrame(slider);
    slider = undefined;
    if (playing) {
      playing = false;
      act({ pace: STILL });
    }
  }
  function showDetail(row: Stop) {
    release();
    chosen = row;
    setReadingKey('atlas', row.id);
    site.hidden = !row.site;
    info = '';
    city = row.kind === 'district';
    box.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    browse.hidden = true;
    detail.hidden = false;
    note.open = false;
    back.disabled = false;
    back.textContent = '‹  Earth atlas';
    write(title, row.name);
    write(label, city ? `District · ${row.period}` : `${row.kind.replaceAll('-', ' ')} · ${row.period}`);
    write(where, row.location);
    const lon = city ? row.ground[0] : undefined;
    from = time(calendar, row.start, lon);
    to = Math.min(days(present), time(calendar, row.end, lon));
    clock = to - from < 1 && String(row.start).split(' ')[0] === String(row.end).split(' ')[0];
    begin.textContent = labelDate(String(row.start), clock);
    finish.textContent = labelDate(String(row.end), clock);
    fresh = false;
    refs.replaceChildren();
    caption.textContent = '';
    if (city) {
      const r = row as District;
      write(
        context,
        `${r.buildings.toLocaleString('en')} footprints · ${r.streets.toLocaleString('en')} street segments`,
      );
      write(
        caption,
        `This survey covers a ${Math.round(r.across)} m area. Present-day outlines are simplified. Earlier buildings, changes of use, planting and traffic are illustrative. Unknown heights are estimated.`,
      );
      if (row.site) {
        caption.textContent +=
          ' The modern district and the archaeological site are separate places. The site visit shows its geographic setting.';
        link('UNESCO site maps', row.site.link, 'Location of the site');
      }
      link('Overture Maps', 'https://docs.overturemaps.org/attribution/', 'Geography and licences');
      link(
        '© OpenStreetMap contributors',
        'https://www.openstreetmap.org/copyright',
        'Open Database License',
      );
    }
    paint();
  }
  function go(row: Stop) {
    if (!last) return;
    if (row.kind !== 'district') show.checked = true;
    showDetail(row);
    fresh = true;
    move(row, row.ground, row.width);
  }
  function instant(row: Stop, at: number) {
    // Retain exact frame times. Floating-point days lose nanoseconds on a round trip.
    if (row.kind !== 'district') {
      for (const when of [row.start, row.end, row.focus]) {
        const date = calendar.read(String(when)).value?.from;
        if (date && days(date) === at) return date;
      }
    }
    return exact(at);
  }
  function move(row: Stop, ground: readonly [number, number], width: number, at?: number, follow = false) {
    if (!last) return;
    const date = follow
      ? last.view.date
      : instant(row, at ?? Math.max(from, Math.min(to, time(calendar, row.focus, row.ground[0]))));
    const { view } = last;
    act({
      open: {
        release: view.release,
        chosen: earth,
        pin: { follows: 'place' },
        angles: { stars: view.angles.stars, ground },
        date,
        width,
        pace: follow ? view.pace : STILL,
        layers: view.layers,
        marks: [],
      },
      tracking: 'coordinates',
    });
    if (at === undefined) range.focus({ preventScroll: true });
  }
  function follows(row: Stop, at: number) {
    if (row.kind !== 'cyclone-track' && row.kind !== 'aerosol-plume') return;
    const track = layer.get(row.id);
    if (track) return sample(track.knots, at)?.centre;
    return;
  }
  function seek(part: number) {
    if (!chosen) return;
    playing = false;
    fresh = false;
    const t = from + (to - from) * part;
    const at =
      chosen.kind === 'district'
        ? Math.max(from, Math.min(to, Math.floor(t) + (12 - chosen.ground[0] / 15) / 24))
        : t;
    const target = follows(chosen, at);
    if (target) {
      move(chosen, target, chosen.width, at);
      return;
    }
    act({ pace: STILL });
    act({ date: instant(chosen, at) });
  }
  function playPeriod() {
    if (!last || !chosen) return;
    if (!isStill(last.view.pace)) {
      playing = false;
      act({ pace: STILL });
      return;
    }
    const t = days(last.view.date);
    if (t >= to || t < from || (fresh && t >= from + 0.85 * (to - from))) seek(0);
    fresh = false;
    playing = true;
    act({ pace: spanOfSteps(inSteps(spanBetween(exact(from), exact(to))), 18n) });
  }
  input.oninput = filter;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') list.querySelector('button')?.click();
  };
  range.oninput = () => {
    playing = false;
    if (slider === undefined)
      slider = requestAnimationFrame(() => {
        slider = undefined;
        seek(Number(range.value) / 10000);
      });
  };
  show.onchange = paint;
  trigger.onclick = () => menu(!!box.hidden);
  box.onkeydown = (e) => {
    if (e.key === 'Escape') menu(false);
    e.stopPropagation();
  };
  trigger.hidden = false;
  return {
    shown(next: Shown) {
      last = next;
      paint();
      // A scripted camera follows the same instant that the engine just showed.
      // A hand on the view interrupts it. Never step a storm on a separate timer.
      if (playing && chosen && !pending && !isStill(next.view.pace)) {
        const t = days(next.view.date),
          at = next.view.angles.ground;
        const target = follows(chosen, t);
        if (target && at && Math.hypot(signed(at[0] - target[0]), at[1] - target[1]) > 0.0001) {
          const row = chosen;
          queueMicrotask(() => {
            if (playing && chosen === row && last === next) move(row, target, next.view.width, t, true);
          });
        }
      }
    },
    interrupt() {
      fresh = false;
      release();
    },
    visit(id: string, restore = false) {
      const row = items.find((r) => r.id === id);
      if (row) restore ? showDetail(row) : go(row);
      else menu(true);
    },
    toggle: () => menu(!!box.hidden),
    query: (words: string) => (words.trim().length >= 2 ? matches(words).slice(0, 4) : []),
    select: go,
  };
}
