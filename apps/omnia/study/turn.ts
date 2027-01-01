// The reader owns the selected date. Between dates, slide the nearer sheet
// over the one behind it. Only the selected sheet can receive focus.
interface TimeSheets {
  read(): number;
  choose(era: number): void;
  preview(era: number): string;
  last: number;
}
declare global {
  interface Window {
    omniaTurn(section: HTMLElement, sheets: TimeSheets): () => void;
  }
}

window.omniaTurn = (section, { read, choose, preview, last }) => {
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
  cue.innerHTML = '<span>Scroll through time</span>';
  const dial = document.createElement('input');
  dial.type = 'range';
  dial.max = String(last);
  dial.step = 'any';
  dial.style.setProperty('--dates', String(last));
  dial.title = 'Scroll up for earlier dates, down for later dates. Or drag the map.';
  cue.append(dial);
  const expand = document.createElement('button');
  expand.type = 'button';
  expand.className = 'ka-dates';
  expand.textContent = 'Dates';
  expand.setAttribute('aria-expanded', 'false');
  fan.append(cue, expand);
  expand.addEventListener('click', () => {
    expand.setAttribute('aria-expanded', String(fan.classList.toggle('ka-open')));
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n: number) => Math.max(0, Math.min(last, n));
  let selected = read();
  let position = selected;
  let target = selected;
  let adjacent = -1;
  let frameId = 0;
  let release = 0;
  let then = 0;

  function announce() {
    const button = section.querySelector<HTMLElement>(`[data-era="${selected}"]`);
    const label = button ? Array.from(button.childNodes, (n) => n.textContent).join(', ') : '';
    dial.setAttribute('aria-valuetext', label);
    dial.valueAsNumber = last - selected;
    frame.dataset.edge = selected === 0 ? 'today' : selected === last ? 'first' : '';
  }
  announce();

  const neighbour = document.createElement('div');
  neighbour.className = 'ka-neighbour';
  neighbour.inert = true;
  function clear() {
    neighbour.remove();
    adjacent = -1;
    if (stage.classList.contains('ka-turning')) {
      stage.classList.remove('ka-turning');
      const page = stage.firstElementChild;
      if (page instanceof HTMLElement) {
        page.style.removeProperty('transform');
        page.style.removeProperty('z-index');
      }
    }
  }

  function paint(value: number) {
    position = value;
    const era = Math.round(value);
    if (selected !== era) {
      selected = era;
      choose(era);
      announce();
    }
    dial.valueAsNumber = last - value;
    if (reduced.matches || value === era) {
      clear();
      return;
    }
    const next = era + Math.sign(value - era);
    if (next !== adjacent) {
      neighbour.innerHTML = preview(next);
      neighbour.classList.toggle('ka-front', next < era);
      adjacent = next;
    }
    const page = stage.firstElementChild;
    if (!(page instanceof HTMLElement)) return;
    if (neighbour.parentNode !== stage) {
      stage.append(neighbour);
      stage.classList.add('ka-turning');
      page.classList.add('ka-unfolded');
    }
    // The front sheet drops towards the reader. The one below travels a
    // shorter distance, like the narrow strips still visible in the fan.
    const fraction = value - Math.floor(value);
    const [front, back] = next > era ? [page, neighbour] : [neighbour, page];
    front.style.transform = `translateY(${100 * fraction}%)`;
    front.style.zIndex = '1';
    back.style.transform = `translateY(${(fraction - 1) * 12}%)`;
    back.style.zIndex = '0';
  }

  function step(now: number) {
    frameId = 0;
    const elapsed = Math.max(1, now - then);
    then = now;
    const gap = target - position;
    paint(
      Math.abs(gap) < 0.004 || elapsed > 240 || reduced.matches
        ? target
        : target - gap * Math.exp(-elapsed / 50),
    );
    if (target !== position) frameId = requestAnimationFrame(step);
  }
  function move(to: number) {
    target = clamp(to);
    if (reduced.matches) paint(target);
    else if (!frameId) {
      then = performance.now() - 10;
      frameId = requestAnimationFrame(step);
    }
  }
  function endWheel() {
    clearTimeout(release);
    release = 0;
  }
  function stop() {
    cancelAnimationFrame(frameId);
    endWheel();
    frameId = 0;
    clear();
  }
  // A date button, Today, or the player takes over immediately, even while
  // the last wheel event is settling.
  const observer = new MutationObserver(() => {
    if (read() === selected && !stage.classList.contains('ka-enlarged')) return;
    stop();
    selected = target = position = read();
    announce();
  });
  observer.observe(stage, { childList: true, attributeFilter: ['class'] });

  dial.addEventListener('input', () => {
    endWheel();
    target = last - dial.valueAsNumber;
    paint(target);
  });
  dial.addEventListener('change', () => move(Math.round(target)));
  const enlarged = () => stage.classList.contains('ka-enlarged');
  frame.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || enlarged()) return;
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
    if (date === undefined) return;
    e.preventDefault();
    endWheel();
    dial.focus({ preventScroll: true });
    move(date);
  });

  const accepts = (el: EventTarget | null) =>
    el instanceof Element &&
    !!el.closest('.ka-time,.ka-folio') &&
    !enlarged() &&
    !(section.classList.contains('ka-detail') && stage.contains(el));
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
      (e.target instanceof Element && e.target.closest('input,.ka-play,.ka-dates,.ka-date'))
    )
      return;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, start: position };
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
      grip.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      endWheel();
      frame.setPointerCapture(e.pointerId);
      frame.classList.add('ka-grip');
    }
    const pull = grip.axis === 'x' ? dx : dy;
    target = clamp(grip.start + pull / 112);
    paint(target);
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
      if (e.target instanceof Element && e.target.closest('[data-era],.ka-play,.ka-zoom')) {
        stop();
        position = target = selected;
        announce();
      }
      if (dragged && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
  return () => {
    observer.disconnect();
    stop();
  };
};
