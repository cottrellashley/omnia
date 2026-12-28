import type { Pair } from '../../contract/places.ts';
import { compassAt, offsetOf, pairOf, wayTo } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { openEngine, type StayEvent } from '../../engine/act/engine.ts';
import { footprints } from './footprints.ts';
import { between, distance, hold, pinAt, position, under } from './globe.ts';
import {
  appears,
  type Building,
  type Camera,
  ease,
  type Journey,
  nearCentre,
  pick,
  placeBuildings,
  project,
  type Target,
} from './ground.ts';
import { landscape } from './landscape.ts';
import { type MatterAsset, readMatter } from './matter/matter.ts';
import { controls } from './styles/controls.ts';

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const widthText = (w: number) =>
  w >= 1000
    ? `${Math.round(w / 1000).toLocaleString('en-US')} km`
    : w >= 1
      ? `${w.toFixed(w < 10 ? 1 : 0)} m`
      : w >= 0.01
        ? `${(w * 100).toFixed(1)} cm`
        : `${(w * 1000).toFixed(1)} mm`;
const degrees = Math.PI / 180;

async function json(url: string) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return response.json();
}

function buildControls() {
  document.title = 'Omnia · Earth to material';
  document.body.className = 'journey';
  document.body.innerHTML = `<main id="place" aria-label="Omnia world">
  <canvas id="land" aria-label="Earth and its buildings"></canvas>

  <button id="pin" type="button"><i></i><span id="place-name"></span></button>
  <div id="explain" role="status">Opening the world…</div>
  </main>
  <header><div class="wordmark"><i></i> OMNIA</div>
   <nav aria-label="Zoom destinations"><button data-stop="0">Earth</button><button data-stop="1">City</button><button data-stop="5">Aerial</button><button data-stop="2">Buildings</button><button data-stop="3">Surface</button><button data-stop="4">Material</button></nav>
   <div class="utilities"><button id="inspect" aria-expanded="false" aria-controls="report"><i></i> Engine</button>
    <button id="settings" type="button" title="Settings" aria-label="Settings" aria-expanded="false" aria-controls="themes">
     <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
      <path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>
     </svg><span>Settings</span>
    </button>
    <section id="themes" aria-label="Settings" hidden><h2>Theme</h2></section>
   </div>
  </header>
  <aside id="report" hidden><h2>Inside this view</h2><dl>
  <dt>Release</dt><dd id="release-name"></dd><dt>Imagery in memory</dt><dd id="imagery"></dd>
  <dt>Global tiles in view</dt><dd id="tiles"></dd><dt>Building pages in use</dt><dd id="used"></dd><dt>Building pages fetched</dt><dd id="fetched"></dd>
  <dt>2D plans</dt><dd id="plans"></dd><dt>Time layers</dt><dd id="era"></dd>
  <dt>Harbour assets</dt><dd id="traffic"></dd>
  <dt>Building meshes</dt><dd id="meshes"></dd><dt>Forms in memory</dt><dd id="held"></dd><dt>Eligible at this date and scale</dt><dd id="eligible"></dd>
  <dt>Buildings drawn</dt><dd id="drawn"></dd>
  <dt>Material asset</dt><dd id="asset"></dd><dt>Planner</dt><dd id="state">Opening</dd></dl>
  <p id="credit"></p><p id="sources"></p><p id="attribution"></p></aside>
  <section id="tools" aria-label="Zoom controls"><button id="home" aria-label="Return to site"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.6"><path d="M12 22C8 17 4 13 4 9a8 8 0 1 1 16 0c0 4-4 8-8 13Z"/><circle cx="12" cy="9" r="2.7"/></svg></button><button id="plus" aria-label="Zoom in">+</button><button id="minus" aria-label="Zoom out">−</button></section>
  <div id="source-note"></div>
  <div id="failure" role="alert" hidden></div>
  <footer>
  <div id="identity"><div><span id="place-title"></span><span id="what"></span></div><div id="coordinates"></div><div id="scale"></div></div>
  <div id="timebar"><button id="back" aria-label="Play backwards">◀</button><button id="play" aria-label="Play forwards">▶</button>
   <input id="when" type="number" aria-label="Year" step="1">
   <div class="years"><input id="years" aria-label="Time" type="range" step="1"><div id="ticks"></div></div>
   <button id="today">Today</button>
  </div>
  <div id="hint"></div>
  </footer>`;
}

