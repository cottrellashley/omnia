/** Where the website sits over the world. On a narrow screen the two sides become top and bottom. */
export type Mode = 'tile' | 'left' | 'right' | 'full' | 'free';
export const STACK_AT = 700;
export const WIDE_AT = 920;

/** On a phone in landscape keep the whole height for the page. */
export const stacked = () => innerWidth < STACK_AT && (innerWidth < 520 || innerHeight >= 420);

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const [MIN_WIDTH, MIN_HEIGHT] = [320, 240];
const KEPT = 'omnia.pages.placement';
const between = (x: number, low: number, high: number) => Math.max(low, Math.min(x, high));

/** Fit the last free window to this screen without forgetting its size on a larger one. */
function fitted(box?: Box): Box {
  const width = Math.min(
    innerWidth,
    Math.max(MIN_WIDTH, box?.width ?? Math.min(960, Math.round(innerWidth * 0.68))),
  );
  const height = Math.min(innerHeight, Math.max(MIN_HEIGHT, box?.height ?? Math.round(innerHeight * 0.78)));
  return {
    left: between(box?.left ?? (innerWidth - width) / 2, 0, innerWidth - width),
    top: between(box?.top ?? (innerHeight - height) / 2, 0, innerHeight - height),
    width,
    height,
  };
}

