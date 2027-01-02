// Accumulate fractional gestures. Only a change of date updates the map.
interface TimeSheets {
  read(): number;
  pause(): void;
  choose(era: number): void;
  last: number;
}
declare global {
  interface Window {
    omniaTurn(
      section: HTMLElement,
      sheets: TimeSheets,
    ): { open(era: number, playing?: boolean): void; stop(): void };
  }
}

window.omniaTurn = (section, { read, choose, pause, last }) => {
  const part = (selector: string) => {
    const node = section.querySelector<HTMLElement>(selector);
    if (!node) throw new Error(selector);
    return node;
  };
  const frame = part('.ka-frame');
  const fan = part('.ka-time');
  const stage = part('.ka-stage');
  const cue = document.createElement('label');
  cue.className = 'ka-scroll';
  cue.innerHTML = '<span>Eras</span>';
  const dial = document.createElement('input');
  dial.type = 'range';
  dial.max = String(last);
  dial.step = 'any';
  dial.style.setProperty('--dates', String(last));
  dial.title = 'Scroll up for earlier dates, down for later dates. Or drag the map.';
  cue.append(dial);
  part('.ka-rail').prepend(cue);
  dial.setAttribute('aria-label', 'Eras on the map');
  const clamp = (n: number) => Math.max(0, Math.min(last, n));
  let selected = read();
  let target = selected;
  let release = 0;
  const lips = Array.from(fan.querySelectorAll<HTMLElement>('[data-sheet]'));
  function announce() {
    for (const [i, lip] of lips.entries()) {
      const depth = i - selected;
      const concealed = depth < 0 || depth > 3;
      if (concealed && lip.contains(document.activeElement)) dial.focus({ preventScroll: true });
      lip.inert = concealed;
      lip.hidden = depth < 0;
      lip.style.zIndex = String(last + 1 - i);
      lip.style.setProperty('--depth', String(Math.min(3, Math.max(0, depth))));
      lip.style.setProperty('--edges', String(Math.max(0, depth - 3)));
    }
    const button = section.querySelector<HTMLElement>(`[data-era="${selected}"]`);
    const label = button
      ? Array.from(button.childNodes, (n) => n.textContent)
          .filter(Boolean)
          .join(', ')
      : '';
    dial.setAttribute('aria-valuetext', label);
    dial.valueAsNumber = last - selected;
    frame.dataset.edge = selected === 0 ? 'today' : selected === last ? 'first' : '';
  }
  announce();

  function move(value: number) {
    target = clamp(value);
    const index = Math.round(target);
    if (index !== selected) {
      selected = index;
      choose(index);
      announce();
    }
    dial.valueAsNumber = last - target;
  }
  function endWheel() {
    clearTimeout(release);
    release = 0;
  }
  dial.addEventListener('input', () => {
    endWheel();
    pause();
    move(last - dial.valueAsNumber);
  });
  dial.addEventListener('change', () => move(Math.round(target)));
  const enlarged = () => stage.classList.contains('ka-enlarged');
  frame.addEventListener('keydown', (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      (enlarged() && e.target instanceof Element && stage.contains(e.target))
    )
      return;
    if (!(e.target instanceof Element && e.target.closest('.ka-scroll,.ka-year,.ka-now,.ka-stage'))) return;
    const base = Math.round(target);
    const keys: Record<string, number> = {
      ArrowUp: base + 1,
      ArrowLeft: base + 1,
      ArrowDown: base - 1,
      ArrowRight: base - 1,
      PageUp: base + 3,
      PageDown: base - 3,
      Home: last,
      End: 0,
    };
    const date = keys[e.key];
    if (date === undefined || (e.target !== dial && clamp(date) === base)) return;
    pause();
    e.preventDefault();
    endWheel();
    dial.focus({ preventScroll: true });
    move(date);
  });

  const accepts = (el: EventTarget | null) =>
    el instanceof Element &&
    !!el.closest('.ka-time,.ka-folio') &&
    !(stage.contains(el) && (enlarged() || section.classList.contains('ka-detail')));
  let origin = 0;
  frame.addEventListener(
    'wheel',
    (e) => {
      if (!accepts(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      // One wheel notch moves one date. Accumulate the finer fractions sent
      // by a trackpad and settle only when its stream of events has ended.
      const unit = e.deltaMode === 1 ? 3 : e.deltaMode === 2 ? 1 : 120;
      const shift = Math.abs(delta) >= unit * 0.75 ? Math.sign(delta) : delta / unit;
      const to = clamp(target - shift);
      if (target === to) return;
      e.preventDefault();
      pause();
      if (!release) origin = Math.round(target);
      move(to);
      clearTimeout(release);
      release = window.setTimeout(() => {
        release = 0;
        const distance = target - origin;
        const nudge = Math.round(target) === origin && Math.abs(distance) > 0.1;
        move(nudge ? origin + Math.sign(distance) : Math.round(target));
      }, 110);
    },
    { passive: false },
  );

  let grip: { id: number; x: number; y: number; start: number; axis?: 'x' | 'y' } | undefined;
  let dragged = false;
  frame.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (
      !accepts(e.target) ||
      !e.isPrimary ||
      e.button !== 0 ||
      (e.target instanceof Element && e.target.closest('input,button:not(.ka-year),.ka-pocket,.ka-caption a'))
    )
      return;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, start: target };
  });
  frame.addEventListener('dragstart', (e) => {
    if (grip) e.preventDefault();
  });
  frame.addEventListener('pointermove', (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    if (!e.buttons) {
      finish(e);
      return;
    }
    const dx = grip.x - e.clientX;
    const dy = e.clientY - grip.y;
    if (!grip.axis) {
      if (Math.hypot(dx, dy) < 7) return;
      pause();
      endWheel();
      grip.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      frame.setPointerCapture(e.pointerId);
      frame.classList.add('ka-grip');
    }
    const pull = grip.axis === 'x' ? dx : dy;
    move(grip.start + pull / 112);
  });
  function finish(e: PointerEvent) {
    if (!grip || grip.id !== e.pointerId) return;
    if (grip.axis) {
      dragged = true;
      frame.classList.remove('ka-grip');
      const distance = target - grip.start;
      const nudge = Math.round(target) === Math.round(grip.start) && Math.abs(distance) > 0.22;
      move(nudge ? Math.round(grip.start) + Math.sign(distance) : Math.round(target));
    }
    grip = undefined;
  }
  frame.addEventListener('pointerup', finish);
  frame.addEventListener('pointercancel', finish);
  frame.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
        return;
      }
      if (e.target instanceof Element && e.target.closest('[data-era],.ka-play,.ka-zoom,.ka-dates')) {
        endWheel();
        move(selected);
      }
    },
    true,
  );
  return {
    open(index: number, playing = false) {
      if (!playing) pause();
      endWheel();
      move(index);
    },
    stop: endWheel,
  };
};
