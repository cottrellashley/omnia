import { byId, write } from './by-id.ts';
import { signalAt, travelTime } from './flash.ts';
import { spaceCanvas } from './portrait.ts';
import { lengthInWords } from './words.ts';
import './echo.css';

/** Only the width is borrowed. The lesson owns its ruler, mirror, pulse and clock. */
export function echoLesson() {
  const page = byId('echo');
  page.innerHTML = `
    <article class="echo-copy">
      <header><span id="echo-step"></span><button id="echo-again" hidden>Try again</button></header>
      <h1>How far can light travel?</h1>
      <figure aria-label="Light pulse and mirror">
        <div id="echo-scene">
          <canvas id="echo-sky" aria-hidden="true"></canvas>
          <span id="echo-span"></span>
          <div id="echo-path">
            <span id="echo-star"></span><span id="echo-beam"></span>
            <span id="echo-pulse"></span><span id="echo-glass"></span>
            <span class="echo-measure" aria-hidden="true"><i>d</i></span>
            <input id="echo-mirror" type="range" aria-label="Mirror position" min="5" max="100" step="1"
              value="50" aria-describedby="echo-span echo-prompt">
          </div>
          <span id="echo-distance"></span>
        </div>
        <figcaption id="echo-tools">
          <button id="echo-send">Send a pulse</button>
          <span id="echo-status"></span>
        </figcaption>
      </figure>
      <div id="echo-question">
        <p id="echo-prompt"></p>
        <div id="echo-answers"><button>Half a span</button><button>One span</button><button>Two spans</button></div>
        <p role="status" id="echo-result"></p>
        <button id="echo-next" hidden>Continue →</button>
        <button id="echo-latest" hidden></button>
      </div>
      <dl id="echo-equations">
        <div>
          <dt>Elapsed time</dt>
          <dd><math id="echo-elapsed" display="block">
            <mi>t</mi><mo>=</mo><mfrac><mi>s</mi><mi>c</mi></mfrac>
            <mo id="echo-comparison">=</mo><mtext id="echo-seconds">0 s</mtext>
          </math></dd>
        </div>
        <div id="echo-round-trip" hidden>
          <dt>Time to return</dt>
          <dd><math id="echo-return" display="block">
            <mi>T</mi><mo>=</mo><mfrac><mrow><mn>2</mn><mi>d</mi></mrow><mi>c</mi></mfrac>
            <mo>≈</mo><mtext id="echo-time"></mtext>
          </math></dd>
        </div>
      </dl>
      <p id="echo-key"><i>s</i> is the distance the pulse has travelled, <i>d</i> the distance to the mirror
        and <i>c</i> the speed of light in a vacuum.</p>
      <p class="light-note">A model in fixed space. Light travels in a vacuum and reflects instantly. The illustration uses its own clock and ignores cosmic expansion.</p>
    </article>`;
  const paint = spaceCanvas(byId('echo-sky'));
  const path = byId('echo-path');
  const send = byId('echo-send');
  const mirror = byId<HTMLInputElement>('echo-mirror');
  const answers = byId('echo-answers');
  const prompt = byId('echo-prompt');
  const feedback = byId('echo-result');
  const next = byId('echo-next');
  const again = byId('echo-again');
  const latest = byId('echo-latest');
  let span = 0,
    live = 0,
    elapsed = 0;
  let step = 0;
  let previous = 0;
  let frame: number | undefined;
  function positionMirror() {
    const metres = (span * mirror.valueAsNumber) / 100;
    const length = lengthInWords(metres);
    const time = travelTime(2 * metres);
    path.style.setProperty('--mirror', `${mirror.value}%`);
    const position = `${mirror.value}% across, ${length}`;
    mirror.setAttribute('aria-valuetext', step === 1 ? position : `${position}. Echo in ${time}.`);
    write(byId('echo-distance'), `Mirror at ${length}`);
    write(byId('echo-time'), time);
    byId('echo-return').toggleAttribute('data-long', time.length > 11);
    byId('echo-return').setAttribute(
      'aria-label',
      `Twice the mirror distance divided by the speed of light, about ${time}.`,
    );
  }
  function show() {
    const share = mirror.valueAsNumber / 100;
    const { position, returning, distance, done } = signalAt(share, elapsed);
    path.style.setProperty('--pulse', `${position * 100}%`);
    path.toggleAttribute('data-return', returning);
    path.toggleAttribute('data-home', done);
    const time = travelTime(distance * span);
    write(byId('echo-comparison'), distance ? '≈' : '=');
    write(byId('echo-seconds'), time);
    byId('echo-elapsed').toggleAttribute('data-long', time.length > 11);
    byId('echo-elapsed').setAttribute(
      'aria-label',
      `Distance travelled divided by the speed of light, ${distance ? 'about ' : ''}${time}.`,
    );
    const direction = done ? 'Back' : returning ? 'Returning' : 'Outgoing';
    // Keep the result beside the moving mirror even when the equations are below the fold.
    write(
      byId('echo-status'),
      elapsed ? `${direction} · ${time}` : step === 1 ? 'Ready' : `Echo in ${byId('echo-time').textContent}`,
    );
  }
  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    send.removeAttribute('data-playing');
    write(send, elapsed > 0 && elapsed < (2 * mirror.valueAsNumber) / 100 ? 'Resume' : 'Send a pulse');
  }
  function tick(now: number) {
    if (page.hidden || document.hidden || byId('pages').hidden) return pause();
    elapsed += Math.max(0, Math.min(100, now - previous)) / 2800;
    previous = now;
    show();
    if (elapsed >= (2 * mirror.valueAsNumber) / 100) return pause();
    frame = requestAnimationFrame(tick);
  }
  send.onclick = () => {
    if (frame !== undefined) return pause();
    if (elapsed >= (2 * mirror.valueAsNumber) / 100) elapsed = 0;
    previous = performance.now();
    send.setAttribute('data-playing', '');
    write(send, 'Pause');
    frame = requestAnimationFrame(tick);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  function scale() {
    span = live;
    elapsed = 0;
    pause();
    paint(span >= 1e24 ? 'web' : span >= 1e19 ? 'spiral' : span < 1e-6 ? 'matter' : 'stars');
    write(byId('echo-span'), `One span  ·  ${lengthInWords(span)}`);
    latest.hidden = true;
    positionMirror();
    show();
  }
  function progress() {
    write(byId('echo-step'), step === 3 ? 'Free play' : `Lesson  ·  ${step} / 2`);
    answers.hidden = step !== 1;
    // Let the visitor work out the length of the round trip before giving its formula.
    byId('echo-round-trip').hidden = step === 1;
    mirror.disabled = step === 1;
    next.hidden = true;
    again.hidden = step !== 3;
    latest.hidden = step !== 3 || span === live;
    write(feedback, '');
    write(
      prompt,
      step === 1
        ? 'A mirror sits halfway across the span. How far does a pulse travel to reach it and come back?'
        : step === 2
          ? 'Can you halve the return time? Drag the mirror towards the star, then send another pulse.'
          : 'Try moving the mirror. Double its distance and the light takes twice as long to return.',
    );
    page.scrollTop = 0;
  }
  for (const [index, button] of answers.querySelectorAll('button').entries()) {
    button.onclick = () => {
      for (const other of answers.children) other.setAttribute('aria-pressed', String(other === button));
      next.hidden = index !== 1;
      write(
        feedback,
        [
          'That gets the light to the mirror. What about the way back?',
          'Yes. Half a span out and half a span back make one full span.',
          'Two spans would put the mirror at the far end. This one is halfway.',
        ][index] ?? '',
      );
      (next.hidden ? feedback : next).scrollIntoView({ block: 'nearest' });
    };
  }
  mirror.oninput = () => {
    elapsed = 0;
    pause();
    positionMirror();
    show();
    if (step !== 2) return;
    const value = mirror.valueAsNumber;
    next.hidden = value !== 25;
    write(
      feedback,
      value === 25
        ? 'Exactly. The mirror is a quarter of the way across. The whole trip now takes half as long.'
        : value < 25
          ? 'Too close. Slide it a little to the right.'
          : 'Move the mirror closer to the star.',
    );
  };
  next.onclick = () => {
    elapsed = 0;
    pause();
    step++;
    write(next, 'Finish & experiment →');
    progress();
    positionMirror();
    show();
    mirror.focus({ preventScroll: true });
  };
  function start() {
    if (!live) return;
    step = 1;
    mirror.value = '50';
    write(next, 'Continue →');
    for (const button of answers.children) button.removeAttribute('aria-pressed');
    scale();
    progress();
  }
  latest.onclick = scale;
  again.onclick = start;
  return {
    pause,
    open() {
      if (!step) start();
    },
    width(value: number) {
      if (live === value) return;
      live = value;
      if (!step && !page.hidden) start();
      latest.hidden = step !== 3 || span === live;
      if (!latest.hidden) write(latest, `Use current span · ${lengthInWords(live)}`);
    },
  };
}
