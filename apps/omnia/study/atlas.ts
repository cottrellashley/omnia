// A field is always in the same place. Only its level of detail changes.
// The local plate is printed from oldest to newest, in fixed registration.
type Landmark = { x: number; y: number; color: string };
type AtlasField = Landmark & { key: string; name: string; related: string[]; since: number };
interface AtlasOptions {
  fields: AtlasField[];
  here: string;
  stops: string[];
  visited?: string[];
  mini?: boolean;
  sheets: { id: string }[];
}
declare global {
  interface Window {
    omniaAtlas: (options: AtlasOptions) => string;
  }
}

(() => {
  // The two profiles share an edge with one vase. Perception is illustrated by
  // a change of figure and ground, not by a physical date for the discipline.
  function perception() {
    const face = `<path d="M-9 -39 Q-21 -33 -18 -21 T-11 -10 L-7 -3 Q-6 0 -13 0 L-12 6 -14 8 -13 12 Q-10 18 -17 19 Q-26 17 -20 30 L-7 38 H-43 V-39Z" fill="#394259"/>
      <path d="M-24 -15 Q-19 -18 -17 -14 M-24 -11 L-18 -10 M-17 6 L-12 6 M-36 -36 Q-24 -31 -28 -15 M-41 -33 Q-30 -27 -33 -17 M-37 17 L-24 25" stroke="#deb17c" stroke-width="1.2" fill="none"/>`;
    return `<g transform="translate(470 322)" stroke-linejoin="round">
      <path d="M-45 -41H45V40H-45Z" fill="#ffeabe" stroke="#573933" stroke-width="2"/>
      ${face}<g transform="scale(-1 1)">${face}</g>
      <path d="M-18 -38H18M-13 -34H13M-17 26H17M-22 34H22" fill="none" stroke="#b47246" stroke-width="2"/>
    </g>`;
  }
  function impressions(sheets: AtlasOptions['sheets']) {
    return sheets
      .map(({ id }, i) => {
        const art =
          window.omniaSky(id) +
          window.omniaBiosphere(id) +
          window.omniaCulture(id) +
          (id === 'people' ? perception() : '');
        return `<g data-since="${i}" data-impression="${id}" aria-hidden="true" pointer-events="none">${art}</g>`;
      })
      .reverse()
      .join('');
  }
  function flag(color: string) {
    return `<g class="ka-flag" stroke="#fffdf2" stroke-width="5" stroke-linejoin="round"><path fill="${color}" d="M0 0C-6 -12 -21 -24 -21 -39A21 21 0 1 1 21 -39C21 -24 6 -12 0 0Z"/><circle cy="-39" r="7" fill="#fffdf2" stroke="none"/></g>`;
  }

  window.omniaAtlas = ({ sheets, fields, here, stops, visited = [], mini = false }) => {
    const arc = (a: Landmark, b: Landmark) => window.omniaTrail(a, b, fields, 610, true);
    const byKey = new Map(fields.map((f) => [f.key, f]));
    // Keep repeated visits in the reader's list. On the world sheet a connection
    // is one road, however many times the reader crosses it.
    const roads = new Set<string>();
    const itinerary: string[] = [];
    const layer = (a: AtlasField, b: AtlasField) => Math.min(a.since, b.since);
    for (const [i, to] of stops.entries()) {
      const from = stops[i - 1];
      const a = byKey.get(from ?? ''),
        b = byKey.get(to);
      const key = [from, to].sort().join('.');
      if (!a || !b || a === b || roads.has(key)) continue;
      roads.add(key);
      const road = arc(a, b);
      itinerary.push(
        `<g data-since="${layer(a, b)}"><path d="${road}" stroke="#fffbef" stroke-width="${mini ? 14 : 7}"/><path class="ka-journey" d="${road}" stroke="#a53b19" stroke-width="${mini ? 8 : 4}" stroke-dasharray="${mini ? '14 15' : '4 9'}"/></g>`,
      );
    }
    const route = `<g fill="none" stroke-linecap="round" pointer-events="none">${itinerary.join('')}</g>`;
    const lines = mini
      ? ''
      : fields
          .map(
            (f) =>
              `<g class="ka-links" data-from="${f.key}" stroke="${f.color}" fill="none" pointer-events="none">${f.related
                .map((k) => {
                  const b = byKey.get(k);
                  if (!b) return '';
                  const road = arc(f, b);
                  return `<g data-since="${layer(f, b)}"><path d="${road}" stroke="#fffef6" stroke-width="6"/><path class="ka-thread" stroke-width="2.8" stroke-dasharray="7 5" d="${road}"/></g>`;
                })
                .join('')}</g>`,
          )
          .join('');
    const style = mini
      ? ''
      : `<style>${fields.map((f) => `.ka-world:has([data-field="${f.key}"]:is(:hover,:focus-visible)) [data-from="${f.key}"]`).join(',')}{opacity:1}</style>`;
    const grid = `<g stroke="#b19b6d" fill="none" opacity=".32" stroke-width=".85">
     <path d="M0 121H1000M0 247H1000M0 405H1000"/>
     <path stroke-dasharray="2 7" d="M125 0V405M250 0V405M375 0V405M500 0V405M625 0V405M750 0V405M875 0V405"/>
    </g>`;
    const pins = fields
      .map(({ key, name, x, y, since }) => {
        const stop = stops.indexOf(key);
        const marked = here === key;
        const seen = !marked && visited.includes(key);
        const dark = y > 450;
        const ink = dark ? '#fff2cb' : '#182f34';
        const ground = dark ? '#142339' : '#fff8e6';
        const reach = y <= 108 ? 90 : y <= 232 ? 143 : y <= 388 ? 110 : 132;
        const height = y <= 232 ? 112 : 148;
        const tag = marked
          ? flag('#b83818')
          : seen
            ? '<circle class="ka-visited" r="12" stroke="#fffdf2" stroke-width="9" fill="none"/><circle r="12" stroke="#076862" stroke-width="5" fill="none"/>'
            : '';
        const marker = `<g transform="translate(${x} ${y - (marked ? 25 : 40)}) scale(${mini ? 1.6 : 0.82})">${tag}
        ${stop < 0 ? '' : `<g transform="translate(${seen || marked ? 35 : 0} -6)"><circle r="20" fill="#9b3b21" stroke="#fffcf1" stroke-width="3"/><text y="8" text-anchor="middle" fill="white" font-size="23" font-family="system-ui">${stop + 1}</text></g>`}</g>`;
        if (mini) return marker;
        return `<a href="#map--${key}" class="ka-land" data-since="${since}" data-field="${key}" ${seen ? 'data-visited="true"' : ''} aria-label="${name}${marked ? ', your location' : seen ? ', previously visited' : ''}" ${marked ? 'aria-current="location"' : ''}>
          <rect class="ka-hit" x="${x - reach}" y="${y + 10 - height}" width="${reach * 2}" height="${height}" fill="transparent"/>
          <text class="ka-name" x="${x}" y="${y}" text-anchor="middle" fill="${ink}" stroke="${ground}" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${name}</text>${marker}
        </a>`;
      })
      .join('');
    const fauna = mini
      ? ''
      : '<a href="#map--life" data-since="3" aria-label="Dinosaurs · open Life" class="ka-fauna"><rect class="ka-hit" x="580" y="251" width="175" height="145" fill="transparent"/></a>';
    return `<svg class="ka-world" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 610" ${mini ? 'aria-hidden="true"' : 'role="group" aria-label="Explore fields of knowledge"'}>
    <rect width="1000" height="610" fill="#fcf6e4"/>${style}${window.omniaGround()}${grid}${impressions(sheets)}${lines}${route}${pins}${fauna}</svg>`;
  };
})();
