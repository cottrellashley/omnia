import { choice, paints } from './studio.ts';

const preference = 'omnia.theme';
function previous() {
  try {
    return localStorage.getItem(preference);
  } catch {
    return null;
  }
}

export function controls(
  params: URLSearchParams,
  changed: () => void,
  trigger: HTMLElement,
  panel: HTMLElement,
  opening: () => void,
) {
  const fallback = choice('sunbeam', 0);
  let active = choice(params.get('style'), choice(previous(), fallback));
  const buttons = paints.map(({ title, id, swatch }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const chip = document.createElement('i');
    chip.style.background = `linear-gradient(125deg,${swatch[0]} 35%,${swatch[1]} 35% 66%,${swatch[2]} 66%)`;
    button.append(chip, title);
    button.onclick = () => {
      try {
        localStorage.setItem(preference, id);
      } catch {
        // If storage is unavailable, the theme still lives in this view and its address.
      }
      if (active === index) return;
      active = index;
      update();
      changed();
    };
    panel.append(button);
    return button;
  });
  function update() {
    for (const [i, button] of buttons.entries()) button.setAttribute('aria-pressed', String(active === i));
  }
  function close(focus = false) {
    if (panel.hidden) return false;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (focus) trigger.focus();
    return true;
  }
  trigger.onclick = () => {
    if (close()) return;
    opening();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  };
  function outside(event: Event) {
    if (event.target instanceof Node && !panel.contains(event.target) && !trigger.contains(event.target))
      close();
  }
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
  update();
  return {
    current: () => active,
    save(hash: URLSearchParams) {
      hash.set('style', paints[active]?.id ?? 'sunbeam');
    },
    close,
  };
}
