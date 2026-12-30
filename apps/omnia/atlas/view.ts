/// <reference types="vite/client" />
import type { Theme } from '../../../contract/theme.ts';
import type { Calendar } from '../../../contract/time/calendar.ts';
import { type ExactDate, inSteps, spanBetween, spanOfSteps } from '../../../contract/time/dates.ts';
import { isStill, STILL } from '../../../contract/time/pace.ts';
import type { Engine } from '../../../engine/act/engine.ts';
import type { Shown } from '../../../engine/act/notices.ts';
import { setReadingKey } from '../address.ts';
import { byId, write } from '../by-id.ts';
import framing from '../metro/framing.json' with { type: 'json' };
import { area, local, regionAt, regions } from '../metro/region.ts';
import { locate, metropolis } from '../metro/scene.ts';
import data from './directory.json' with { type: 'json' };
import { changes } from './layer.ts';
import { earth } from './paint.ts';
import { type District, days, exact, type Stop, sample, signed, time } from './records.ts';
import './view.css';

type Landmark = {
  year: number;
  title: string;
  ground: [number, number];
  width: number;
  source: string;
  note: string;
};
const frames = framing as unknown as Record<string, { ground: [number, number]; width: number }>;
const sets = import.meta.glob<Landmark[]>('../metro/stops/*.json', { import: 'default', eager: true });
const items: Stop[] = (data as unknown as Stop[]).map((row) => {
  const a = area(row);
  return a ? { ...row, period: a.period, start: a.start } : row;
});
function node<T extends keyof HTMLElementTagNameMap>(kind: T, text?: string) {
  const el = document.createElement(kind);
  if (text) el.textContent = text;
  return el;
}
function labelDate(text: string, clock = false) {
  if (clock && text.includes(' ')) return `${text.split(' ')[1]?.slice(0, 5)} UTC`;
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
  const scales = node('div');
  scales.className = 'metro-scales';
  function focusAt(width: number) {
    if (!chosen || !last) return;
    release();
    const year = Number.parseInt(calendar.inWords(last.view.date), 10);
    const a = regionAt(chosen.id, year);
    const here = last.view.angles.ground;
    const target =
      here && Math.hypot(...local(here, chosen.ground)) < 36000 ? here : (a?.centre ?? chosen.ground);
    move(chosen, target, width || Math.min(chosen.width * 1.65, 500), days(last.view.date));
  }
  scales.append(
    button('Region', () => focusAt(44000)),
    button('City', () => focusAt(13000)),
    button('Streets', () => focusAt(1400)),
    button('Block', () => focusAt(0)),
  );
  const moments = node('select');
  moments.setAttribute('aria-label', 'Jump to a time and place');
  moments.className = 'metro-moments';
  const story = node('p');
  story.className = 'metro-story';
  const credit = node('a');
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  credit.textContent = 'Source ↗';
  let landmarks: Landmark[] = [];
  // Camera commands and the frame they select are asynchronous. A previously rendered
  // date can still arrive between selecting a story and receiving its first frame.
  let arriving: number | undefined;
  function selectYear(year: number, fly: boolean) {
    if (!chosen) return;
    const moment = landmarks.find((m) => m.year === year);
    if (!moment) return;
    setReadingKey('year', String(year));
    moments.value = String(year);
    story.replaceChildren(document.createTextNode(`${moment.note} `));
    if (moment.source) {
      credit.href = moment.source;
      story.append(credit);
    }
    story.hidden = false;
    if (fly) {
      release();
      fresh = false;
      arriving = year;
      move(
        chosen,
        moment.ground,
        moment.width,
        Math.max(from, Math.min(to, time(calendar, year, moment.ground[0]))),
      );
    }
  }
  moments.onchange = () => selectYear(Number(moments.value), true);
  function stops(row: Stop) {
    moments.hidden = row.kind !== 'district';
    story.hidden = true;
    if (moments.hidden) return;
    const region = regions[row.id];
    landmarks =
      sets[`../metro/stops/${row.id}.json`] ??
      (region?.years ?? []).map(([year, radius]) => ({
        year,
        title: radius > 0 ? 'Settlement extent' : 'Gap in settlement',
        ground: [...(region?.ground ?? row.ground)] as [number, number],
        width: Math.min(44500, Math.max(radius * 3, 2400)),
        source: '',
        note: `The settlement model gives ${region?.source} an estimated reach of ${(radius / 1000).toLocaleString('en')} km. Earlier geometry is illustrative.`,
      }));
    // Preserve authored stops. Offer common dates with regional evidence in every other city.
    const observed = [1870, 1900, 1930, 1970, 1975, 1990, 2000, 2020];
    if (row.id !== 'new-york')
      for (const year of observed) {
        if (year < Number(row.start) || landmarks.some((s) => s.year === year)) continue;
        const early = year < 1975;
        landmarks = [
          ...landmarks,
          {
            year,
            title: early ? 'Estimated urban extent' : 'Built-up land',
            width: 19500,
            ground: [...(region?.ground ?? row.ground)] as [number, number],
            source: early
              ? 'https://doi.org/10.6084/m9.figshare.9696218.v1'
              : 'https://doi.org/10.2905/9F06F36F-4B11-47EC-ABB0-4F8B7B1D72EA',
            note: early
              ? 'A model estimates the spread of urban land around this date. The individual streets and buildings are illustrative.'
              : 'Satellite data helps estimate the share of built-up land in each neighbourhood. Building ages are illustrative.',
          },
        ];
      }
    landmarks = [...landmarks].sort((a, b) => a.year - b.year);
    moments.replaceChildren(new Option('Explore the timeline…', '', true, true));
    const first = moments.options[0];
    if (first) first.disabled = true;
    for (const { year, title } of landmarks)
      moments.add(new Option(`${year < 1 ? `${1 - year} BC` : year} · ${title}`, String(year)));
  }
  detail.append(label, title, where, scales, actions, range, ends, moments, story, context, site, note);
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
  let metro: ReturnType<typeof metropolis>;
  function paint() {
    if (!last) return;
    const naturalEvent = !!chosen && chosen.kind !== 'district';
    if (metro === undefined && locate(last, items, naturalEvent)) {
      try {
        metro = metropolis(world, calendar, items, theme);
      } catch (error) {
        console.error(error);
      }
    }
    metro?.(last, naturalEvent);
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
    if (row.kind === 'district') {
      const year = Number.parseInt(calendar.inWords(last.view.date), 10);
      if (arriving === year) arriving = undefined;
      if (arriving === undefined && moments.value !== '' && Number(moments.value) !== year) {
        setReadingKey('year', undefined);
        moments.value = '';
        story.hidden = true;
      }
      const basis =
        row.id === 'london' && year <= 410
          ? 'Londinium · Illustrative reconstruction'
          : row.id === 'london' && year >= 1891 && year <= 1895
            ? '1891–95 survey · Estimated heights'
            : year < 2020
              ? 'Historical reconstruction'
              : 'Modern streets · Estimated heights';
      write(context, basis);
      return;
    }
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
    write(count, `${rows.length} ${city ? 'cities and historic sites' : 'episodes'}`);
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
    setReadingKey('year', undefined);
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
    arriving = undefined;
    if (slider !== undefined) cancelAnimationFrame(slider);
    slider = undefined;
    if (playing) {
      playing = false;
      act({ pace: STILL });
    }
  }
  function showDetail(row: Stop) {
    release();
    setReadingKey('year', undefined);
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
    scales.hidden = !city;
    stops(row);
    write(label, city ? `City · ${row.period}` : `${row.kind.replaceAll('-', ' ')} · ${row.period}`);
    write(
      where,
      city
        ? row.site
          ? 'Archaeological site and present surroundings'
          : 'Historical extent and modern streets'
        : row.location,
    );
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
      write(context, 'Regional land cover · Historical reconstruction');
      write(
        caption,
        `The regional view uses 80 km of mapped land cover. The historical centre and estimated extent follow Omnia’s settlement record for ${regions[r.id]?.source}. The local survey covers ${r.buildings} plots near ${r.location}. Present-day outlines are simplified. Earlier buildings, changes of use, planting and traffic are illustrative. Unknown heights are estimated.`,
      );
      if (row.site) {
        caption.textContent +=
          ' The modern district and the archaeological site are separate places. The site visit shows its geographic setting.';
        link('UNESCO site maps', row.site.link, 'Location of the site');
      }
      link(
        'ESA WorldCover 2021',
        'https://doi.org/10.5281/zenodo.7254221',
        'Modified ESA WorldCover v200, Copernicus Sentinel 2021, CC BY 4.0',
      );
      link(
        'GHS-BUILT-S R2023A',
        'https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php',
        'European Commission, Joint Research Centre. Built-up surface estimates for 1975, 1990, 2000 and 2020.',
      );
      link(
        'gUrban · 1870–1970',
        'https://doi.org/10.6084/m9.figshare.9696218.v1',
        'Li and Zhou. Cropped and softened estimates of urban extent, CC BY 4.0.',
      );
      if (row.id === 'london') {
        link(
          '1891–95 London footprints · EPFL',
          'https://doi.org/10.5281/zenodo.25199855',
          'Rémi Petitpierre et al. Footprints simplified and reprojected. CC BY 4.0',
        );
        link(
          'Londinium · English Heritage',
          'https://www.english-heritage.org.uk/visit/places/london-wall/history/',
          'Ancient layout is illustrative',
        );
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
    const centre = frames[row.id] ?? area(row);
    move(row, centre?.ground ?? row.ground, centre?.width ?? row.width);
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
    arriving = undefined;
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
      if (!row) {
        menu(true);
        return;
      }
      const params = new URLSearchParams(location.search);
      const year = params.get('year');
      const zoom = params.get('scale');
      const width =
        zoom === 'streets' ? 1400 : zoom === 'block' ? 320 : zoom === 'region' ? 44000 : undefined;
      if (!restore && !year && width && row.kind === 'district') {
        showDetail(row);
        fresh = true;
        move(row, area(row)?.ground ?? row.ground, width);
        return;
      }
      if (restore || year) showDetail(row);
      if (
        row.kind === 'district' &&
        year &&
        /^-?\d+$/.test(year) &&
        Number(year) >= Number(row.start) &&
        Number(year) <= Number(row.end)
      ) {
        const target = Number(year);
        if (landmarks.some((m) => m.year === target)) selectYear(target, !restore);
        else if (!restore) {
          const a = area(row);
          const here = regionAt(row.id, target)?.centre ?? row.ground;
          move(
            row,
            here,
            a?.width ?? row.width,
            Math.max(from, Math.min(to, time(calendar, target, here[0]))),
          );
        }
      } else if (!restore) go(row);
    },
    toggle: () => menu(!!box.hidden),
    query: (words: string) => (words.trim().length >= 2 ? matches(words).slice(0, 4) : []),
    select: go,
  };
}
