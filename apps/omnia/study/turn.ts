// The reader owns the selected date. Between dates, slide the nearer sheet
// over the one behind it. Only the selected sheet can receive focus.
interface TimeSheets {
  read(): number;
  pause(): void;
  fitMap(): void;
  choose(era: number): void;
  preview(era: number): string;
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

window.omniaTurn = (section, { read, choose, pause, fitMap, preview, last }) => {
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n: number) => Math.max(0, Math.min(last, n));
  let selected = read();
  let position = selected;
  let target = selected;
  let adjacent = -1;
  let frameId = 0;
  let release = 0;
  let then = 0;

  const lips = Array.from(fan.querySelectorAll<HTMLElement>('[data-sheet]'));
  for (const [i, lip] of lips.entries()) lip.style.zIndex = String(last + 1 - i);
  // Every lip reaches the binding at depth zero. Each exposed strip above it
  // is shorter than the one in front. Only the edges of distant pages show.
  function stack(value: number) {
    for (const [i, lip] of lips.entries()) {
      const d = i - value;
      const depth = Math.max(0, d);
      const layers = Math.min(depth, 3);
      const rise = layers - 0.08 * Math.max(0, layers - 1) - 0.08 * Math.max(0, layers - 2);
      const passed = Math.min(1, Math.max(0, -d));
      const inset = layers * (3.4 + i * 0.42) + Math.max(0, depth - 3) * 1.65;
      lip.style.setProperty('--inset', `${inset}%`);
      lip.style.setProperty('--rise', String(rise));
      lip.style.setProperty('--edges', String(Math.max(0, depth - 3)));
      lip.style.setProperty('--passed', String(passed));
      lip.style.setProperty('--shade', `${Math.min(11, depth * 3.6)}%`);
      lip.style.setProperty('--size', String(1 - 0.08 * layers));
      lip.style.setProperty('--label', String(Math.min(1, Math.max(0, 4 - depth))));
      const concealed = d <= -1 || depth > 3;
      if (concealed && lip.contains(document.activeElement)) dial.focus({ preventScroll: true });
      lip.inert = concealed;
    }
  }
  stack(position);
  function announce() {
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
        page.style.removeProperty('clip-path');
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
    stack(reduced.matches ? era : value);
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
    front.style.transform = `translateY(calc((100% + var(--binding)) * ${fraction}))`;
    front.style.zIndex = '1';
    front.style.removeProperty('clip-path');
    back.style.transform = `translateY(calc(var(--step) * ${fraction - 1}))`;
    back.style.zIndex = '0';
    // Reveal the back page right up to its own tab. Clip the sides to the
    // tab's width without stretching the landmarks.
    const inset = lips[Math.ceil(value)]?.style.getPropertyValue('--inset');
    back.style.clipPath = `inset(0 calc(${inset} * var(--spread)) 0)`;
  }

  function step(now: number) {
    frameId = 0;
    const elapsed = Math.max(1, now - then);
    then = now;
    const gap = target - position;
    paint(
      Math.abs(gap) < 0.004 || reduced.matches
        ? target
        : target - gap * Math.exp(-Math.min(elapsed, 80) / 78),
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
  function interrupt() {
    cancelAnimationFrame(frameId);
    endWheel();
    frameId = 0;
  }
  function stop() {
    interrupt();
    clear();
  }
  // A date button, Today, or the player takes over immediately, even while
  // the last wheel event is settling.
  const observer = new MutationObserver(() => {
    if (read() === selected && !stage.classList.contains('ka-enlarged')) return;
    stop();
    selected = target = position = read();
    stack(position);
    announce();
  });
  observer.observe(stage, { childList: true, attributeFilter: ['class'] });

  dial.addEventListener('input', () => {
    interrupt();
    if (enlarged()) fitMap();
    pause();
    target = last - dial.valueAsNumber;
    paint(target);
  });
  dial.addEventListener('change', () => move(Math.round(target)));
  const enlarged = () => stage.classList.contains('ka-enlarged');
  frame.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (enlarged() && e.target !== dial)) return;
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
    if (enlarged()) fitMap();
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
      pause();
      interrupt();
      grip.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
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
      if (dragged && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        dragged = false;
        return;
      }
      if (e.target instanceof Element && e.target.closest('[data-era],.ka-play,.ka-zoom,.ka-dates')) {
        stop();
        position = target = selected;
        stack(position);
        announce();
      }
    },
    true,
  );
  return {
    open(index: number, playing = false) {
      if (!playing) pause();
      endWheel();
      if (Math.abs(index - position) > 3 || enlarged()) {
        stop();
        target = clamp(index);
        paint(target);
      } else move(index);
    },
    stop() {
      observer.disconnect();
      stop();
    },
  };
};
