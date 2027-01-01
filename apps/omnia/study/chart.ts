interface ChartField {
  key: string;
  name: string;
  color: string;
  since: number;
  related: string[];
}
interface ChartModel {
  main: HTMLElement;
  key: string;
  here: string;
  areas: ChartField[];
  route: string[];
  sheets: { id: string; when: string; what: string; say: string }[];
  entry: { id: string; title: string; name: string; question: string; back: boolean };
  subjectCount: number;
  modules(key: string): { id: string; name: string; count: number }[];
  question(key: string): { id: string; title: string; question: string };
  picture(key: string, mini: boolean, era?: number): string;
  detail(key: string): string;
  count(key: string): number;
  link(to: string, title?: string): string;
  loops(): string;
  esc(text: string): string;
  go(to: string): void;
  changed(): void;
}
declare global {
  interface Window {
    omniaChart(model: ChartModel): () => void;
  }
}

window.omniaChart = (model) => {
  const { main, key, here, areas, sheets, entry, route, link, esc, picture, question, go } = model;
  const lookup = (id: string) => areas.find((a) => a.key === id);
  const current = lookup(key);
  const rows = sheets.length - 1;
  // Navigation belongs to the reader. The time dial is local to this figure.
  let era = 0,
    playing = false,
    timer: number | undefined;
  const section = document.createElement('section');
  section.className = 'studies ka-sheet';
  section.setAttribute('aria-label', 'Map of knowledge');
  const scale = [
    [15.8, 'atom'],
    [31.5, 'cell'],
    [51.4, 'hand'],
    [63, 'person'],
    [80.8, 'city'],
    [94.3, 'galaxy'],
  ];
  const complexity = [
    [14, 'culture'],
    [43, 'minds'],
    [67, 'life'],
    [87, 'matter'],
  ];
  const ticks = (pairs: (number | string)[][], side: string) =>
    pairs.map(([x, v]) => `<i style="${side}:${x}%">${v}</i>`).join('');
  section.innerHTML = `<div class="ka-frame">
   <div class="ka-time">
    <button class="ka-play" type="button"></button>
    <svg class="ka-diagonal" viewBox="0 0 300 154" preserveAspectRatio="none" aria-hidden="true"><path d="M0 154L299 1L287 2M299 1L292 11" stroke="currentColor" fill="none" stroke-width="1.7"/></svg>
    <span class="ka-time-label">Time <em>how long ago</em></span>
    ${sheets
      .map((sheet, i) =>
        i
          ? `<button type="button" class="ka-year" data-era="${i}" style="--i:${i}" aria-pressed="false"><span>${esc(sheet.what)}</span><span>${esc(sheet.when)}</span></button>`
          : '',
      )
      .reverse()
      .join('')}
   </div>
   <div class="ka-folio">
    <div class="ka-date">${current ? `<a class="ka-pocket" href="#map" aria-label="Return to all fields">${picture(current.key, true)}</a>` : ''}<span class="ka-caption"></span><button class="ka-now" type="button" data-era="0">Today</button></div>
    <div class="ka-body">
      <div class="ka-y" aria-hidden="true"><span>Complexity <em>how organised a thing is</em></span>${ticks(complexity, 'top')}</div>
      <div class="ka-stage"></div>
      <div class="ka-x" aria-hidden="true"><span>Scale <em>how large a thing is</em></span>${ticks(scale, 'left')}</div>
    </div>
   </div>
   <div class="ka-settings">
     <button type="button" class="ka-zoom" aria-pressed="false">Enlarge map</button>
     <button type="button" class="ka-key">Map key</button>
   </div>
  </div>
  <aside class="ka-aside"></aside>
  <dialog class="ka-guide">
   <form method="dialog"><button class="ka-close">Close ×</button></form>
   <h2>Reading the map</h2>
   <p>Each landmark opens a field. Its subjects lead to a lesson map or an outline with reading suggestions. Try the first idea for an experiment.</p>
   <p>Hover or focus a landmark to see questions that connect it to other fields. On a touch screen, open the field to find those connections.</p>
   <p>The red pin marks your last lesson. A teal ring marks a field you’ve visited. Dashes show connections from the suggested first idea until you choose a path. Add lessons to My path to trace your own route. A number marks the first step you chose in each field.</p>
   <p>Read from small to large across the page, and from matter up to culture. Each landmark gives a field a familiar place. A field can span many scales. Abstract ideas in the upper left have no physical size.</p>
   <p>Scroll up over the map for earlier dates and down for later ones. You can also drag the map, choose a date or focus the time slider and use the arrow keys.</p>
   <p>Time shows selected examples from the history of the universe. Dates are approximate. A field appears when its example enters the story. Spacing and land area are illustrative.</p>
   <p>${link('ideas', 'All first ideas')} · ${link('plates', 'Subject index')}</p>
  </dialog>`;
  main.append(section);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => {
    const el = section.querySelector<T>(selector);
    if (!el) throw new Error(selector);
    return el;
  };
  const stage = part('.ka-stage'),
    leaf = part('.ka-aside'),
    caption = part('.ka-caption');
  const play = part('.ka-play'),
    zoom = part('.ka-zoom');
  const names = (ids: string[]) => ids.map((id) => link(`map--${id}`, lookup(id)?.name ?? id)).join(' · ');
  const shelf = `<nav class="ka-index" aria-label="Browse the atlas">
   <a href="#ideas">First ideas <small>${areas.length} fields</small></a>
   <a href="#plates">Subject index <small>${model.subjectCount} subjects</small></a>
   <a href="#my-path">My path <small>${route.length ? route.length + (route.length === 1 ? ' step' : ' steps') : 'Create a path →'}</small></a>
  </nav>`;
  const location = lookup(here);
  const alongside = window.parent !== window;
  const visit = (id: string, title: string) =>
    alongside ? `<button type="button" data-request="${id}">${title} →</button>` : '';
  function cover() {
    const resume = entry.back && location;
    return `<div class="ka-eyebrow">${areas.length} fields · ${model.subjectCount} subjects</div>
   <h1>Map of knowledge</h1>
   <p>Choose a field, or scroll up on the map to see earlier examples. The world date stays separate.</p>
   <div class="ka-resume">
   ${
     resume
       ? `<div class="ka-eyebrow">Continue · ${esc(entry.name)}</div>
     <h2>${link(entry.id, entry.title)} →</h2>
     <p>${esc(entry.question)}</p>${link(`map--${here}`, `Map of ${resume.name}`)}`
       : `<a class="ka-impact" href="#collision" aria-label="Experiment with a collision">${window.impactPreview()}</a>
    <div class="ka-eyebrow">Physics · Collision</div>
    <h2>${link('collision', 'Where does motion go?')} →</h2>`
   }
   <div class="ka-jumps">${entry.id === 'kinetic-energy--brakes' ? link('collision', 'Where does motion go?') : link('kinetic-energy--brakes', 'Why do bicycle brakes get hot?')} ${visit('earth', 'Explore Earth')}</div></div>
   ${shelf}`;
  }
  function destinations(key: string) {
    if (key === 'physics')
      return `${visit('solar', 'Explore the Solar System')} ${link('plates--mechanics', 'Go deeper into mechanics')} ${link('collision', 'Try a collision')} ${link('kinetic-energy', 'Kinetic energy')} ${link('thermal-transfer', 'Thermal transfer')} ${link('light-time', 'Light travel time')}`;
    if (key === 'earth')
      return `${visit('earth', 'Explore Earth')} ${visit('sunlight', 'Show latitude & sunlight')}`;
    if (key === 'life' || key === 'history' || key === 'society') return visit('earth', 'Explore Earth');
    return '';
  }
  function closeUp(area: ChartField) {
    const q = question(area.key);
    return `<a class="ka-inset" href="#map" aria-label="See all fields">${picture(area.key, true)}<span>← All fields</span></a>
   <h1>${esc(area.name)}</h1>
   <div class="ka-jumps">${destinations(area.key)}</div>
   <div class="ka-eyebrow">First idea</div>
   <h2>${link(q.id)} →</h2>
   <p>${esc(q.question)}</p>
   <div class="ka-links-out"><div class="ka-eyebrow">Connected fields</div>${names(area.related)}</div>
   ${model
     .modules(area.key)
     .map((m) => link(m.id, `${m.name} · ${m.count} lessons →`))
     .join(' ')}`;
  }
  const ageLesson: Record<string, string> = {
    bang: 'physics',
    atoms: 'chemistry',
    stars: 'physics',
    earth: 'earth',
    cells: 'life',
    animals: 'life',
    dinosaurs: 'life',
    people: 'history',
    cities: 'society',
  };
  const captions: Record<string, string> = {
    bang: 'In a hot, dense universe light scatters off free electrons. What will let it travel freely?',
    atoms: 'Electrons settle into neutral atoms. Light can now travel great distances without scattering.',
    stars: 'Gravity gathers gas into stars. Stars forge heavier elements that later become part of planets.',
    earth: 'Dust and rock orbit a young Sun. Collisions gather them into larger bodies, including Earth.',
    cells:
      'Somewhere on early Earth, living systems begin to reproduce. The date of the first life is uncertain.',
    animals: 'Soft bodies leave faint traces in sediment. How can we recognise an animal from an imprint?',
    dinosaurs: 'Many branches of dinosaurs share the land. One branch, the birds, survives to the present.',
    people: 'Tools and fossils help us reconstruct the lives of early members of our species.',
    cities: 'Large settlements grow. How do thousands of people share resources and make decisions together?',
  };
  function page(index: number) {
    if (!index && current) return `<div class="ka-field">${model.detail(current.key)}</div>`;
    const sheet = sheets[index];
    const event = index >= 3 && sheet ? `<div class="ka-event">${window.omniaEra(sheet.id)}</div>` : '';
    return `<div class="ka-paper">${picture(here, false, index)}${event}</div>`;
  }
  function draw(entering = false) {
    const sheet = sheets[era];
    if (!sheet) return;
    const focus = era ? undefined : current;
    const label = sheet.what[0]?.toUpperCase() + sheet.what.slice(1);
    const past = era > 0;
    section.classList.toggle('ka-detail', !!focus);
    section.classList.toggle('ka-past', past);
    caption.innerHTML = focus
      ? `${link('map', '← All fields')} <b>${esc(focus.name)}</b><span class="ka-total"> · ${model.count(focus.key)} subjects</span>`
      : past
        ? `${esc(label)} · ${esc(sheet.when)}`
        : 'The fields of knowledge';
    for (const b of section.querySelectorAll<HTMLElement>('[data-era]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.era) === era));
    stage.classList.remove('ka-enlarged');
    zoom.setAttribute('aria-pressed', 'false');
    zoom.textContent = 'Enlarge map';
    zoom.hidden = !!focus || past;
    stage.innerHTML = page(era);
    if (focus) leaf.innerHTML = closeUp(focus);
    else if (!past) leaf.innerHTML = cover();
    else {
      const q =
        sheet.id === 'earth'
          ? {
              id: 'collision',
              question: 'What happens to motion in an impact? Try a demonstration with two carts.',
            }
          : question(ageLesson[sheet.id] ?? 'physics');
      leaf.innerHTML = `<div class="ka-eyebrow">${esc(sheet.when)}</div><h1>${esc(label)}</h1>
    ${era >= 3 ? '' : window.omniaEra(sheet.id)}<p>${esc(captions[sheet.id] ?? sheet.say)}</p>
    <div class="ka-resume"><div class="ka-eyebrow">Explore a question</div><h2>${link(q.id)} →</h2><p>${esc(q.question)}</p></div>
    <div class="ka-steer"><button data-turn="1" ${era >= rows ? 'disabled' : ''}>← Earlier</button><button data-turn="-1">Later →</button></div>`;
    }
    stage.scrollLeft = 0;
    if (entering && focus && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const at = window.omniaPlaces[focus.key];
      if (at && stage.offsetWidth >= 560) {
        const veil = document.createElement('div');
        veil.className = 'ka-approach';
        veil.inert = true;
        veil.innerHTML = picture(focus.key, true);
        stage.append(veil);
        const center = `${at.x / 10}% ${at.y / 6.1}%`;
        const reveal = veil.animate(
          [
            { opacity: 1, transform: 'scale(1)', transformOrigin: center },
            { opacity: 0, transform: 'scale(3.5)', transformOrigin: center },
          ],
          { duration: 540, easing: 'ease-out' },
        );
        reveal.onfinish = () => veil.remove();
      }
    }
    play.innerHTML = playing ? 'Ⅱ  Pause' : era ? '▶︎  Play to today' : '▶︎  Play from the Big Bang';
  }
  function schedule() {
    window.clearTimeout(timer);
    const hidden = document.hidden || !!window.omniaPaused;
    section.classList.toggle('ka-paused', hidden);
    if (playing && !hidden) timer = window.setTimeout(() => turn(era - 1, true), 3300);
  }
  function turn(next: number, run = false) {
    era = Math.min(rows, Math.max(0, next));
    playing = run && era > 0;
    draw();
    model.changed();
    schedule();
  }
  function preview(target: EventTarget | null) {
    if (era || current) return;
    const field = target instanceof Element ? target.closest<SVGAElement>('[data-field]')?.dataset.field : '';
    const area = lookup(field ?? '');

    caption.textContent = area
      ? `${area.name} · ${model.count(area.key)} subjects`
      : 'The fields of knowledge';
  }
  stage.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse') preview(e.target);
  });
  stage.addEventListener('pointerleave', () => preview(null));
  stage.addEventListener('focusin', (e) => preview(e.target));
  stage.addEventListener('focusout', () => preview(null));
  section.addEventListener('click', (e) => {
    const control = e.target instanceof Element ? e.target.closest('button') : null;
    if (!control) {
      if (
        era &&
        current &&
        e.target instanceof Element &&
        e.target.closest('[data-field]')?.getAttribute('data-field') === key &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        turn(0);
      }
      return;
    }
    if (control.dataset.era !== undefined) {
      const choice = Number(control.dataset.era);
      if (choice === 0 && current && !era) go('map');
      else turn(choice);
    }
    if (control.dataset.turn) turn(era + Number(control.dataset.turn));
    if (control === play) {
      if (playing) {
        playing = false;
        schedule();
        play.textContent = '▶  Resume';
      } else turn(era || rows, true);
    }
    if (control === zoom) {
      const on = stage.classList.toggle('ka-enlarged');
      zoom.setAttribute('aria-pressed', String(on));
      zoom.textContent = on ? 'Fit map' : 'Enlarge map';
      stage.scrollLeft = on ? (stage.scrollWidth - stage.clientWidth) / 2 : 0;
    }
    if (control.matches('.ka-key')) {
      if (playing) {
        playing = false;
        schedule();
        play.textContent = '▶  Resume';
      }
      part<HTMLDialogElement>('.ka-guide').showModal();
    }
  });
  const backToMap = () => {
    if (!current && era) turn(0);
  };
  const home = document.querySelector('[data-nav="map"]');
  home?.addEventListener('click', backToMap);
  draw(true);
  const stopTurning = window.omniaTurn(section, { read: () => era, choose: turn, last: rows, preview: page });
  schedule();
  document.addEventListener('visibilitychange', schedule);
  return () => {
    stopTurning();
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    home?.removeEventListener('click', backToMap);
  };
};
