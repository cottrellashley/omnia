import type { Shown } from '../../engine/act/notices.ts';
import { byId, fitted, write } from './by-id.ts';
import { covers } from './covers.ts';
import { stepAt } from './ruler.ts';
import { scaleOffset } from './tile-state.ts';
import { lengthInWords, withoutArticle } from './words.ts';

interface Stop {
  name: string;
  value: string;
  width?: number;
  thing?: string;
}

/** The tile presents destinations. The existing instruments own the meaning of a journey. */
export function destinations() {
  const space = byId('space-stops');
  const time = byId('time-stops');
  const moments = byId('moments');
  const preview = byId('destination');
  const dimensions = byId('dimensions');
  const browseTime = byId<HTMLButtonElement>('browse-time');
  const browseSpace = byId('browse-space');

  function describe(stop?: Stop) {
    preview.hidden = !stop;
    if (!stop) return;
    write(byId('verb'), stop.width ? 'Zoom to' : 'Go to');
    const label = byId('stop-name');
    label.toggleAttribute('data-long', stop.name.length > 11);
    write(label, stop.name.charAt(0).toUpperCase() + stop.name.slice(1));
    write(byId('stop-value'), stop.value);
  }
  const scales = strip(space, byId('steps-around'), describe);
  const shuttle = byId<HTMLInputElement>('time-window');
  const dates = strip(time, moments, describe, shuttle);
  shuttle.oninput = () => {
    time.scrollLeft = shuttle.valueAsNumber;
  };
  function change(dated: boolean) {
    describe();
    time.hidden = !dated;
    if (!dated) shuttle.hidden = true;
    space.hidden = dated;
    browseSpace.setAttribute('aria-pressed', String(!dated));
    browseTime.setAttribute('aria-pressed', String(dated));
  }
  browseSpace.onclick = () => change(false);
  browseTime.onclick = () => change(true);

  // Event names can arrive after a still frame, or change when a different period is in use.
  function onDates() {
    const entries = [...moments.children] as HTMLButtonElement[];
    if (!entries.length && !time.hidden) change(false);
    dimensions.hidden = !entries.length;
    dates.fill(
      entries.map((button) => ({
        name: button.textContent ?? '',
        value: button.dataset.date ?? '',
      })),
    );
    dates.mark(entries.findIndex((button) => button.hasAttribute('aria-current')));
  }
  new MutationObserver(onDates).observe(moments, {
    subtree: true,
    childList: true,
    attributeFilter: ['data-date', 'aria-current'],
  });
  onDates();

  let previous: Shown['around'] = [];
  let lit: Element | undefined;
  let span = 0;
  return ({ around, view }: Shown, pointing?: string) => {
    if (
      around.length !== previous.length ||
      around.some(
        ({ width, name, thing }, index) =>
          width !== previous[index]?.width ||
          around[index]?.isElsewhere !== previous[index]?.isElsewhere ||
          name !== previous[index]?.name ||
          thing !== previous[index]?.thing,
      )
    ) {
      scales.fill(
        around.map(({ name, width, thing }) => ({
          thing,
          name: withoutArticle(name),
          value: lengthInWords(width),
          width,
        })),
      );
      previous = around;
      span = 0;
    }
    const target = pointing ? space.children[around.findIndex((step) => step.thing === pointing)] : undefined;
    if (target !== lit) {
      lit?.removeAttribute('data-pointed');
      target?.setAttribute('data-pointed', '');
      lit = target;
      scales.highlight(target);
    }
    if (span === view.width) return;
    span = view.width;
    const here = stepAt(around, span);
    const at = here ? around.indexOf(here) : -1;
    scales.mark(at);
    space.style.setProperty('--travel', `${50 + 100 * scaleOffset(around, at, span)}%`);
  };
}

