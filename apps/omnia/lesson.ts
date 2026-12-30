import { byId, write } from './by-id.ts';
import { drawCircle } from './day-circle.ts';
import { daylight } from './daylight.ts';
import { clock, duration, type Sky, skyCanvas } from './horizon.ts';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const latitudeOf = (lat: number) => (lat === 0 ? 'Equator' : `${Math.abs(lat)}° ${lat > 0 ? 'N' : 'S'}`);
type Stage = 'predict' | 'find' | 'reverse' | 'lab';

/** One lesson owns one clock and one set of controls across its visits. The world can
 * supply a starting latitude or an explicit sample. It never overwrites an experiment. */
export function daylightLesson(read: (id: string) => void) {
  const page = byId('daylight');
  page.innerHTML = `
    <div class="lesson">
      <div class="light-main">
        <header><span id="light-progress"></span><button type="button" id="light-mode">Free play</button></header>
        <h1 id="light-title" tabindex="-1">Catch the midnight Sun</h1>
        <div class="scene">
          <canvas id="light-sky" aria-hidden="true"></canvas>
          <div class="horizon-note"><span id="light-total"></span><span id="light-angle"></span></div>
          <input type="range" min="0" max="1440" step="1" id="light-clock" aria-label="Local solar time" />
        </div>
        <div class="light-time">
          <button type="button" id="light-play" aria-label="Play a day"></button>
          <span id="light-time"></span><span id="light-where"></span>
        </div>
        <p id="light-prompt"></p>
        <div id="light-choices"></div>
        <div id="light-tuning" hidden>
          <label for="light-latitude">Latitude <output id="light-place"></output></label>
          <input id="light-latitude" type="range" min="-90" max="90" step="1" aria-label="Latitude"/>
          <div id="light-season">
            <label for="light-month">Month <output id="light-date"></output></label>
            <input id="light-month" type="range" min="0" max="11" step="1" aria-label="Month"/>
          </div>
        </div>
        <p id="light-feedback" role="status"></p>
        <button type="button" id="light-next" hidden>Continue →</button>
        <div class="light-links" hidden id="light-links">
          <button type="button" id="light-use" hidden></button>
          <button type="button" id="light-read">Why seasons change ↗</button>
        </div>
      </div>
      <aside class="light-why">
        <h2>One turn of Earth</h2>
        <canvas id="light-circle" aria-hidden="true"></canvas>
        <p id="light-explain"></p>
      </aside>
      <p class="light-note">Solar time · Model with a circular orbit, 23.4° tilt and a level horizon. The landscape is illustrative.</p>
    </div>`;
  const sky = skyCanvas(byId('light-sky'));
  const circle = skyCanvas(byId('light-circle'), drawCircle);
  const explain = byId('light-explain');
  const progress = byId('light-progress');
  const mode = byId('light-mode');
  const title = byId('light-title');
  const total = byId('light-total');
  const angle = byId('light-angle');
  const time = byId('light-time');
  const where = byId('light-where');
  const hands = byId<HTMLInputElement>('light-clock');
  const play = byId('light-play');
  const prompt = byId('light-prompt');
  const choices = byId('light-choices');
  const tuning = byId('light-tuning');
  const latitude = byId<HTMLInputElement>('light-latitude');
  const month = byId<HTMLInputElement>('light-month');
  const feedback = byId('light-feedback');
  const next = byId<HTMLButtonElement>('light-next');
  const use = byId('light-use');
  const state: Sky = { latitude: 40, month: 5, hour: 0 };
  let globe: number | undefined;
  let stage: Stage = 'predict';
  let started = false;
  let complete = false;
  let frame: number | undefined;
  let last = 0;
  let resume: (() => void) | undefined;

  function update() {
    const { altitude, hours } = daylight(state.latitude, state.month, state.hour);
    const lat = latitudeOf(state.latitude);
    const date = months[state.month] ?? '';
    const at = clock(state.hour);
    sky(state);
    circle(state);
    const reason =
      hours === 24
        ? 'The entire path stays in sunlight.'
        : hours === 0
          ? 'The entire path stays in shadow.'
          : Math.abs(state.latitude) === 90
            ? 'At the pole on an equinox the Sun stays on the horizon. We use the twelve-hour limit.'
            : 'Each crossing of the boundary is a sunrise or sunset.';
    write(
      explain,
      `Sunlight comes from the right. The gold dot follows your latitude as Earth turns. ${reason}`,
    );
    write(total, `${duration(hours)} of daylight`);
    write(angle, `Sun ${altitude > 0 ? '+' : ''}${altitude.toFixed(1)}°`);
    write(time, `${at} solar time`);
    write(where, `${date} 21  ·  ${lat}`);
    hands.value = String(Math.round(60 * state.hour));
    hands.setAttribute('aria-valuetext', at);
    if (!tuning.hidden) {
      latitude.value = String(state.latitude);
      latitude.setAttribute('aria-valuetext', lat);
      write(byId('light-place'), lat);
      month.value = String(state.month);
      month.setAttribute('aria-valuetext', date);
      write(byId('light-date'), date);
    }
  }
  function pause() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    play.setAttribute('aria-label', 'Play a day');
    play.title = 'Play a day';
    play.removeAttribute('data-playing');
  }
  function run(now: number) {
    if (page.hidden || byId('pages').hidden || document.hidden) return pause();
    state.hour = (state.hour + Math.min(120, now - last) / 600) % 24;
    last = now;
    update();
    frame = requestAnimationFrame(run);
  }
  play.onclick = () => {
    if (frame !== undefined) return pause();
    play.setAttribute('aria-label', 'Pause');
    play.title = 'Pause';
    play.setAttribute('data-playing', '');
    last = performance.now();
    frame = requestAnimationFrame(run);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  hands.oninput = () => {
    pause();
    state.hour = hands.valueAsNumber / 60;
    update();
  };
  month.oninput = () => {
    state.month = month.valueAsNumber;
    update();
  };
  function assess() {
    const won = daylight(state.latitude, state.month, 0).hours === 24;
    next.hidden = !won;
    write(
      feedback,
      won
        ? 'All 24 hours! North of 66.6° N the Sun stays up at midnight in June.'
        : state.latitude < 0
          ? 'That’s south. In June this half of Earth leans away from the Sun.'
          : state.latitude > 60
            ? 'Nearly there. Watch the two ends of the dotted path.'
            : 'Slide north. Look for the moment the two ends of the path clear the horizon.',
    );
  }
  latitude.oninput = () => {
    state.latitude = latitude.valueAsNumber;
    update();
    if (stage === 'find') assess();
  };
  function revealNext() {
    if (!next.hidden) next.scrollIntoView({ block: 'nearest' });
  }
  latitude.onchange = revealNext;
  function challenge(labels: string[], correct: number, answer: (index: number) => string) {
    for (const [index, label] of labels.entries()) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.textContent = label;
      choice.onclick = () => {
        pause();
        state.hour = 0;
        for (const other of choices.children) other.removeAttribute('aria-pressed');
        choice.setAttribute('aria-pressed', 'true');
        next.hidden = index !== correct;
        write(feedback, answer(index));
        update();
        revealNext();
      };
      choices.append(choice);
    }
  }
  function open(which: Stage) {
    pause();
    stage = which;
    const lab = which === 'lab';
    choices.replaceChildren();
    choices.hidden = lab || which === 'find';
    tuning.hidden = !lab && which !== 'find';
    byId('light-season').hidden = !lab;
    byId('light-links').hidden = !lab;
    prompt.hidden = lab;
    write(feedback, '');
    next.hidden = true;
    write(next, which === 'reverse' ? 'Finish & experiment →' : 'Continue →');
    write(mode, lab ? (resume ? 'Resume lesson' : 'Try again') : 'Free play');
    const step = which === 'predict' ? 1 : which === 'find' ? 2 : 3;
    byId('invites').style.setProperty(
      '--daylight',
      String(lab ? (complete ? 100 : 0) : ((step - 1) * 100) / 3),
    );
    write(progress, lab ? (complete ? 'Lesson complete  ✓' : 'Free play') : `Lesson  ·  ${step} / 3`);
    write(
      byId('daylight-label'),
      lab
        ? complete
          ? 'Lesson complete · Free play'
          : 'Return to the experiment'
        : `Resume lesson  ·  ${step} / 3`,
    );
    if (which === 'predict') {
      write(title, 'Catch the midnight Sun');
      write(prompt, 'At midnight on the June solstice, where could you read by sunlight?');
      challenge(['70° S', 'Equator', '70° N'], 2, (index) => {
        state.latitude = (index - 1) * 70;
        return index === 2
          ? 'Yes. The north leans towards the Sun in June. Play a day and follow its path.'
          : index === 1
            ? 'At the equator the Sun sets around six. Try moving closer to a pole.'
            : 'A whole day in darkness. In June the south leans away from the Sun. Try the other end of Earth.';
      });
    } else if (which === 'find') {
      write(title, 'Find the Arctic Circle');
      write(prompt, 'How far north must you travel for the Sun to stay up all day in June?');
      assess();
    } else if (which === 'reverse') {
      write(title, 'Cross the equator');
      write(prompt, 'Now you’re at 70° S. Which month brings the midnight Sun here?');
      challenge(['March', 'June', 'December'], 2, (index) => {
        state.month = [2, 5, 11][index] ?? 5;
        return index === 2
          ? 'You caught it twice. Six months later, the south leans towards the Sun.'
          : index === 1
            ? 'The south is still turned away. Move halfway around the orbit from June.'
            : 'At the equinox both halves get about twelve hours of light. Try a solstice.';
      });
    } else {
      write(title, complete ? 'Two summers, one tilt' : 'A day anywhere');
      write(feedback, 'Drag the sky through a day. The dots trace the Sun’s path.');
    }
    page.scrollTop = 0;
    update();
  }
  next.onclick = () => {
    if (stage === 'predict') {
      Object.assign(state, { latitude: 40, month: 5, hour: 0 });
      open('find');
    } else if (stage === 'find') {
      Object.assign(state, { latitude: -70, month: 5, hour: 0 });
      open('reverse');
    } else {
      complete = true;
      open('lab');
    }
    title.focus({ preventScroll: true });
  };
  function begin() {
    complete = false;
    Object.assign(state, { latitude: globe ?? 40, month: 5, hour: 0 });
    open('predict');
  }
  mode.onclick = () => {
    if (stage === 'lab') {
      if (resume) resume();
      else begin();
      return;
    }
    const saved = { ...state };
    const step = stage;
    const pressed = choices.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.textContent;
    resume = () => {
      resume = undefined;
      Object.assign(state, saved);
      open(step);
      if (pressed) {
        const selected = [...choices.querySelectorAll('button')].find((item) => item.textContent === pressed);
        selected?.click();
        state.hour = saved.hour;
        update();
      }
    };
    open('lab');
  };
  use.onclick = () => {
    if (globe === undefined) return;
    state.latitude = globe;
    update();
  };
  byId('light-read').onclick = () => read('block:cosmos/earth');
  return {
    pause,
    start() {
      if (!started) begin();
      started = true;
    },
    locate(value: number | undefined) {
      const lat = value === undefined ? undefined : Math.round(value);
      if (lat === globe) return;
      globe = lat;
      use.hidden = lat === undefined;
      if (lat !== undefined) write(use, `Use ${latitudeOf(lat)} from globe`);
    },
  };
}
