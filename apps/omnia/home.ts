import { byId, write } from './by-id.ts';

/** The world has a single entrance to its tools. Home reads the existing display and never commands the camera. */
export function setUpHome() {
  const home = byId<HTMLDialogElement>('home');
  const enter = byId('home-open');
  const world = byId('universe');
  const place = byId('place');
  const panel = byId<HTMLDetailsElement>('panel');
  const search = byId('find');
  const fields = [
    ['title', 'home-title'],
    ['moment', 'home-date'],
    ['speed', 'home-speed'],
    ['width-now', 'home-width'],
  ] as const;
  const summary = fields.map(([source, target]) => ({
    source: byId(source),
    target: byId(target),
    fallback: byId(target).textContent ?? '',
  }));

  function shown() {
    if (!home.open) return;
    for (const { source, target, fallback } of summary) write(target, source.textContent || fallback);
  }
  function open() {
    if (home.open) return;
    home.showModal();
    home.scrollTop = 0;
    shown();
  }
  function clear() {
    delete world.dataset.tool;
    panel.open = false;
  }
  function done() {
    clear();
    place.focus({ preventScroll: true });
  }
  enter.addEventListener('click', open);
  byId('home-close').addEventListener('click', () => home.close());
  byId('tool-done').addEventListener('click', done);
  // Dismiss before a reader, map or history window tries to take focus.
  byId('tiles').addEventListener(
    'click',
    (event) => {
      const tile = event.target instanceof Element && event.target.closest('button');
      if (!tile) return;
      home.close();
      clear();
      if (tile.id === 'home-details') {
        panel.open = true;
        panel.scrollTop = 0;
        panel.querySelector('summary')?.focus({ preventScroll: true });
      } else if (tile.id === 'home-scale' || tile.id === 'home-time') {
        world.dataset.tool = tile.id === 'home-scale' ? 'scale' : 'time';
        place.focus({ preventScroll: true });
      }
    },
    true,
  );
  home.addEventListener('click', (event) => {
    if (event.target !== home) return;
    const { top, bottom, left, right } = home.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      home.close();
  });
  home.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  home.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.defaultPrevented || event.isComposing || event.altKey || search.matches(':popover-open'))
      return;
    if (event.ctrlKey || event.metaKey ? event.key === 'k' : event.key === '/') {
      event.preventDefault();
      byId('search').click();
    } else if (event.key === '?') {
      event.preventDefault();
      byId('guide-open').click();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || home.open) return;
    if (!(panel.open || world.dataset.tool)) return;
    event.preventDefault();
    done();
  });
  panel.addEventListener('toggle', () => {
    if (panel.open) delete world.dataset.tool;
    else if (panel.contains(document.activeElement) || document.activeElement === document.body)
      enter.focus({ preventScroll: true });
  });
  return { open, shown };
}
