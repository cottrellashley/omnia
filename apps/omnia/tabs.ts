import { byId, write } from './by-id.ts';
import { type Mode, placement, STACK_AT, stacked, WIDE_AT } from './pages/placement.ts';

interface Page {
  tab: HTMLButtonElement;
  panel: HTMLElement;
  close: () => void;
  label: HTMLElement;
  dismiss?: HTMLButtonElement;
}

/** Retain the actual panels so a draft, a figure and a scroll position all belong to their own page. */
export function makeTabs(changed: () => void) {
  const host = byId('pages');
  const bar = byId('page-tabs');
  const body = byId('tile-body');
  const universe = byId('universe');
  const resume = byId('home-open');
  const options = byId('view-options');
  const menu = byId('view-menu');
  const layouts = [...options.querySelectorAll<HTMLButtonElement>('[data-layout]')];
  const pages = new Map<string, Page>();
  let selected = 'home';
  let previous: string[] = [];
  const active = () => (host.hidden ? undefined : selected);

  function layout(mode: Mode) {
    const vertical = stacked();
    const handle = byId('page-handle');
    // The bar itself is a keyboard control only when the window can move.
    handle.tabIndex = mode === 'free' ? 0 : -1;
    handle.setAttribute(
      'aria-label',
      mode === 'free' ? 'Move with arrows. Hold Shift to resize.' : 'Tile controls',
    );
    for (const button of layouts) {
      const name = button.dataset.layout;
      if (name === 'left') write(button, vertical ? 'Top' : 'Left');
      if (name === 'right') write(button, vertical ? 'Bottom' : 'Right');
      button.setAttribute('aria-pressed', String(name === mode));
    }
    universe.inert = !host.hidden && mode === 'full';
    if (
      host.hidden ||
      mode === 'free' ||
      (mode === 'tile' && (selected === 'home' || innerWidth >= STACK_AT))
    )
      delete universe.dataset.dock;
    else if (mode !== 'full') universe.dataset.dock = mode === 'tile' ? (vertical ? 'right' : 'left') : mode;
  }
  const position = placement(host, byId('page-handle'), layout);
  function showOptions(on: boolean) {
    options.hidden = !on;
    body.inert = on;
    menu.setAttribute('aria-expanded', String(on));
    if (!on) return;
    // A long row can be scrolled, or reached directly by its full titles.
    const list = byId('tab-list');
    list.replaceChildren();
    if (bar.scrollWidth > bar.clientWidth) {
      for (const [key, page] of pages) {
        const visit = document.createElement('button');
        visit.type = 'button';
        visit.textContent = page.tab.title;
        visit.setAttribute('aria-current', String(key === selected));
        visit.onclick = () => select(key);
        list.append(visit);
      }
    }
    options.querySelector<HTMLButtonElement>('button')?.focus();
  }
  function rest() {
    const title = selected === 'home' ? byId('home-title') : pages.get(selected)?.label;
    write(byId('rest-title'), title?.textContent || 'Omnia');
  }
  function minimise() {
    showOptions(false);
    rest();
    host.hidden = true;
    layout(position.mode());
    resume.hidden = false;
    changed();
    byId('place').focus({ preventScroll: true });
  }
  function edges() {
    bar.toggleAttribute('data-before', bar.scrollLeft > 1);
    bar.toggleAttribute('data-after', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 1);
  }
  bar.addEventListener('scroll', edges, { passive: true });
  new ResizeObserver(edges).observe(bar);
  function reveal(page: Page) {
    if (page.tab.id === 'tab-home') bar.scrollLeft = 0;
    else page.tab.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    edges();
  }
  function select(id: string, focus = true) {
    const next = pages.get(id);
    if (!next) return;
    if (selected !== id) previous = [selected, ...previous.filter((key) => key !== id && key !== selected)];
    selected = id;
    showOptions(false);
    const rise =
      !host.hidden &&
      host.hasAttribute('data-home') &&
      id !== 'home' &&
      position.mode() === 'tile' &&
      innerWidth >= WIDE_AT &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = rise ? host.offsetHeight : 0;
    host.toggleAttribute('data-home', id === 'home');
    position.resize();
    host.hidden = false;
    if (rise)
      host.animate(
        [
          { clipPath: `inset(${host.offsetHeight - from}px 0 0 round 24px)` },
          { clipPath: 'inset(0 round 24px)' },
        ],
        { duration: 245, easing: 'cubic-bezier(.19,.72,.19,1)' },
      );
    resume.hidden = true;
    layout(position.mode());
    for (const [key, page] of pages) {
      page.tab.setAttribute('aria-selected', String(key === id));
      page.tab.tabIndex = key === id ? 0 : -1;
      page.panel.hidden = key !== id;
    }
    changed();
    if (focus) next.tab.focus({ preventScroll: true });
    reveal(next);
  }
  function remove(id: string) {
    const page = pages.get(id);
    if (!page || id === 'home') return;
    pages.delete(id);
    previous = previous.filter((key) => key !== id);
    page.tab.parentElement?.remove();
    page.panel.hidden = true;
    if (page.panel.dataset.article) page.panel.remove();
    page.close();
    if (id === selected) {
      selected = previous.shift() ?? 'home';
      if (!host.hidden) select(selected);
      else rest();
    } else {
      const current = pages.get(selected);
      if (current && !host.hidden) reveal(current);
    }
  }
  function add(id: string, panel: HTMLElement, close: () => void): Page {
    const item = document.createElement('div');
    const tab = document.createElement('button');
    const label = document.createElement('span');
    item.className = 'tab-item';
    item.role = 'presentation';
    tab.id = `tab-${id}`;
    tab.role = 'tab';
    tab.type = 'button';
    tab.dataset.tab = id;
    tab.onclick = () => select(id);
    if (!body.contains(panel)) {
      panel.id = `panel-${id}`;
      panel.dataset.article = id;
      body.append(panel);
    }
    tab.setAttribute('aria-controls', panel.id);
    panel.role = 'tabpanel';
    panel.setAttribute('aria-labelledby', tab.id);
    const page: Page = { tab, panel, label, close };
    item.append(tab);
    if (id === 'home') {
      const symbol = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      symbol.setAttribute('viewBox', '0 0 32 32');
      for (let turn = 0; turn < 180; turn += 24) {
        const orbit = document.createElementNS(symbol.namespaceURI, 'ellipse');
        orbit.setAttribute('cx', '16');
        orbit.setAttribute('cy', '16');
        orbit.setAttribute('rx', '7');
        orbit.setAttribute('ry', '14');
        orbit.setAttribute('transform', `rotate(${turn} 16 16)`);
        symbol.append(orbit);
      }
      symbol.id = 'omnia-mark';
      symbol.setAttribute('aria-hidden', 'true');
      tab.append(symbol);
    } else {
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.dataset.close = id;
      dismiss.tabIndex = -1;
      dismiss.onclick = () => remove(id);
      dismiss.textContent = '×';
      item.append(dismiss);
      page.dismiss = dismiss;
    }
    tab.append(label);
    bar.append(item);
    pages.set(id, page);
    return page;
  }
  function open(id: string, name: string, panel: HTMLElement, close: () => void, focus = true) {
    const page = pages.get(id) ?? add(id, panel, close);
    write(page.label, id === 'home' ? 'Omnia' : name.replace(/^The /, ''));
    page.tab.title = name;
    page.tab.setAttribute('aria-label', name);
    if (page.dismiss) page.dismiss.setAttribute('aria-label', `Close ${name}`);
    select(id, focus);
    if (id !== 'find' && !byId<HTMLInputElement>('find-words').value.trim()) remove('find');
  }
  bar.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const ids = [...pages.keys()];
    const index = ids.indexOf(selected);
    const pos = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: ids.length - 1 }[event.key];
    if (event.key === 'Delete') remove(selected);
    else if (pos !== undefined) select(ids[(pos + ids.length) % ids.length] ?? 'home');
    else return;
    event.preventDefault();
  });
  bar.addEventListener(
    'wheel',
    (event) => {
      if (event.deltaX || !event.deltaY || bar.scrollWidth <= bar.clientWidth) return;
      bar.scrollLeft += event.deltaY;
      event.preventDefault();
    },
    { passive: false },
  );
  menu.onclick = () => showOptions(Boolean(options.hidden));
  for (const button of layouts)
    button.onclick = () => {
      position.set(button.dataset.layout as Mode);
      showOptions(false);
      menu.focus();
    };
  document.addEventListener('pointerdown', ({ target }) => {
    if (!options.hidden && target instanceof Node && !options.contains(target) && !menu.contains(target))
      showOptions(false);
  });
  addEventListener('resize', () => {
    position.resize();
    layout(position.mode());
    const current = pages.get(selected);
    if (current && !host.hidden) reveal(current);
  });
  host.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  host.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!options.hidden) {
        showOptions(false);
        menu.focus();
      } else if (selected === 'find') {
        if (!byId<HTMLInputElement>('find-words').value.trim()) remove('find');
        else select(previous[0] ?? 'home');
      } else minimise();
    }
    if (!['/', '?', 'k'].includes(event.key)) event.stopPropagation();
  });
  byId('page-close').onclick = minimise;
  resume.onclick = () => select(selected);
  open('home', 'Home', byId('home'), () => {}, false);
  if (innerHeight < 550 || (innerWidth >= STACK_AT && innerWidth < WIDE_AT && innerHeight < 650)) minimise();
  return { open, remove, active, rest, has: (id: string) => pages.has(id) };
}