export async function start(name: string) {
  if (!/^[a-z0-9_-]+$/i.test(name)) throw new Error('Choose a local release by name.');
  const root = `/cooked/${name}/`;
  const route: Journey = await json(`${root}journey.json`);
  if (route.revision !== undefined && !/^[0-9a-f]{64}$/.test(route.revision))
    throw new Error('Invalid local revision.');
  const base = route.revision ? `${root}${route.revision}/${name}/` : root;
  const reading = calendarOf(route.calendar);
  if (!reading.value) throw new Error('The calendar of this release is missing.');
  const calendar = reading.value;
  buildControls();
  const words = (d: ExactDate) => Number.parseInt(calendar.inWords(d), 10);
  const first = words(route.first),
    last = words(route.present);
  const replay = route.earliest ? clamp(words(route.earliest), first, last) : first;
  const slider = get<HTMLInputElement>('years'),
    when = get<HTMLInputElement>('when');
  for (const control of [slider, when]) {
    control.min = String(first);
    control.max = String(last);
  }
  const stops = [route.radius * 2.82, 34000, Math.min(650, route.across * 0.73), 28, 0.045, 5600] as const;
  const limits = [0.001, route.radius * 4] as const;
  const menu = [...document.querySelectorAll<HTMLButtonElement>('[data-stop]')];
  const locations = [
    first,
    ...Array.from({ length: 3 }, (_, i) => Math.round((first + ((i + 1) * (last - first)) / 4) / 10) * 10),
    last,
  ];
  for (const y of locations) {
    const button = document.createElement('button');
    button.textContent = String(y);
    button.onclick = () => setYear(y);
    get('ticks').append(button);
  }
  const params = new URLSearchParams(location.hash.slice(1));
  let requested = clamp(Number(params.get('width')) || stops[0], ...limits);
  let goal = requested;
  let year = clamp(Math.round(Number(params.get('year')) || last), first, last);
  function atYear(y: number) {
    if (y === last) return route.present;
    const d = readGivenDate(y, calendar).value?.date;
    if (!d) throw new Error('The year cannot be read.');
    return compareDates(d, route.present) > 0
      ? route.present
      : compareDates(d, route.first) < 0
        ? route.first
        : d;
  }
  get('place-name').textContent = route.name;
  get('release-name').textContent = name;
  get('sources').textContent =
    route.sources.find((s) => s.title.includes('footprint'))?.credit ?? route.sources[0]?.credit ?? '';
  function fault(message: string) {
    get('failure').hidden = false;
    get('failure').textContent = message;
  }
  const land = get<HTMLCanvasElement>('land');
  get('attribution').textContent = route.planet?.credit ?? '';
  if (route.clouds) get('attribution').append(' · ', route.clouds.credit);
  if (route.land) get('attribution').append(' · ', route.land.credit);
  if (route.aerial) get('attribution').append(' · ', route.aerial.credit);
  if (route.avenues) get('attribution').append(' · ', route.avenues.credit);
  const home = get('home');
  home.title = `Return to ${route.name}`;
  home.setAttribute('aria-label', home.title);
  for (const { name, url } of route.planet?.credits ?? []) {
    if (!url.startsWith('https://')) continue;
    const link = document.createElement('a');
    link.href = url;
    link.textContent = name;
    link.rel = 'noreferrer';
    link.target = '_blank';
    const parent = get('source-note');
    if (parent.childNodes.length) parent.append(' · ');
    parent.append(link);
  }
  if (route.streets) get('sources').append(' · ', route.streets.credit);
  const compass = compassAt(route.center);
  const held = new Map<string, Building[]>();
  let shown: Extract<StayEvent, { view: View }> | undefined;
  let visible: Building[] = [],
    camera: Camera | undefined;
  let scheduled = 0,
    move = 0,
    clock = 0,
    playing = 0,
    fetched = 0,
    ended = false;
  let focus: Target | undefined,
    manual = false,
    cacheKey = '',
    patch: MatterAsset | undefined,
    abort: AbortController | undefined;
  const coords = ['lon', 'lat'].map((key) => params.get(key));
  let geo: Pair = coords.every((n) => n !== null && Number.isFinite(+n))
    ? position(Number(coords[0]), Number(coords[1]))
    : route.center;
  let panX = 0,
    panY = 0;
  let gap = 0;
  const siteRange = route.across * 0.55;
  const floorAway = Math.min(3200, route.radius * 0.3);
  function aim(point: Pair) {
    geo = point;
    gap = distance(point, route.center, route.radius);
    [panX, panY] =
      gap < route.radius * 0.2
        ? offsetOf(compass, compassAt(point).up, route.radius)
        : [route.radius, route.radius];
  }
  aim(geo);
  if (gap > siteRange) goal = requested = Math.max(floorAway, requested);
  // Save a ray, not a material name. On arrival the building has to supply the same surface again.
  const ray = { width: 1, aspect: 1, at: [0, 0, 0], tilt: TILT * degrees } as const;
  const u = Number(params.get('u')),
    v = Number(params.get('v'));
  let saved = Number.isFinite(u) && Number.isFinite(v) ? params.get('building') : null;
  let loaded = 0;

  const scene = landscape(land, route, base, drawSoon, fault);
  const palette = controls(params, drawSoon, get('settings'), get('themes'), () => {
    get('report').hidden = true;
    get('inspect').setAttribute('aria-expanded', 'false');
  });
  const matter = scene.matter;
  function drawSoon() {
    if (!scheduled && !ended) scheduled = requestAnimationFrame(draw);
  }
  function evict(page: string) {
    for (const b of held.get(page) ?? []) scene.drop(b.key);
    held.delete(page);
  }
  const plans = footprints(
    route,
    base,
    (batch) => {
      if (batch.forms) held.set(batch.page, placeBuildings({ ...batch, forms: batch.forms }, route));
    },
    () => {
      for (const key of held.keys()) evict(key);
    },
    drawSoon,
    fault,
  );
  function onStays(event: StayEvent) {
    if ('reset' in event) {
      plans.end();
      shown = undefined;
    } else if ('evicted' in event) {
      if (!route.aerial) evict(event.evicted);
    } else if ('page' in event) {
      fetched++;
      if (route.aerial) return;
      evict(event.page);
      held.set(event.page, placeBuildings(event, route));
    } else {
      if (
        shown?.view.width === event.view.width &&
        compareDates(shown.view.date, event.view.date) === 0 &&
        shown.shown.length === event.shown.length &&
        shown.shown.every(
          (old, i) =>
            old.page === event.shown[i]?.page &&
            old.reached === event.shown[i]?.reached &&
            old.least === event.shown[i]?.least,
        )
      )
        return;
      shown = event;
    }
    drawSoon();
  }
  function eyeAt(w: number): Pair {
    if (!focus || w > 330) return geo;
    const [x, y] = centre(w);
    return pairOf(wayTo(compass, [x, y], route.radius));
  }
  function viewAt(w: number): View {
    return {
      release: name,
      chosen: route.body,
      pin: { follows: 'place' },
      angles: {
        stars: route.center,
        ground: eyeAt(w),
      },
      width: w,
      date: atYear(year),
      pace: STILL,
      layers: [],
      marks: [],
    };
  }
  const engine = openEngine(get('place'), {
    release: base,
    view: viewAt(requested),
    onStays,
    deferForms: !!route.aerial,
  });
  engine.listen((notice) => {
    if ('broken' in notice) fault(notice.broken);
    else if ('refused' in notice) fault(JSON.stringify(notice.why));
    else if ('chip' in notice && notice.chip !== 'open') fault(notice.why);
    else if ('view' in notice) {
      if (get('state').textContent !== notice.settled) get('state').textContent = notice.settled;
    }
  });
  function centre(w: number): [number, number, number] {
    const t = focus ? ease(330, 70, w) : 0,
      back = 1;
    return [
      panX * back * (1 - t) + (focus?.at[0] ?? 0) * t,
      panY * back * (1 - t) + (focus?.at[1] ?? 0) * t,
      (focus?.at[2] ?? 0) * t,
    ];
  }
  function updateMatter(key: string) {
    if (cacheKey === key) return;
    abort?.abort();
    patch = undefined;
    cacheKey = key;
    if (!key) {
      matter.dispose();
      return;
    }
    const control = new AbortController();
    abort = control;
    fetch(`${base}matter/${encodeURIComponent(key)}.json`, { signal: control.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`Missing material asset ${key}`);
        return r.json();
      })
      .then((raw) => {
        if (control.signal.aborted) return;
        patch = readMatter(raw);
        matter.warm(patch);
        loaded++;
        drawSoon();
      })
      .catch((error) => {
        if (!control.signal.aborted) fault(String(error));
      });
  }
  function resize() {
    const scale = Math.min(devicePixelRatio, 1.7, Math.sqrt(2200000 / (innerWidth * innerHeight)));
    land.width = Math.round(innerWidth * scale);
    land.height = Math.round(innerHeight * scale);
    drawSoon();
  }
  function remember(w: number, y: number) {
    const state = new URLSearchParams({ width: String(+w.toPrecision(8)), year: String(y) });
    if (gap > 0.0001) {
      state.set('lon', String(+geo[0].toFixed(9)));
      state.set('lat', String(+geo[1].toFixed(9)));
    }
    if (focus && (manual || w < 330)) {
      const [x, y] = project(focus.at, ray);
      state.set('building', focus.key);
      state.set('u', String(x));
      state.set('v', String(y));
    }
    palette.save(state);
    const hash = `#${state}`;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }
  function draw() {
    scheduled = 0;
    if (!shown || ended) return;
    const view = shown.view,
      w = view.width,
      y = words(view.date);
    slider.style.setProperty('--passed', `${((y - first) * 100) / (last - first)}%`);
    const baseCamera: Camera = {
      width: w,
      aspect: land.width / land.height,
      at: [panX, panY, 0],
      tilt:
        TILT *
        degrees *
        (route.aerial ? ease(2200, 820, w) : ease(5300, 2100, w)) *
        ease(siteRange * 3, siteRange, gap),
    };
    const sheet = plans.show(w, gap, view.date);
    visible = shown.shown.flatMap((plan) => (held.get(plan.page) ?? []).filter((b) => appears(b, plan)));
    if (saved) {
      const owner = visible.find((b) => b.key === saved);
      if (owner) {
        focus = pick([owner], ray, u, v);
        manual = !!focus;
        saved = null;
      }
    }
    if (w > 2100) {
      focus = undefined;
      manual = false;
      saved = null;
    }
    if (w < 350 && gap <= siteRange && visible.length && !focus && !saved)
      focus = nearCentre(visible, { ...baseCamera, tilt: TILT * degrees });
    if (!manual && w >= 360) focus = undefined;
    camera = { ...baseCamera, at: centre(w) };
    const active = focus && visible.some((b) => b.key === focus?.key);
    const absent = !!saved || (!!focus && !active);
    const material = focus && active ? route.surfaces[focus.surface] : undefined;
    updateMatter(w < 65 && material ? material : '');
    const eye = eyeAt(w);
    const local = gap <= siteRange;
    const stats = scene.draw(
      camera,
      visible,
      active ? focus : undefined,
      eye,
      local,
      !!patch,
      palette.current(),
      y,
      sheet,
    );
    const blend = stats.blend;
    const pin = get('pin');
    const plot = pinAt(eye, route.center, route.radius);
    const pixels = Math.min(innerWidth, innerHeight) / w;
    const px = innerWidth * 0.5 + (plot?.[0] ?? 0) * pixels,
      py = innerHeight * 0.5 - (plot?.[1] ?? 0) * pixels;
    pin.hidden = !plot || w < 2100 || px < 12 || px > innerWidth - 12 || py < 75 || py > innerHeight - 130;
    pin.dataset.side = px > innerWidth - 195 ? 'left' : 'right';
    pin.style.left = `${px}px`;
    pin.style.top = `${py}px`;
    const format = (n: number, p: string, q: string) =>
      `${Math.abs(n).toFixed(w > 1e5 ? 2 : 4)}° ${n < 0 ? q : p}`;
    get('coordinates').textContent = `${format(eye[1], 'N', 'S')}   ${format(eye[0], 'E', 'W')}`;
    get('tiles').textContent = `${stats.tiles.count} · ${stats.tiles.web} online`;
    get('drawn').textContent = String(stats.drawn);
    get('meshes').textContent = String(stats.meshes);
    get('plans').textContent = sheet
      ? `${sheet.pages} of ${route.aerial?.pages.length} pages · ${sheet.count} footprints`
      : 'Outside range';
    get('era').textContent = stats.era;
    get('traffic').textContent = `${stats.piers} piers · ${stats.boats} boats`;
    const dated = !!route.aerial && gap < route.aerial.span * 0.45 && w < route.aerial.span * 2;

    const explain = get('explain');
    explain.hidden = w >= 2100 || (!absent && visible.length > 0);
    explain.textContent =
      y < replay
        ? `Building records begin in ${replay}`
        : absent
          ? `Selected building unavailable in ${y}`
          : 'No building records in view';
    const phase = w > 180000 ? 0 : w > 12500 ? 1 : w > 2100 ? 5 : w > 95 ? 2 : w > 1 ? 3 : 4;
    for (const el of menu) el.setAttribute('aria-pressed', String(phase === Number(el.dataset.stop)));

    get('scale').textContent = widthText(w);
    get('place-title').textContent =
      blend > 0.5 && patch
        ? patch.name
        : w > 3500000
          ? 'Earth'
          : gap < Math.max(2000, w * 0.56)
            ? route.name
            : 'Earth';
    const count = visible.length;
    get('what').textContent =
      blend > 0.5
        ? 'Illustrative material'
        : w > 2100
          ? dated
            ? y === last
              ? 'Present-day atlas'
              : 'Illustrative reconstruction'
            : local || gap < w * 0.56
              ? 'Satellite & aerial context'
              : w <= floorAway * 1.05
                ? `Local detail at ${route.name}`
                : 'Satellite imagery'
          : absent
            ? 'Change the year or return to Buildings'
            : focus
              ? (focus.surface.split('/')[0] === 'roof' ? 'Roof' : 'Façade') +
                ' · ' +
                focus.height.toFixed(1) +
                ' m · ' +
                (words(focus.began) === last ? 'Observed ' : 'From ') +
                words(focus.began)
              : count
                ? `${count} buildings`
                : 'No building records in view';
    get('hint').textContent =
      w > 2100
        ? dated
          ? 'Modelled growth & shoreline  ·  Partial building and crossing dates'
          : !local && w <= floorAway * 1.1
            ? 'Satellite limit here  ·  Choose Buildings to return'
            : stats.tiles.missing && !stats.tiles.web && !local
              ? 'Local imagery  ·  Higher detail unavailable here'
              : 'Drag to explore  ·  Scroll to zoom  ·  Mixed survey dates'
        : blend > 0.5
          ? 'Surface detail is procedural  ·  Scroll out to return'
          : w < 65 && cacheKey && !patch
            ? 'Loading material…'
            : count
              ? dated
                ? 'Select a building  ·  Partial records  ·  Modelled streets'
                : 'Select a building  ·  Partial record  ·  Static streets'
              : 'Earlier structures are unknown  ·  Change the year';
    get('imagery').textContent =
      `${String(stats.ready)} of ${route.levels.length}${stats.loading ? ' · loading' : ''}`;
    get('credit').textContent = route.levels[stats.finest]?.credit ?? '';
    get('used').textContent = String(shown.shown.length);
    get('fetched').textContent = String(fetched);
    get('eligible').textContent = String(count);
    get('held').textContent = String([...held.values()].reduce((total, list) => total + list.length, 0));
    get('asset').textContent =
      `${patch?.name ?? (cacheKey ? 'Loading' : 'Outside range')} · ${loaded} loaded`;
    if (document.activeElement !== when) when.value = String(y);
    if (document.activeElement !== slider) slider.value = String(y);
    if (!move && !playing && !saved) remember(w, y);
  }
  let anchor: { point: Pair; x: number; y: number } | undefined;
  let flight:
    | { start: Pair; end: Pair; from: number; to: number; peak: number; elapsed: number; duration: number }
    | undefined;
  function travel(point: Pair, stop: number) {
    anchor = undefined;
    const length = distance(geo, point, route.radius);
    if (length < 1e-4) {
      go(stop);
      return;
    }
    const peak = Math.min(limits[1], Math.max(requested, stop, length * 1.22));
    flight = {
      start: geo,
      end: point,
      from: requested,
      to: stop,
      peak,
      elapsed: 0,
      duration: Math.min(
        8,
        0.65 + Math.log(peak / requested) * 0.29 + Math.abs(Math.log(peak / stop)) * 0.28,
      ),
    };
    go(stop, true);
  }
  function go(w: number, travelling = false) {
    if (!travelling) flight = undefined;
    goal = clamp(w, travelling || gap <= siteRange ? limits[0] : floorAway, limits[1]);
    if (move) return;
    let before = performance.now(),
      acceleration = 0;
    const step = (now: number) => {
      const delta = clamp((now - before) * 0.001, 0.004, 0.06);
      before = now;
      if (flight) {
        flight.elapsed += delta;
        const t = Math.min(1, flight.elapsed / flight.duration);
        const a = Math.log(flight.peak / flight.from),
          b = Math.log(flight.peak / flight.to);
        const mid = (a + 0.7) / (a + b + 1.4);
        const tilt = t < mid ? Math.exp(-a * (1 - ease(0, mid, t))) : Math.exp(-b * ease(mid, 1, t));
        requested = flight.peak * tilt;
        aim(between(flight.start, flight.end, ease(Math.max(0, mid - 0.33), Math.min(1, mid + 0.33), t)));
        if (t >= 1) {
          aim(flight.end);
          requested = flight.to;
          flight = undefined;
        }
      } else {
        const left = Math.log(goal / requested);
        acceleration = Math.min(1, acceleration + delta / 0.24);
        const rate = Math.min(
          1 - Math.exp(-8 * delta),
          ((0.4 + 2.65 * ease(0, 1, acceleration)) * delta) / Math.max(0.00001, Math.abs(left)),
        );
        requested = Math.abs(left) < 0.004 ? goal : requested * Math.exp(left * rate);
        if (anchor && Math.hypot(anchor.x, anchor.y) * requested > route.radius * 0.93) anchor = undefined;
        if (anchor && requested >= 2100) {
          aim(hold(anchor.point, anchor.x * requested, anchor.y * requested, route.radius));
          if (gap > siteRange && requested <= floorAway) {
            requested = goal = floorAway;
          }
        }
      }
      engine.act({ open: viewAt(requested) });
      drawSoon();
      if (flight || requested !== goal) move = requestAnimationFrame(step);
      else {
        move = 0;
        anchor = undefined;
      }
    };
    move = requestAnimationFrame(step);
  }
  function pause() {
    clearInterval(clock);
    playing = 0;
    get('play').textContent = '▶';
    get('play').setAttribute('aria-pressed', 'false');
    get('back').setAttribute('aria-pressed', 'false');
    get('back').textContent = '◀';
  }
  function setYear(n: number, run = false) {
    if (!run) pause();
    if (!Number.isFinite(n)) {
      when.value = String(year);
      return;
    }
    year = clamp(Math.round(n), first, last);
    slider.value = when.value = String(year);
    engine.act({ date: atYear(year) });
  }
  function play(direction: number) {
    const underway = playing;
    pause();
    if (underway === direction) {
      drawSoon();
      return;
    }
    playing = direction;
    if (direction > 0 && (year === last || year < replay)) setYear(replay, true);
    if (year === first && direction < 0) setYear(last, true);
    get(direction > 0 ? 'play' : 'back').textContent = 'Ⅱ';
    get(direction > 0 ? 'play' : 'back').setAttribute('aria-pressed', 'true');
    clock = window.setInterval(() => {
      setYear(year + direction, true);
      if (year === first || year === last) {
        pause();
        drawSoon();
      }
    }, 92);
  }
  const change = (n: number) => go(goal * n);
  menu.forEach((button) => {
    const index = Number(button.dataset.stop);
    button.onclick = () => {
      anchor = undefined;
      if (index < 3 || index === 5) {
        manual = false;
        saved = null;
      }
      const width = stops[index] ?? stops[0];
      if (index === 0 || (gap <= siteRange && (index === 3 || index === 4))) go(width);
      else travel(route.center, width);
    };
  });
  get('pin').onclick = () => travel(route.center, requested <= 85000 ? stops[2] : stops[1]);
  get('home').onclick = () => travel(route.center, stops[1]);
  get('plus').onclick = () => {
    anchor = undefined;
    change(1 / 2.5);
  };
  get('minus').onclick = () => {
    anchor = undefined;
    change(2.5);
  };
  get('play').onclick = () => play(1);
  get('back').onclick = () => play(-1);
  get('today').onclick = () => setYear(last);
  get('inspect').onclick = () => {
    palette.close();
    const r = get('report');
    r.hidden = !r.hidden;
    get('inspect').setAttribute('aria-expanded', String(!r.hidden));
  };
  slider.oninput = () => setYear(slider.valueAsNumber);
  when.onchange = () => setYear(when.valueAsNumber);
  when.onkeydown = (e) => {
    if (e.key === 'Enter') {
      setYear(when.valueAsNumber);
      when.blur();
    }
  };
  const place = get('place');
  function aimAtPointer(e: MouseEvent) {
    const size = Math.min(innerWidth, innerHeight);
    const x = (e.clientX - innerWidth / 2) / size,
      y = (innerHeight / 2 - e.clientY) / size;
    const point = under(geo, x * requested, y * requested, route.radius);
    anchor = point && requested > 5200 ? { point, x, y } : undefined;
  }
  place.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (
        !move ||
        !anchor ||
        Math.abs(e.clientX - innerWidth / 2 - anchor.x * Math.min(innerWidth, innerHeight)) > 5 ||
        Math.abs(innerHeight / 2 - e.clientY - anchor.y * Math.min(innerWidth, innerHeight)) > 5
      )
        aimAtPointer(e);
      if (gap < siteRange && requested < 7200) anchor = undefined;
      change(Math.exp(clamp(delta * (e.ctrlKey ? 0.009 : 0.0027), -0.95, 0.95)));
    },
    { passive: false },
  );
  place.ondblclick = (e) => {
    if (requested > 2100) {
      aimAtPointer(e);
      change(0.36);
    }
  };
  let hand: { x: number; y: number; start: Pair; point: Pair | undefined; drag: boolean } | undefined;
  place.onpointerdown = (e) => {
    if (e.target instanceof Element && e.target.closest('button')) return;
    const unit = requested / Math.min(innerWidth, innerHeight);
    hand = {
      x: e.clientX,
      y: e.clientY,
      start: geo,
      point: under(
        geo,
        (e.clientX - innerWidth / 2) * unit,
        (innerHeight / 2 - e.clientY) * unit,
        route.radius,
      ),
      drag: false,
    };
    place.setPointerCapture(e.pointerId);
  };
  place.onpointermove = (e) => {
    if (!hand || !camera || camera.width < 330) return;
    const dx = e.clientX - hand.x,
      dy = e.clientY - hand.y;
    if (Math.hypot(dx, dy) < 4) return;
    hand.drag = true;
    anchor = undefined;
    flight = undefined;
    cancelAnimationFrame(move);
    move = 0;
    goal = requested;
    const unit = camera.width / Math.min(innerWidth, innerHeight);
    const x = (e.clientX - innerWidth / 2) * unit,
      y = (innerHeight / 2 - e.clientY) * unit;
    const lat = hand.start[1];
    const dest =
      hand.point && Math.hypot(x, y) < route.radius * 0.96 && camera.tilt < 0.01
        ? hold(hand.point, x, y, route.radius)
        : position(
            hand.start[0] - (dx * unit) / route.radius / degrees / Math.max(0.12, Math.cos(lat * degrees)),
            lat + (dy * unit) / Math.cos(camera.tilt) / route.radius / degrees,
          );
    if (requested < floorAway && distance(dest, route.center, route.radius) > siteRange) return;
    aim(dest);
    engine.act({ open: viewAt(requested) });
    drawSoon();
  };
  place.onpointerup = (e) => {
    if (!hand || !camera) return;
    const was = hand;
    hand = undefined;
    if (was.drag || camera.width < 2 || camera.width > 2100) return;
    const unit = camera.width / Math.min(innerWidth, innerHeight);
    const hit = pick(
      visible,
      camera,
      (e.clientX - innerWidth / 2) * unit,
      (innerHeight / 2 - e.clientY) * unit,
    );
    if (hit) {
      saved = null;
      manual = true;
      focus = hit;
      go(Math.min(requested, stops[3]));
      drawSoon();
    }
  };
  place.onpointercancel = () => {
    hand = undefined;
  };
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === '+' || e.key === '=') change(0.5);
    if (e.key === '-') change(2);
    if (e.key === 'Escape') {
      if (palette.close(true)) return;
      get('report').hidden = true;
      get('inspect').setAttribute('aria-expanded', 'false');
      menu.find((b) => b.dataset.stop === '2')?.click();
    }
  });
  slider.value = when.value = String(year);
  resize();
  window.addEventListener('resize', resize);
  // The app uses replaceState. A hashchange therefore comes from following a different saved view.
  window.addEventListener('hashchange', () => location.reload());
  window.addEventListener(
    'pagehide',
    () => {
      ended = true;
      cancelAnimationFrame(move);
      pause();
      abort?.abort();
      plans.end();
      engine.end();
      scene.dispose();
    },
    { once: true },
  );
}
