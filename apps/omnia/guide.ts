import { byId } from './by-id.ts';

/** The guide owns the keys and the wheel while it is open. It never changes the view or the clock. */
export function setUpGuide(): void {
  const guide = byId<HTMLDialogElement>('guide');
  const open = byId('guide-open');
  const show = () => guide.showModal();
  open.addEventListener('click', show);
  const asks = (event: KeyboardEvent) =>
    event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing;

  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.repeat || !asks(event)) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, select, textarea, [contenteditable], #pages'))
      return;
    event.preventDefault();
    show();
  });
  guide.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (asks(event) && !event.repeat) guide.close();
  });
  guide.addEventListener('wheel', (event) => event.stopPropagation(), { passive: true });
  guide.addEventListener('click', (event) => {
    if (event.target !== guide) return;
    const { left, right, top, bottom } = guide.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) guide.close();
  });
}
