// A field is always in the same place. Only its level of detail changes.
// Positions are supplied with the shaded relief by the edition builder.
type Landmark = { x: number; y: number; color: string };
type AtlasField = Landmark & { key: string; name: string; related: string[]; since: number };
interface AtlasOptions {
  fields: AtlasField[];
  here: string;
  stops: string[];
  visited?: string[];
  mini?: boolean;
  era?: number;
}
declare global {
  interface Window {
    omniaRelief: string;
    omniaPlaces: Record<string, Landmark>;
    omniaAtlas: (options: AtlasOptions) => string;
  }
}

(() => {
  // Line engravings, in local coordinates with the ground at y = 0.
  const cuts: Record<string, string> = {
    mathematics:
      'M-21 -27L-4 -44L18 -38L24 -15L7 0L-15 -6ZM-21 -27L7 0L18 -38L-21 -27M-4 -44L-1 -21L24 -15M-15 -6L-1 -21',
    logic: 'M0 -44L21 -23L0 -2L-21 -23ZM-21 -23H21M0 -44V-2M-5 -28H5V-18H-5Z',
    philosophy:
      'M-23 -1H23M-20 -5H20M-18 -9H18M-19 -30H19V-26H-19ZM0 -44L24 -34H-24ZM-15 -25V-9H-11V-25ZM-2 -25V-9H2V-25ZM11 -25V-9H15V-25Z',
    computing:
      'M-17 -39H17V-5H-17ZM-9 -31H9V-13H-9ZM-11 -45V-39M-4 -45V-39M4 -45V-39M11 -45V-39M-11 -5V1M-4 -5V1M4 -5V1M11 -5V1M-23 -33H-17M-23 -26H-17M-23 -18H-17M-23 -11H-17M17 -33H23M17 -26H23M17 -18H23M17 -11H23',
    language:
      'M0 -3Q-10 -10 -22 -8V-36Q-8 -39 0 -31Q10 -39 22 -36V-8Q10 -10 0 -3ZM0 -31V-3M-16 -28L-6 -26M-16 -22L-6 -20M-16 -16L-6 -14M6 -26L16 -28M6 -20L16 -22M6 -14L16 -16',
    arts: 'M-16 -14Q-24 -27 -18 -38Q-7 -35 3 -41Q10 -30 6 -22Q-6 -20 -5 -9Q-12 -9 -16 -14ZM-15 -28L-10 -26M-4 -27L0 -30M-14 -20Q-12 -16 -8 -19M-1 -20Q10 -17 20 -25Q27 -8 14 -1Q2 2 -1 -20ZM4 -14L8 -13M13 -15L17 -18M9 -7Q12 -11 16 -10',
    economics:
      'M-17 -2H17L13 -6H-13ZM0 -6V-43M-19 -32H19M-19 -32L-27 -14H-11ZM19 -32L11 -14H27ZM-27 -14Q-19 -4 -11 -14ZM11 -14Q19 -4 27 -14ZM0 -39L4 -35L0 -31L-4 -35Z',
    society:
      'M-23 -2H25M-21 -2V-20H-13V-2ZM-13 -2V-34H-2V-2M-2 -2V-26H10V-2M10 -2V-16H21V-2M-10 -34V-39H-5V-34M-7 -39V-45M-8 -28V-25M-8 -20V-17M-8 -12V-9M4 -20V-17M4 -12V-9',
    history:
      'M-16 -42H16V-38H-16ZM-16 -6H16V-2H-16ZM-12 -38C-12 -20 12 -21 12 -6H-12C-12 -21 12 -20 12 -38ZM-8 -31H8M-7 -9L0 -14L7 -9Z',
    psychology:
      'M-21 -22Q0 -49 21 -22Q0 5 -21 -22ZM-10 -22A10 10 0 1 0 10 -22A10 10 0 1 0 -10 -22M-4 -22A4 4 0 1 0 4 -22A4 4 0 1 0 -4 -22M0 -40V-45M-14 -34L-17 -39M14 -34L17 -39M0 -4V0',
    chemistry:
      'M-8 -42H8V-38H-8ZM-5 -38V-27L-19 -6Q-21 -2 -16 -2H16Q21 -2 19 -6L5 -27V-38ZM-12 -17Q-4 -20 0 -17T12 -17M-6 -11H-3M2 -8H6M-2 -24H2',
    life: 'M0 0V-12M0 -12Q-25 -5 -19 -23Q-24 -33 -12 -33Q-10 -46 1 -42Q14 -44 14 -32Q26 -29 19 -19Q21 -8 0 -12ZM0 -10V-33M-12 -27L0 -18L11 -28M-6 -34L0 -26L6 -33M-8 -1Q0 -6 8 -1',
    earth:
      'M-27 -5L-14 -28L-9 -20L2 -40L14 -21L18 -26L28 -5ZM-18 -5L-9 -20M-7 -24L-1 -21L3 -25L8 -20L11 -26M8 -5L14 -21M-24 0H20',
    physics:
      'M-23 -22C-23 -35 23 -35 23 -22C23 -9 -23 -9 -23 -22ZM-12 -42C-1 -48 23 -8 12 -2C1 4 -23 -36 -12 -42ZM12 -42C1 -48 -23 -8 -12 -2C-1 4 23 -36 12 -42ZM-2 -22A2 2 0 1 0 2 -22A2 2 0 1 0 -2 -22',
  };
  function flag(color: string) {
    return `<g class="ka-flag" stroke="#fffdf2" stroke-width="5" stroke-linejoin="round"><path fill="${color}" d="M0 0C-6 -12 -21 -24 -21 -39A21 21 0 1 1 21 -39C21 -24 6 -12 0 0Z"/><circle cy="-39" r="7" fill="#fffdf2" stroke="none"/></g>`;
  }

  window.omniaAtlas = ({ fields, here, stops, visited = [], mini = false, era = 0 }) => {
    const arc = (a: Landmark, b: Landmark) => window.omniaTrail(a, b, fields, 610, true);
    const byKey = new Map(fields.map((f) => [f.key, f]));
    // Keep repeated visits in the reader's list. On the world sheet a connection
    // is one road, however many times the reader crosses it.
    const roads = new Set<string>();
    const itinerary: string[] = [];
    for (const [i, to] of stops.entries()) {
      const from = stops[i - 1];
      const a = byKey.get(from ?? ''),
        b = byKey.get(to);
      const key = [from, to].sort().join('.');
      if (!a || !b || a === b || roads.has(key)) continue;
      roads.add(key);
      itinerary.push(arc(a, b));
    }
    const route =
      itinerary.length && !era
        ? `<g fill="none" stroke-linecap="round"><path d="${itinerary.join(' ')}" stroke="#fffbef" stroke-width="${mini ? 14 : 7}"/><path class="ka-journey" d="${itinerary.join(' ')}" stroke="#a53b19" stroke-width="${mini ? 8 : 4}" stroke-dasharray="${mini ? '14 15' : '4 9'}"/></g>`
        : '';
    const active = fields.filter((f) => f.since >= era);
    const focus = byKey.get(here);
    const lines =
      mini || era
        ? ''
        : fields
            .map(
              (f) =>
                `<g class="ka-links${f.key === (here || 'physics') && !stops.length ? ' ka-origin' : ''}" data-from="${f.key}" stroke="${f.color}" fill="none" pointer-events="none">${f.related
                  .map((k) => {
                    const b = byKey.get(k);
                    if (!b) return '';
                    const road = arc(f, b);
                    return `<path d="${road}" stroke="#fffef6" stroke-width="6"/><path class="ka-thread" stroke-width="2.8" stroke-dasharray="7 5" d="${road}"/>`;
                  })
                  .join('')}</g>`,
            )
            .join('');
    const style =
      mini || era
        ? ''
        : `<style>${fields.map((f) => `.ka-world:has([data-field="${f.key}"]:is(:hover,:focus-visible)) [data-from="${f.key}"]`).join(',')}{opacity:1;--tracing:running}</style>`;
    const grid = mini
      ? ''
      : `<path fill="none" stroke="#466670" stroke-width="1.1" opacity=".17" stroke-dasharray="2 5" d="M0 145H1000M0 260H1000M0 410H1000M0 534H1000M158 0V610M315 0V610M514 0V610M630 0V610M808 0V610M943 0V610"/>`;
    const pins = active
      .map(({ key, name, x, y, color }) => {
        const stop = stops.indexOf(key);
        const marked = here === key;
        // The current pin takes precedence. An open ring stays clear of
        // the path number and encircles the field dot in a miniature.
        const seen = !era && !marked && visited.includes(key);
        const ring = seen
          ? `<g class="ka-visited" transform="${mini ? 'scale(2.3)' : 'translate(-34 -8)'}" fill="none"><circle r="9" stroke="#fffdf2" stroke-width="8"/><circle r="9" stroke="#076862" stroke-width="4.5"/></g>`
          : '';
        const point = `<g transform="translate(${x} ${y})">`;
        if (mini)
          return `${point}${ring}<circle fill="${stop >= 0 ? '#ac3915' : color}" r="${marked ? 18 : 10}" stroke="#fffdf1" stroke-width="5"/></g>`;
        const reach = Math.min(
          94,
          ...active.filter((f) => f.key !== key).map((f) => Math.hypot(f.x - x, f.y - y) / 2),
        );
        return `<a href="#map--${key}" class="ka-land" data-field="${key}" ${seen ? 'data-visited="true"' : ''} aria-label="${name}${marked ? ', your location' : seen ? ', previously visited' : ''}" ${marked ? 'aria-current="location"' : ''}>
     ${point}<ellipse class="ka-hit" rx="${reach}" ry="54" fill="transparent"/>
     <g class="ka-symbol" stroke-linejoin="round" stroke-linecap="round" stroke="${color}" stroke-width="2.45">
      <ellipse cy="1" rx="23" ry="3" opacity=".21" fill="${color}" stroke="none"/>
      ${marked ? flag('#af3719') : `<path d="${cuts[key] ?? ''}" stroke="#fffcf1" stroke-width="6" fill="#fffdf3"/><path d="${cuts[key] ?? ''}" fill="${key === 'physics' ? 'none' : '#fffdf2'}"/>`}
     </g>
     <text class="ka-name" y="33" text-anchor="middle" fill="#162937" stroke="#fffdf0" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${name}</text>
     ${ring}
     ${stop >= 0 && !era ? `<g transform="translate(32 -32)"><circle r="14" fill="#9b3b21" stroke="#fffcf1" stroke-width="2"/><text y="6" text-anchor="middle" fill="white" font-size="17" font-family="system-ui">${stop + 1}</text></g>` : ''}
     </g></a>`;
      })
      .join('');
    const pin =
      mini && focus
        ? `<g transform="translate(${focus.x} ${focus.y}) scale(1.2)"><circle r="31" fill="#ffce58" stroke="#4b270e" stroke-width="6"/>${flag('#b93819')}</g>`
        : '';
    return `<svg class="ka-world" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 610" ${mini ? 'aria-hidden="true"' : 'role="group" aria-label="Explore fields of knowledge"'}>
   <image href="${window.omniaRelief}" width="1000" height="610" opacity="${era ? '.47' : '1'}"/>
   ${style}${grid}${lines}${route}${pins}${pin}</svg>`;
  };
})();
