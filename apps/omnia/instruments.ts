import { byId } from './by-id.ts';
import './instruments.css';

/** The two instruments stay connected to the same view even when another page is in front. */
export function mountInstruments(): void {
  byId('time-page').innerHTML = `
    <div class="instrument" id="time">
      <div class="instrument-heading">
        <span class="instrument-label">Current date</span>
        <button type="button" data-world-scale="time">On world</button>
        <button type="button" id="now" title="Return to the present">Now</button>
      </div>
      <h2 id="moment"></h2>
      <p id="happens"></p>

      <div class="instrument-heading" id="time-range">
        <label for="period">Timeline</label>
        <select id="period" aria-label="Timeline range" title="Timeline range and playback speed" hidden>
          <option value="all">All time</option>
        </select>
      </div>
      <div id="ages" role="slider" tabindex="0" aria-label="The line of time"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div id="time-track"></div>
        <div id="time-pins" aria-hidden="true"></div>
        <i id="date-here"></i>
        <div id="ticks"></div>
        <span id="preview-date" aria-hidden="true" hidden></span>
      </div>

      <div id="running" role="group" aria-label="Playback">
        <button id="slower" type="button" title="Slower">Slower</button>
        <button id="back" type="button" aria-label="Run back by itself" title="Play backwards">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M12.4 2.3 3 8l9.4 5.7Z" fill="currentColor"/>
          </svg>
        </button>
        <button id="pause" type="button" data-time="still" title="Go on">Go on</button>
        <button id="faster" type="button" title="Faster">Faster</button>
      </div>
      <div class="pace-row">
        <label class="pace-choice">
          <span id="speed"></span>
          <select id="paces" aria-label="How time runs" title="Choose a playback speed"></select>
        </label>
        <button id="flow" type="button" hidden>By itself</button>
      </div>

      <form id="date-entry">
        <label for="when">Go to a date</label>
        <input id="when" placeholder="Year or YYYY-MM-DD" autocomplete="off" spellcheck="false" required />
        <button type="submit">Go</button>
      </form>
      <section id="time-events" hidden>
        <div class="instrument-heading">
          <h3 id="events-heading">Key moments</h3>
          <span id="moment-count"></span>
        </div>
        <nav id="moments" aria-labelledby="events-heading"></nav>
      </section>
    </div>`;

  byId('scale-page').innerHTML = `
    <div class="instrument" id="side">
      <div class="instrument-heading">
        <span class="instrument-label">View width</span>
        <button type="button" data-world-scale="zoom">On world</button>
        <div class="zoom-pair">
          <button id="further" type="button" aria-label="Further away" title="Zoom out (−)">−</button>
          <button id="closer" type="button" aria-label="Closer" title="Zoom in (+)">+</button>
        </div>
      </div>
      <h2 id="width-now"></h2>
      <p id="scale-subject"></p>
      <div id="scale-map">
        <div id="scale-axis">
          <h3>Distance</h3>
          <div id="ruler" role="slider" tabindex="0" aria-label="How wide the picture is"
            aria-orientation="vertical" aria-valuemin="-35" aria-valuemax="27" aria-valuenow="0"
            aria-describedby="scale-hint">
            <div id="ruler-divisions"></div>
            <div id="ruler-marks"></div>
            <div id="ruler-steps"></div>
            <i id="width-here"><span id="ruler-value"></span></i>
            <i id="width-target" hidden></i>
          </div>
        </div>
        <div id="destinations">
          <h3 id="destinations-heading">Destinations</h3>
          <nav id="steps-around" aria-labelledby="destinations-heading"></nav>
        </div>
      </div>
      <p id="scale-hint">Drag the ruler to zoom or choose a destination. Each small tick is a tenfold change in width.</p>
    </div>`;
}
