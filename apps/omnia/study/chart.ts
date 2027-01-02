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
  picture(key: string, mini: boolean): string;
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
    [11, 'atom'],
    [28, 'cell'],
    [45, 'hand'],
    [61, 'person'],
    [78, 'city'],
    [94, 'galaxy'],
  ];
  const complexity = [
    [18, 'culture'],
    [58, 'life'],
    [83, 'matter'],
  ];
  const ticks = (pairs: (number | string)[][], side: string) =>
    pairs.map(([x, v]) => `<i style="${side}:${x}%">${v}</i>`).join('');
  const short: Record<string, string> = {
    cities: 'Cities',
    people: 'People',
    cells: 'Cells',
    earth: 'Earth',
    stars: 'Stars',
    atoms: 'Atoms',
  };
  const icon = (d: string) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
  const tab = (sheet: ChartModel['sheets'][number]) =>
    `<span>${esc(sheet.what)}</span><small>${esc(sheet.when)}</small>`;
  section.innerHTML = `<div class="ka-frame">
   <div class="ka-rail">
     <span class="ka-scroll">Time</span>
     <button type="button" class="ka-earlier" aria-label="Earlier" data-turn="1">${icon('M15 5l-7 7 7 7')}</button>
     <button class="ka-dates" type="button" aria-haspopup="dialog" aria-label="Choose a date"><span></span>${icon('M6 10l6 6 6-6')}</button>
     <button type="button" class="ka-later" aria-label="Later" data-turn="-1">${icon('M9 5l7 7-7 7')}</button>
     <button class="ka-play" type="button"></button>
     <button class="ka-now" type="button" data-era="0">Today</button>
     <span class="ka-caption"></span>
   </div>
   <div class="ka-folio">
    <div class="ka-time">
     ${sheets
       .slice(1)
       .map(
         (sheet, i) =>
           `<button type="button" class="ka-year ka-lip" data-sheet="${i + 1}" data-era="${i + 1}" aria-label="${esc(sheet.what)} · ${esc(sheet.when)} ago" title="${esc(sheet.when)} ago"><span>${esc(short[sheet.id] ?? sheet.what)}</span></button>`,
       )
       .join('')}
    </div>
    <div class="ka-body">
      <div class="ka-y" aria-hidden="true"><span>Complexity</span>${ticks(complexity, 'top')}</div>
      <div class="ka-stage"></div>
      <div class="ka-x" aria-hidden="true"><span>Scale</span>${ticks(scale, 'left')}</div>
    </div>
   </div>
   <div class="ka-settings">
     <button type="button" class="ka-zoom" aria-pressed="false">Enlarge map</button>
     <button type="button" class="ka-key">Map key</button>
   </div>
  </div>
  <aside class="ka-aside"></aside>
  <dialog class="ka-guide ka-index-dates" aria-label="Choose a time sheet">
    <form method="dialog"><button class="ka-close">Close ×</button></form>
    <h2>Time</h2>
    <p>Years before today · approximate</p>
    ${sheets.map((sheet, i) => `<button type="button" data-jump="${i}">${tab(sheet)}</button>`).join('')}
  </dialog>
  <dialog class="ka-guide">
   <form method="dialog"><button class="ka-close">Close ×</button></form>
   <h2>Reading the map</h2>
   <p>Each landmark opens a field. Its subjects lead to a lesson map or an outline with reading suggestions. Try the first idea for an experiment.</p>
   <p>Hover or focus a landmark to see questions that connect it to other fields. On a touch screen, open the field to find those connections.</p>
   <p>The red pin marks your last lesson. A teal ring marks a field you’ve visited. Dashes follow related questions when you point at a field. Add lessons to My path to trace your own route. A number marks the first step you chose in each field.</p>
   <p>Read from small to large across the page, and from matter up to culture. Each landmark gives a field a familiar place. A field can span many scales. Abstract ideas in the upper left have no physical size.</p>
   <p>Scroll up over the map for earlier dates and down for later ones. You can also drag the map, choose a date or focus the date and use the arrow keys.</p>
   <p>Time shows selected examples from the history of the universe. Dates are approximate. Each date adds examples. Older examples stay in place. The drawings locate subjects, not discoveries. They are not to scale. The atomic loops are schematic. The globe compares the molten past with the present.</p>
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
   <p>Open a field to explore its subjects. Scroll up on the map to look further back in time.</p>
   <div class="ka-resume">
   ${
     resume
       ? `<div class="ka-eyebrow">Continue · ${esc(entry.name)}</div>
     <h2>${link(entry.id, entry.title)}</h2>
     <p>${esc(entry.question)}</p>${link(`map--${here}`, `Map of ${resume.name}`)}`
       : `<div class="ka-eyebrow">Try an experiment · Physics</div>
    <h2>${link('collision', 'Where does motion go?')}</h2>`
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
   <h2>${link(q.id)}</h2>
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
    atoms:
      'About 380,000 years after the Big Bang, nuclei capture electrons. Neutral atoms form and light can travel much farther without scattering.',
    stars: 'Gravity gathers gas into stars. Stars forge heavier elements that later become part of planets.',
    earth: 'Dust and rock orbit a young Sun. Collisions gather them into larger bodies, including Earth.',
    cells:
      'Somewhere on early Earth, living systems begin to reproduce. The date of the first life is uncertain.',
    animals: 'Soft bodies leave faint traces in sediment. How can we recognise an animal from an imprint?',
    dinosaurs: 'Many branches of dinosaurs share the land. One branch, the birds, survives to the present.',
    people: 'Tools and fossils help us reconstruct the lives of early members of our species.',
    cities: 'Large settlements grow. How do thousands of people share resources and make decisions together?',
  };
  const paper = document.createElement('div');
  paper.className = 'ka-paper';
  paper.innerHTML = picture(here, false);
  const layers = paper.querySelectorAll<SVGElement>('[data-since]');
  stage.append(paper);
  if (current)
    stage.insertAdjacentHTML('beforeend', `<div class="ka-field">${model.detail(current.key)}</div>`);
  function fitMap() {
    stage.classList.remove('ka-enlarged');
    zoom.setAttribute('aria-pressed', 'false');
    zoom.textContent = 'Enlarge map';
    stage.scrollLeft = 0;
    stage.scrollTop = 0;
  }
  function draw() {
    const sheet = sheets[era];
    if (!sheet) return;
    const trigger = document.activeElement;
    const focus = era ? undefined : current;
    const label = sheet.what[0]?.toUpperCase() + sheet.what.slice(1);
    const past = era > 0;
    // Keep keyboard focus in the figure if this date closes the local map,
    // its return link, or the example the reader was pointing at.
    if (
      trigger &&
      (leaf.contains(trigger) ||
        caption.contains(trigger) ||
        (focus ? paper.contains(trigger) : trigger.closest('.ka-field')))
    )
      part('.ka-dates').focus({ preventScroll: true });
    section.classList.toggle('ka-detail', !!focus);
    section.classList.toggle('ka-past', past);
    caption.innerHTML = focus
      ? `${link('map', '← All fields')} <b>${esc(focus.name)}</b><span class="ka-total"> · ${model.count(focus.key)} subjects</span>`
      : 'Scroll or drag to change time';
    part('.ka-dates span').textContent = past ? label : 'Today';
    part('.ka-dates').setAttribute('aria-label', `Choose a date, ${past ? label : 'Today'}`);
    part<HTMLButtonElement>('.ka-earlier').disabled = era === rows;
    part<HTMLButtonElement>('.ka-later').disabled = era === 0;
    for (const b of section.querySelectorAll<HTMLElement>('[data-era]'))
      b.setAttribute('aria-pressed', String(Number(b.dataset.era) === era));
    for (const b of section.querySelectorAll<HTMLElement>('.ka-index-dates [data-jump]'))
      b.setAttribute('aria-current', String(Number(b.dataset.jump) === era));
    if (focus) fitMap();
    zoom.hidden = !!focus;
    paper.hidden = !!focus;
    if (current) part('.ka-field').hidden = !focus;
    for (const layer of layers) {
      const hidden = Number(layer.dataset.since) < era;
      if (hidden && layer.contains(document.activeElement)) part('.ka-dates').focus({ preventScroll: true });
      layer.toggleAttribute('hidden', hidden);
    }
    if (focus) leaf.innerHTML = closeUp(focus);
    else if (!past) leaf.innerHTML = cover();
    else {
      const subject = ageLesson[sheet.id] ?? 'physics';
      const q =
        sheet.id === 'earth'
          ? {
              id: 'collision',
              question: 'What happens to motion in an impact? Try a demonstration with two carts.',
            }
          : question(subject);
      leaf.innerHTML = `<div class="ka-eyebrow">${esc(sheet.when)} ago</div><h1>${esc(label)}</h1>
    ${window.omniaEra(sheet.id)}<p>${esc(captions[sheet.id] ?? sheet.say)}</p>
    <div class="ka-resume"><div class="ka-eyebrow">Explore a question</div><h2>${link(q.id)}</h2><p>${esc(q.question)}</p></div>
    <div class="ka-jumps">${link(`map--${subject}`, `Open ${lookup(subject)?.name} subjects`)} ${sheet.id === 'earth' ? visit('earth', 'Visit Earth at the world date') : ''}</div>`;
    }
    player();
  }
  function player() {
    play.title = playing ? 'Pause' : era ? 'Play to today' : 'Play from the Big Bang';
    play.setAttribute('aria-label', play.title);
    play.innerHTML = playing ? icon('M9 5v14m6-14v14') : icon('M7 4l12 8-12 8z');
  }
  function pause() {
    if (!playing) return;
    playing = false;
    schedule();
    player();
  }
  function schedule() {
    window.clearTimeout(timer);
    const hidden = document.hidden || !!window.omniaPaused;
    if (playing && !hidden) timer = window.setTimeout(() => sheetsControl.open(era - 1, true), 3300);
  }
  function turn(next: number, run = false) {
    era = Math.min(rows, Math.max(0, next));
    playing = run && era > 0;
    draw();
    model.changed();
    schedule();
  }
  function preview(target: EventTarget | null) {
    if (current && !era) return;
    const field = target instanceof Element ? target.closest<SVGAElement>('[data-field]')?.dataset.field : '';
    const area = lookup(field ?? '');

    caption.textContent = area
      ? `${area.name} · ${model.count(area.key)} subjects`
      : 'Scroll or drag to change time';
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
        e.target.closest('a')?.getAttribute('href') === `#map--${key}` &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        sheetsControl.open(0);
      }
      return;
    }
    if (control.matches('.ka-dates')) {
      pause();
      part<HTMLDialogElement>('.ka-index-dates').showModal();
    }
    if (control.dataset.jump !== undefined) {
      control.closest('dialog')?.close();
      sheetsControl.open(Number(control.dataset.jump));
    }
    if (control.dataset.era !== undefined) {
      const choice = Number(control.dataset.era);
      if (choice === 0 && current && !era) go('map');
      else {
        sheetsControl.open(choice);
        if (choice === 0) part('.ka-dates').focus({ preventScroll: true });
      }
    }
    if (control.dataset.turn) {
      sheetsControl.open(era + Number(control.dataset.turn));
      if (control.disabled && control.closest('.ka-rail')) part('.ka-dates').focus({ preventScroll: true });
    }
    if (control === play) {
      if (playing) pause();
      else {
        playing = true;
        if (!era) sheetsControl.open(rows, true);
        else {
          player();
          schedule();
        }
      }
    }
    if (control === zoom) {
      if (stage.classList.contains('ka-enlarged')) fitMap();
      else {
        stage.classList.add('ka-enlarged');
        zoom.setAttribute('aria-pressed', 'true');
        zoom.textContent = 'Fit map';
        stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
      }
    }
    if (control.matches('.ka-key')) {
      pause();
      part<HTMLDialogElement>('.ka-guide:not(.ka-index-dates)').showModal();
    }
  });
  const backToMap = () => {
    if (!current && era) sheetsControl.open(0);
  };
  const home = document.querySelector('[data-nav="map"]');
  home?.addEventListener('click', backToMap);
  draw();
  const sheetsControl = window.omniaTurn(section, {
    read: () => era,
    choose: (index) => turn(index, playing),
    pause,
    last: rows,
  });
  schedule();
  document.addEventListener('visibilitychange', schedule);
  return () => {
    sheetsControl.stop();
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', schedule);
    home?.removeEventListener('click', backToMap);
  };
};