function strip(
  row: HTMLElement,
  source: HTMLElement,
  describe: (stop?: Stop) => void,
  shuttle?: HTMLInputElement,
) {
  let stops: readonly Stop[] = [];
  let buttons: readonly HTMLButtonElement[] = [];
  let current = -1;
  // A minimised tile can receive new stops on every flight. Wait until it is
  // visible and draw only the miniatures that still belong to this row.
  const portrait = byId<HTMLCanvasElement>('portrait');
  let picture: HTMLCanvasElement | undefined;
  let pointed: Element | undefined;
  function illustrate() {
    if (shuttle) return;
    const button = showing ?? pointed ?? buttons[current] ?? buttons[0];
    const image = button?.querySelector('canvas');
    if (!image) {
      portrait.hidden = true;
      return;
    }
    portrait.hidden = false;
    if (image === picture || pending.has(image)) return;
    picture = image;
    const ctx = portrait.getContext('2d');
    if (!ctx) return;
    portrait.width = image.width;
    portrait.height = image.height;
    ctx.drawImage(image, 0, 0);
    portrait.toggleAttribute('data-illustrated', image.hasAttribute('data-illustrated'));
    portrait.dataset.subject = button?.textContent ?? '';
  }
  const pending = new Map<HTMLCanvasElement, Stop>();
  const paint = covers(() => {
    picture = undefined;
    for (const [index, button] of buttons.entries()) {
      const canvas = button.querySelector('canvas');
      const stop = stops[index];
      if (canvas && stop) pending.set(canvas, stop);
    }
    draw();
  });
  function draw() {
    if (!pending.size || (!row.clientWidth && !portrait.clientWidth)) return;
    for (const [image, stop] of pending) {
      if (image.isConnected && stop.width && stop.thing) paint(image, stop.thing, stop.name, stop.width);
    }
    pending.clear();
    illustrate();
  }
  let showing: HTMLButtonElement | undefined;
  function point(button?: HTMLButtonElement) {
    showing?.removeAttribute('data-preview');
    showing = button;
    showing?.setAttribute('data-preview', '');
    illustrate();
    describe(button ? stops[buttons.indexOf(button)] : undefined);
  }
  function centre(button?: HTMLButtonElement) {
    if (!button || !row.clientWidth) return;
    row.scrollLeft = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
    if (row.scrollHeight > row.clientHeight)
      row.scrollTop = button.offsetTop - (row.clientHeight - button.offsetHeight) / 2;
  }
  function edges() {
    if (shuttle) {
      const span = row.scrollWidth - row.clientWidth;
      shuttle.hidden = span <= 0;
      if (span > 0) {
        shuttle.max = String(span);
        shuttle.value = String(row.scrollLeft);
        const width = row.scrollWidth / buttons.length;
        const first = Math.floor(row.scrollLeft / width);
        const last = Math.min(buttons.length - 1, Math.floor((row.scrollLeft + row.clientWidth - 1) / width));
        shuttle.setAttribute('aria-valuetext', `${stops[first]?.name} to ${stops[last]?.name}`);
        shuttle.style.setProperty('--portion', `${(row.clientWidth / row.scrollWidth) * 100}%`);
        shuttle.style.setProperty('--pitch', `${100 / buttons.length}%`);
      }
    }
    row.toggleAttribute('data-left', row.scrollLeft > 1);
    row.toggleAttribute('data-right', row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
  }
  new ResizeObserver(() => {
    if (!row.clientWidth) {
      if (showing) point();
      return;
    }
    draw();
    centre(buttons[current]);
    edges();
  }).observe(row);
  row.addEventListener('scroll', edges, { passive: true });
  row.addEventListener(
    'wheel',
    (event) => {
      if (event.deltaX || !event.deltaY || row.scrollWidth <= row.clientWidth) return;
      event.preventDefault();
      row.scrollLeft += event.deltaY;
    },
    { passive: false },
  );

  // A swipe browses the stops. Only a deliberate activation commits to a journey.
  let drag: { x: number; start: number; id: number } | undefined;
  row.onpointerdown = (event) => {
    if (event.button || event.pointerType !== 'mouse' || row.scrollWidth <= row.clientWidth) return;
    drag = { x: event.clientX, start: row.scrollLeft, id: event.pointerId };
  };
  row.onpointermove = (event) => {
    if (drag && event.pointerId === drag.id && event.buttons) {
      const distance = drag.x - event.clientX;
      if (Math.abs(distance) > 5 && !row.hasPointerCapture(drag.id)) {
        row.setPointerCapture(drag.id);
        row.setAttribute('data-sliding', '');
        point();
      }
      if (row.hasPointerCapture(drag.id)) row.scrollLeft = drag.start + distance;
    }
  };
  function reset() {
    drag = undefined;
    row.removeAttribute('data-sliding');
  }
  row.onlostpointercapture = row.onpointercancel = row.onpointerup = reset;
  row.onpointerleave = () => {
    if (!row.hasAttribute('data-sliding')) reset();
    point();
  };
  row.addEventListener('focusout', () => point());
  row.onkeydown = (event) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const at = buttons.indexOf(event.target);
    const columns = getComputedStyle(row).gridTemplateColumns;
    const across = columns === 'none' ? 0 : columns.split(' ').length;
    const next = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      ArrowUp: across ? at - across : undefined,
      ArrowDown: across ? at + across : undefined,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const button = buttons[next];
    if (button) {
      button.focus({ preventScroll: true });
      centre(button);
      point(button);
    }
  };
  function makeButton() {
    const button = document.createElement('button');
    button.type = 'button';
    button.onpointerenter = (event) => {
      if (event.pointerType !== 'touch' && !event.buttons) point(button);
    };
    button.onfocus = () => {
      if (button.matches(':focus-visible')) point(button);
    };
    button.onclick = () => {
      point();
      (source.children[buttons.indexOf(button)] as HTMLButtonElement | undefined)?.click();
    };
    return button;
  }
  function mark(index: number) {
    if (index === current) return;
    buttons[current]?.setAttribute('aria-pressed', 'false');
    current = index;
    buttons[current]?.setAttribute('aria-pressed', 'true');
    for (const [at, button] of buttons.entries()) button.tabIndex = at === Math.max(0, current) ? 0 : -1;
    if (!showing && !drag) centre(buttons[current]);
    illustrate();
  }
  function fill(next: readonly Stop[]) {
    const extended = buttons.length !== next.length;
    buttons = fitted(row, next.length, makeButton);
    for (const [index, button] of buttons.entries()) {
      const stop = next[index];
      if (
        !stop ||
        (stops[index]?.thing === stop.thing &&
          stops[index]?.name === stop.name &&
          stops[index]?.value === stop.value)
      )
        continue;
      button.setAttribute('aria-label', `${stop.width ? 'Zoom to' : 'Go to'} ${stop.name}, ${stop.value}`);
      button.setAttribute('aria-pressed', String(index === current));
      button.tabIndex = index === Math.max(0, current) ? 0 : -1;
      const name = document.createElement('span');
      const label = stop.width
        ? stop.name.replace(/^observable universe$/, 'Universe').replace(/^(brick|house) in SoHo$/, '$1')
        : stop.name;
      name.textContent = label.charAt(0).toUpperCase() + label.slice(1);
      if (stop.width) {
        const image = document.createElement('canvas');
        image.setAttribute('aria-hidden', 'true');
        image.width = image.height = 240;
        pending.set(image, stop);
        const cover = document.createElement('span');
        cover.className = 'cover';
        cover.append(image, name);
        button.replaceChildren(cover);
      } else {
        const date = document.createElement('small');
        // The preview and accessible label retain the exact time of day.
        date.textContent = stop.value.replace(/, \d{2}:\d{2} UTC$/, '');
        button.replaceChildren(date, name);
      }
    }
    stops = next;
    if (showing) point(buttons.includes(showing) ? showing : undefined);
    if (!next.length) illustrate();
    for (const image of pending.keys()) if (!image.isConnected) pending.delete(image);
    requestAnimationFrame(() => {
      draw();
      // Local stops can arrive after the global route with no change of scale.
      if (extended && !drag && !showing) centre(buttons[current]);
      edges();
    });
  }
  return {
    fill,
    mark,
    highlight(target?: Element) {
      pointed = target;
      illustrate();
    },
  };
}