function boxOf(mode: Mode, free?: Box, home = false): Box {
  if (mode === 'tile') {
    // Keep the bottom bar in place when the visitor opens a reading on a wide screen.
    if (home || innerWidth >= WIDE_AT) {
      const width = Math.min(944, innerWidth - (innerWidth < 600 ? 16 : 56));
      const gap = Math.min(innerHeight / 12, innerWidth < 600 ? 56 : 34);
      const height = Math.min(
        innerHeight - gap - 8,
        home
          ? width < 680
            ? 222
            : between(Math.round(innerHeight * 0.26) - gap - 10, 148, 204)
          : Math.max(374, Math.round(innerHeight * 0.48)),
      );
      return { left: (innerWidth - width) / 2, top: innerHeight - gap - height, width, height };
    }
    if (stacked()) return boxOf('right');
    if (innerWidth < STACK_AT) return boxOf('left');
    const gap = Math.min(24, Math.round(innerWidth * 0.018), Math.round(innerHeight * 0.035));
    const width = Math.min(354, Math.max(296, Math.round(innerWidth * 0.264)));
    return { left: gap, top: gap, width, height: Math.min(484, innerHeight - 2 * gap) };
  }
  if (mode === 'free') return fitted(free);
  if (mode === 'full') return { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const gap = Math.min(8, innerWidth / 4, innerHeight / 4);
  const vertical = stacked();
  const width = vertical ? innerWidth - 2 * gap : (innerWidth - 3 * gap) / 2;
  const height = vertical ? (innerHeight - 3 * gap) / 2 : innerHeight - 2 * gap;
  return {
    left: mode === 'left' ? gap : innerWidth - gap - width,
    top: mode === 'left' ? gap : innerHeight - gap - height,
    width,
    height,
  };
}

/** Keep the edge opposite the hand where it is, even when the hand crosses it. */
function changed(box: Box, edge: string, x: number, y: number): Box {
  let { left, top } = box;
  let right = left + box.width;
  let bottom = top + box.height;
  if (!edge) return fitted({ ...box, left: left + x, top: top + y });
  if (edge.includes('w')) left = between(left + x, 0, right - MIN_WIDTH);
  if (edge.includes('n')) top = between(top + y, 0, bottom - MIN_HEIGHT);
  if (edge.includes('e')) right = Math.min(innerWidth, Math.max(left + MIN_WIDTH, right + x));
  if (edge.includes('s')) bottom = Math.min(innerHeight, Math.max(top + MIN_HEIGHT, bottom + y));
  return fitted({ left, top, width: right - left, height: bottom - top });
}

interface Choice {
  mode: Mode;
  restore: Exclude<Mode, 'full'>;
  free?: Box;
}

function kept(): Choice {
  try {
    const { mode, restore, free } = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Choice;
    if (
      ['tile', 'left', 'right', 'full', 'free'].includes(mode) &&
      ['tile', 'left', 'right', 'free'].includes(restore)
    ) {
      const choice: Choice = { mode, restore };
      if (free && [free.left, free.top, free.width, free.height].every(Number.isFinite)) choice.free = free;
      return choice;
    }
  } catch {
    // The browser may forbid storage or have an unreadable choice.
  }
  return { mode: 'tile', restore: 'tile' };
}

const CONTROL =
  'button, a, input, select, textarea, summary, [role=button], [contenteditable], [data-no-drag]';
function onControl(event: MouseEvent): boolean {
  return event.target instanceof Element && event.target.closest(CONTROL) !== null;
}

/** Owns the window, not the site inside it. The same window can be hidden and reopened. */
export function placement(
  host: HTMLElement,
  handle: HTMLElement,
  onChange: (mode: Mode) => void,
  menuHeight?: (width: number) => number,
) {
  const choice = kept();
  let box: Box;
  let shown: Mode | undefined;
  let drag: { id: number; x: number; y: number; edge: string; start: Box } | undefined;

  function remember() {
    try {
      localStorage.setItem(KEPT, JSON.stringify(choice));
    } catch {
      // The choice still holds until the page closes.
    }
  }

  // A direct link may start in reading mode. Leave the remembered layout alone
  // until the visitor explicitly chooses a size.
  let reading = false;
  let visiting = false;
  function mode(): Mode {
    if (visiting && (reading || choice.mode === 'full' || choice.mode === 'tile')) return 'right';
    if (host.dataset.current !== 'learn') return choice.mode;
    if (reading) return 'full';
    return choice.mode === 'tile' ? 'right' : choice.mode;
  }
  function resize() {
    const display = mode();
    const home = host.dataset.home !== undefined;
    box = boxOf(display, choice.free, home);
    if (home && choice.mode === 'tile' && menuHeight) {
      // Keep the bottom edge fixed even when the menu needs another line.
      const extra = between(menuHeight(box.width) - box.height, 0, box.top - 8);
      box.top -= extra;
      box.height += extra;
    }
    if (choice.mode === 'free') choice.free ??= box;
    const { left, top, width, height } = box;
    Object.assign(host.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    if (shown !== display) {
      shown = display;
      host.dataset.mode = shown;
      onChange(shown);
    }
  }

  function set(mode: Mode) {
    visiting = false;
    reading = false;
    choice.mode = mode;
    if (mode !== 'full') choice.restore = mode;
    resize();
    if (!drag) remember();
  }

  function grip(place: HTMLElement, edge: string) {
    place.addEventListener('pointerdown', (event) => {
      if (drag || event.button !== 0 || !event.isPrimary || onControl(event)) return;
      const { clientX: x, clientY: y, pointerId: id } = event;
      let start = box;
      if (!edge && choice.mode !== 'free' && choice.mode !== 'tile') {
        // Keep the same share of the title under the pointer when pulling a window out of a half.
        start = fitted(choice.free);
        start.left = x - ((x - box.left) / box.width) * start.width;
        start.top = box.top + box.height - start.height;
      }
      drag = { id, x, y, edge, start };
      place.setPointerCapture(id);
      if (!edge) handle.focus({ preventScroll: true });
      event.preventDefault();
    });
  }

  grip(handle, '');
  for (const edge of ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']) {
    const place = document.createElement('span');
    place.className = 'page-resize';
    place.dataset.edge = edge;
    place.setAttribute('aria-hidden', 'true');
    host.append(place);
    grip(place, edge);
  }
  host.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!host.dataset.dragging && Math.hypot(x, y) < 4) return;
    host.dataset.dragging = drag.edge ? 'resize' : 'move';
    choice.free = changed(drag.start, drag.edge, x, y);
    set('free');
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    host.addEventListener(end, (event) => {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      if (host.dataset.dragging) remember();
      delete host.dataset.dragging;
    });
  }

  const expand = () => set(mode() === 'full' ? choice.restore : 'full');
  handle.addEventListener('dblclick', (event) => {
    if (!onControl(event)) expand();
  });
  handle.addEventListener('keydown', (event) => {
    if (choice.mode !== 'free' || event.target !== handle || event.metaKey || event.altKey || event.ctrlKey)
      return;
    const x = event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0;
    const y = event.key === 'ArrowUp' ? -16 : event.key === 'ArrowDown' ? 16 : 0;
    if (!x && !y) return;
    event.preventDefault();
    event.stopPropagation();
    choice.free = changed(box, event.shiftKey ? 'se' : '', x, y);
    set('free');
  });

  resize();
  return {
    set,
    expand,
    mode,
    resize,
    beside(on: boolean) {
      visiting = on;
      resize();
    },
    readFull: () => {
      reading = true;
      resize();
    },
  };
}
