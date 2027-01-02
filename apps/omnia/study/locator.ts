// One position from the reader, drawn at two scales. The atlas and the
// lesson own the coordinates. Changing the selection never reflows a map.
interface LocatorStop {
  id: string;
  title: string;
  href: string;
  kind: string;
  x?: number;
  y?: number;
}
interface StudyPosition {
  main: HTMLElement;
  view: string;
  field: string;
  fieldName: string;
  color: string;
  subject: string;
  subjectName: string;
  moduleId: string;
  moduleName: string;
  node: string;
  title: string;
  mini(): string;
  overview(): string;
  inset?: string;
  around: LocatorStop[];
  steps: string[];
  visited?: string[];
  edges?: [string, string][];
  width?: number | undefined;
  height?: number | undefined;
}

declare global {
  interface Window {
    omniaLocator(position: StudyPosition): () => void;
  }
}

window.omniaLocator = (position) => {
  const { main, field, fieldName, color, subject, subjectName, moduleId, moduleName, title, node, around } =
    position;
  const atlas = field ? `#map--${field}` : '#map';
  const local = moduleId ? `#plate-${moduleId}` : subject ? `#plates--${subject}` : '#plates';
  const label = moduleName || subjectName || 'Subject index';
  const visited = new Set(position.visited);
  visited.delete(node);
  const here = around.find((entry) => entry.id === node);
  const rail = main.querySelector('.rail-loc');
  const book = main.querySelector('.lr-book');
  const plate = main.querySelector('.pl-head');
  const anchor = document.getElementById('here');

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: string, text = '') {
    const item = document.createElement(tag);
    item.className = style;
    if (text) item.textContent = text;
    return item;
  }
  function link(href: string, text: string) {
    const item = el('a', 'om-link', text);
    item.href = href;
    return item;
  }
  function markVisit(item: HTMLElement) {
    item.classList.add('om-visited');
    item.setAttribute('aria-description', 'Previously visited');
  }
  function world() {
    const item = el('span', 'om-world');
    item.setAttribute('aria-hidden', 'true');
    item.innerHTML = position.mini();
    return item;
  }
  function marker() {
    return el('span', 'om-you', 'You are here');
  }

  // At phone sizes the drawing still gives the lay of the land, but its
  // labels can get too small to tap. Offer those very same links at text size.
  function atlasView() {
    const full = el('div', 'om-overview');
    full.innerHTML = position.overview();
    const fields = el('details', 'om-fields');
    const list = el('nav', '');
    list.setAttribute('aria-label', 'Fields on the map');
    for (const area of full.querySelectorAll('a[data-field]')) {
      const href = area.getAttribute('href');
      const text = area.querySelector('.ka-name')?.textContent;
      if (text && href) {
        const row = link(href, text);
        if (area.hasAttribute('data-visited')) markVisit(row);
        list.append(row);
      }
    }
    if (full.querySelector('[data-visited]') || around.some((stop) => visited.has(stop.id))) {
      full.append(el('span', 'om-visit-key', 'Previously visited'));
    }
    if (list.childElementCount) {
      fields.append(el('summary', '', `All ${list.childElementCount} fields`), list);
      full.append(fields);
    }
    return full;
  }

  // The graph is a small projection of the actual module or field. Its
  // destinations are also listed in reading order beside the full drawing.
  function graph(interactive: boolean) {
    const points = new Map<string, { x: number; y: number }>();
    for (const { id, x, y } of around) {
      if (x !== undefined && y !== undefined) points.set(id, { x, y });
    }
    const figure = el('span', 'om-graph');
    if (!points.size) return figure;
    const coords = Array.from(points.values());
    const w = position.width || (moduleId ? Math.max(...coords.map((p) => p.x)) + 50 : 1000);
    const h = position.height || (moduleId ? Math.max(...coords.map((p) => p.y)) + 50 : 610);
    figure.style.setProperty('--om-ratio', String(w / h));
    // A field already has a drawing. Reuse its curves, including any detours
    // around other ideas. Detailed modules keep the book's own coordinates.
    if (position.inset) {
      figure.innerHTML = position.inset;
      if (here) {
        for (const trail of figure.querySelectorAll(`.kf-way-${around.indexOf(here)}`))
          trail.classList.add('om-near');
      }
    } else {
      const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      lines.setAttribute('viewBox', `0 0 ${w} ${h}`);
      lines.setAttribute('aria-hidden', 'true');
      figure.append(lines);
      for (const [from, to] of position.edges ?? []) {
        const a = points.get(from);
        const b = points.get(to);
        if (!a || !b) continue;
        const path = document.createElementNS(lines.namespaceURI, 'path');
        path.setAttribute('d', `M${a.x} ${a.y}L${b.x} ${b.y}`);
        if (node === from || node === to) path.classList.add('om-near');
        lines.append(path);
      }
    }
    for (const stop of around) {
      const p = points.get(stop.id);
      if (!p) continue;
      const dot =
        interactive && stop !== here && stop.href !== location.hash ? link(stop.href, '') : el('span', '');
      dot.className = 'om-dot';
      if (stop === here) dot.classList.add('om-current');
      else if (visited.has(stop.id)) markVisit(dot);
      dot.dataset.stop = stop.id;
      if (position.steps.includes(stop.id)) dot.classList.add('om-chosen');
      dot.style.left = `${(100 * p.x) / w}%`;
      dot.style.top = `${(100 * p.y) / h}%`;
      if (interactive) {
        dot.title = stop.title;
        dot.setAttribute('aria-label', stop.title);
        if (dot instanceof HTMLAnchorElement) dot.tabIndex = -1;
      }
      figure.append(dot);
    }
    return figure;
  }

  function directory() {
    const nav = el('nav', 'om-local');
    nav.setAttribute('aria-label', moduleName || fieldName || 'Subjects');
    const heading = link(moduleId ? local : atlas, moduleName || fieldName || 'Subjects');
    const lessons = around.every((item) => item.kind === 'Lesson');
    if (lessons) heading.append(el('small', '', `${around.length} lessons`));
    nav.append(heading);
    const figure = graph(true);
    const caption = el('span', 'om-caption');
    const stops = el('div', 'om-stops');
    for (const stop of around) {
      const row = link(stop === here ? location.hash : stop.href, stop.title);
      row.dataset.stop = stop.id;
      if (stop === here) row.setAttribute('aria-current', 'page');
      else if (visited.has(stop.id)) markVisit(row);
      const index = position.steps.indexOf(stop.id);
      if (index >= 0) row.append(el('small', 'om-saved', `Step ${index + 1}`));
      else if (!lessons && stop.kind) row.append(el('small', '', stop.kind));
      stops.append(row);
    }
    if (figure.childElementCount) {
      const highlight = (id?: string) => {
        const stop = around.find((entry) => entry.id === id) ?? here;
        caption.textContent =
          stop && visited.has(stop.id) ? `${stop.title} · Visited` : (stop?.title ?? title);
        for (const item of nav.querySelectorAll<HTMLElement>('[data-stop]')) {
          item.classList.toggle('om-lit', item.dataset.stop === id);
        }
      };
      const show = (event: Event) => {
        if (event.target instanceof Element)
          highlight(event.target.closest<HTMLElement>('[data-stop]')?.dataset.stop);
      };
      nav.addEventListener('pointerover', show);
      nav.addEventListener('focusin', show);
      nav.addEventListener('pointerleave', () => highlight());
      nav.addEventListener('focusout', () => highlight());
      highlight();
      nav.append(figure, caption);
    }
    nav.append(stops);
    return nav;
  }

  // Mount only while inspecting. No route change, no new lesson instance,
  // and closing restores focus without moving the page or touching a draft.
  let dialog: HTMLDialogElement | undefined;
  function inspect(trigger: HTMLButtonElement) {
    if (dialog?.open) return;
    const sheet = el('dialog', 'om-locate');
    dialog = sheet;
    sheet.style.setProperty('--om-color', color);
    sheet.setAttribute('aria-labelledby', 'om-title');
    const head = el('header', 'om-head');
    const name = el('h2', '', title);
    name.id = 'om-title';
    const close = el('button', 'om-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close location map');
    close.addEventListener('click', () => sheet.close());
    head.append(marker(), name, close);
    const crumbs = el('nav', 'om-crumbs');
    crumbs.setAttribute('aria-label', 'Location');
    crumbs.append(link('#map', 'Context map'));
    if (field) crumbs.append(link(atlas, fieldName));
    if (subject) crumbs.append(link(`#plates--${subject}`, subjectName));
    if (moduleId && subject !== moduleId) crumbs.append(link(local, moduleName));
    const body = el('div', 'om-body');
    body.append(atlasView());
    if (around.length) body.append(directory());
    sheet.append(head, crumbs, body);
    sheet.addEventListener('click', (event) => {
      const target = event.target;
      if (target === sheet) {
        const box = sheet.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          sheet.close();
      }
      if (!(target instanceof Element) || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const dest = target.closest('a')?.getAttribute('href');
      if (!dest) return;
      if (dest === location.hash) event.preventDefault();
      sheet.close();
    });
    sheet.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') sheet.close();
      else {
        if (event.key === 'm') sheet.close();
        event.stopPropagation();
      }
    });
    sheet.addEventListener('close', () => {
      sheet.remove();
      trigger.setAttribute('aria-expanded', 'false');
    });
    document.body.append(sheet);
    trigger.setAttribute('aria-expanded', 'true');
    trigger.focus({ preventScroll: true });
    sheet.showModal();
    const row = sheet.querySelector<HTMLElement>('.om-stops [aria-current]');
    if (row?.parentElement) {
      const list = row.parentElement;
      list.scrollTop = row.offsetTop;
      for (
        let before = row.previousElementSibling;
        before instanceof HTMLElement;
        before = before.previousElementSibling
      ) {
        if (row.offsetTop - before.offsetTop > (list.clientHeight - row.offsetHeight) / 2) break;
        list.scrollTop = before.offsetTop;
      }
    }
  }

  function opener(style: string) {
    const button = el('button', style);
    button.style.setProperty('--om-color', color);
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute(
      'aria-label',
      `Show my location on the map. ${[fieldName, label, title].filter((name, i, a) => a.indexOf(name) === i).join(', ')}`,
    );
    button.addEventListener('click', () => inspect(button));
    return button;
  }
  const dock = opener('om-dock');
  if (rail || book) dock.classList.add('om-has-rail');
  const place = el('span', 'om-place');
  if (fieldName && fieldName !== title) place.append(el('span', '', fieldName));
  place.append(el('strong', '', title));
  dock.append(world(), place, graph(false), el('span', 'om-expand'));
  anchor?.before(dock);

  const section = el('div', 'om-section');
  section.style.setProperty('--om-color', color);
  if (rail || book || plate) {
    const open = opener('om-open');
    const cap = marker();
    cap.append(el('span', 'om-expand'));
    open.append(cap, world());
    section.append(open, link(atlas, fieldName));
    if (!plate) {
      section.append(link(local, label));
      if (book) {
        const area = opener('om-area');
        area.append(graph(false));
        section.append(area);
      }
      section.append(el('span', 'om-title', title));
    }
    if (rail) rail.prepend(section);
    else if (book) book.before(section);
    else plate?.append(section);
  }
  return () => {
    dialog?.close();
    dialog?.remove();
    dock.remove();
    section.remove();
  };
};
