/// <reference types="vite/client" />
import './alliance.css';

// The quill and the rising sun stand for the two conditions in Article 8.
const quill = `<path d="M-13 12 Q-16 -7 5 -16 L4 -11 9 -17 18 -19 15 -8 8 -5 13 -5 Q7 8 -7 8 L9 -11Z" fill="currentColor"/>
  <path d="M-17 18 Q-7 3 7 -9 M-11 17 Q-4 14 4 16 T17 15" stroke="currentColor" stroke-width="1.8"/>`;
const sunrise = `<path d="M-11 5 A11 11 0 0 1 11 5Z" fill="currentColor"/>
  <path d="M-21 5 H21 M-17 10 H17 M-10 15 H10 M-4 19 H4 M0 -10 V-21
    M-14 0 L-22 -3 M-10 -6 L-17 -13 M-6 -9 L-9 -16 M14 0 L22 -3 M10 -6 L17 -13 M6 -9 L9 -16"
    stroke="currentColor" stroke-width="1.8"/>`;
let sequence = 0;

function seal(emblem: string): string {
  const id = `wax-${++sequence}`;
  return `<svg viewBox="-54 -52 108 116" aria-hidden="true" fill="none" stroke-linecap="round">
    <defs>
      <linearGradient id="${id}" x2=".65" y2="1">
        <stop stop-color="#ffa47e"/><stop offset=".3" stop-color="#bb4135"/>
        <stop offset=".7" stop-color="#772028"/><stop offset="1" stop-color="#47161d"/>
      </linearGradient>
    </defs>
    <g class="alliance-wax">
      <path d="M-23 17 L-33 58 -18 50 -9 61 0 24 12 61 20 49 35 56 22 17Z"
        fill="#8f3030" stroke="#db8562"/>
      <path d="M-27 51 L-21 29 M-10 53 L-4 29 M13 53 L6 28 M29 49 L21 25" stroke="#edbd77"/>
      <path d="M-43 -7 Q-47 -22 -32 -31 T-9 -42 Q7 -49 18 -40 Q38 -40 40 -20
        Q50 -8 42 8 Q44 24 31 31 Q25 45 8 43 Q-4 49 -19 41 Q-36 40 -38 25 Q-49 15 -43 -7Z"
        fill="url(#${id})" stroke="#da7857"/>
      <circle r="38" fill="#8e2830" stroke="#5a151c" stroke-width="3"/>
    </g>
    <g stroke="currentColor">
      <circle r="37" opacity=".65"/>
      <circle r="33" stroke-width="2.5" stroke-dasharray=".1 5.36"/>
      <circle r="29"/>
    </g>
    ${emblem}
  </svg>`;
}

/** A hypothetical reading of Article 8 of the 1778 Treaty of Alliance. Each seal changes one assumption. */
export function alliance(value: number | undefined, remember: (value: number) => void): HTMLElement {
  const figure = document.createElement('figure');
  figure.className = 'alliance';
  figure.innerHTML = `
    <div class="alliance-date">Article 8 · 1778</div>
    <div class="alliance-prompt">Suppose France seeks a truce or peace with Great Britain. Change either seal.</div>
    <div class="alliance-seals">
      <button type="button" class="alliance-consent">
        ${seal(quill)}
        <span><strong>Formal consent</strong>
          The United States has given France its formal consent in advance.</span>
        <b aria-hidden="true"></b>
      </button>
      <button type="button" class="alliance-independence">
        ${seal(sunrise)}
        <span><strong>Independence</strong>
          The treaty ending the war assures American independence, explicitly or implicitly.</span>
        <b aria-hidden="true"></b>
      </button>
    </div>
    <figcaption aria-live="polite" aria-atomic="true"></figcaption>`;
  const buttons = figure.querySelectorAll('button');
  const result = figure.querySelector('figcaption') as HTMLElement;
  // Keep both answers in the single number saved with a reading. Consent is the first bit.
  let answers = value ?? 1;
  function show() {
    buttons.forEach((button, i) => {
      const yes = Boolean(answers & (1 << i));
      button.setAttribute('aria-pressed', String(yes));
      const state = button.querySelector('b') as HTMLElement;
      state.textContent = yes ? 'Yes' : 'No';
    });
    const consent =
      answers & 1
        ? 'France has the consent required for a truce or peace.'
        : 'France still needs American consent to conclude a truce or peace.';
    const independence =
      answers & 2
        ? 'The allies have met the independence condition for laying down arms.'
        : 'Neither ally may lay down arms until the treaty assures independence.';
    result.textContent = `${consent} ${independence}`;
    remember(answers);
  }
  buttons.forEach((button, i) => {
    button.onclick = () => {
      answers ^= 1 << i;
      show();
    };
  });
  show();
  return figure;
}
