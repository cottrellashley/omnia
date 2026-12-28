import { choice, type Painting, paints } from './studio.ts';

export function controls(params: URLSearchParams, changed: () => void) {
  const right = choice(params.get('style'), 2);
  const left = choice(params.get('against'), right === 1 ? 2 : 1);
  const state: Painting = {
    right,
    left: left === right ? (right + 1) % paints.length : left,
    split: Math.min(0.9, Math.max(0.1, Number(params.get('split')) || 0.5)),
    compare: params.has('against'),
  };
  const bar = document.createElement('section');
  bar.className = 'style-rail';
  bar.setAttribute('aria-label', 'Art direction');
  const divider = document.createElement('div');
  divider.className = 'divide';
  const handle = document.createElement('button');
  handle.setAttribute('role', 'slider');
  handle.setAttribute('aria-label', 'Comparison divider');
  handle.setAttribute('aria-valuemin', '10');
  handle.setAttribute('aria-valuemax', '90');
  handle.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 8l-4 4 4 4m8-8 4 4-4 4"/></svg>';
  divider.append(handle);
  const tabs = paints.map(({ title, swatch }, i) => {
    const button = document.createElement('button');
    button.title = `${title} (${i + 1})`;
    const chip = document.createElement('i');
    chip.style.background = `linear-gradient(125deg,${swatch[0]} 35%,${swatch[1]} 35% 66%,${swatch[2]} 66%)`;
    button.append(chip, title);
    button.onclick = () => select(i);
    bar.append(button);
    return button;
  });
  const compare = document.createElement('button');
  compare.className = 'compare';
  compare.title = 'Compare the last two styles (C)';
  compare.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M10 1v18M7 4H2v12h5m6 0h5V4h-5"/></svg><span>Compare</span>';
  compare.setAttribute('aria-label', 'Compare');
  const captions = document.createElement('div');
  captions.className = 'paint-names';
  const a = document.createElement('span'),
    b = document.createElement('span');
  captions.append(a, b);
  bar.append(compare);
  document.body.append(bar, divider, captions);
  function select(i: number) {
    if (i === state.right) return;
    if (!state.compare || i === state.left) state.left = state.right;
    state.right = i;
    update();
  }
  function update() {
    document.body.dataset.paint = paints[state.right]?.id;
    for (const [i, el] of tabs.entries()) {
      el.setAttribute('aria-pressed', String(i === state.right));
      el.dataset.before = String(state.compare && i === state.left);
    }
    compare.setAttribute('aria-pressed', String(state.compare));
    divider.hidden = captions.hidden = !state.compare;
    divider.style.left = `${state.split * 100}%`;
    handle.setAttribute('aria-valuenow', String(Math.round(state.split * 100)));
    a.textContent = paints[state.left]?.title ?? '';
    b.textContent = paints[state.right]?.title ?? '';
    changed();
  }
  function slide(fraction: number) {
    state.split = Math.max(0.1, Math.min(0.9, fraction));
    update();
  }
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId);
    slide(e.clientX / innerWidth);
  };
  handle.onpointermove = (e) => {
    if (handle.hasPointerCapture(e.pointerId)) slide(e.clientX / innerWidth);
  };
  handle.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      slide(state.split + (e.key === 'ArrowLeft' ? -0.05 : 0.05));
    }
  };
  compare.onclick = () => {
    state.compare = !state.compare;
    update();
  };
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === 'c') compare.click();
    if (/^[1-5]$/.test(e.key)) select(Number(e.key) - 1);
  });
  function save(hash: URLSearchParams) {
    hash.set('style', paints[state.right]?.id ?? 'survey');
    if (state.compare) {
      hash.set('against', paints[state.left]?.id ?? 'ink');
      hash.set('split', state.split.toFixed(3));
    }
  }
  update();
  return { state, save };
}
