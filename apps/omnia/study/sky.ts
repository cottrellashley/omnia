// The lower strip of the teaching plate. One registered engraving per date.
// Positions and sizes are illustrative. Each layer adds a new example.
// The ancient and modern globes share one centre for comparison.
declare global {
  interface Window {
    omniaSky(id: string): string;
  }
}

(() => {
  const ivory = '#fff3ce';
  const gold = '#f3bf71';
  const round = (n: number) => Math.round(10 * n) / 10;
  const repeat = (n: number, line: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => line(i)).join('');
  const stroke = (d: string, ink: string, width: number, alpha = 1) =>
    `<path d="${d}" stroke="${ink}" stroke-width="${width}" opacity="${alpha}" fill="none"/>`;
  const disc = (x: number, y: number, r: number, color: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  const glow = (x: number, y: number, r: number, tone: string) => disc(x, y, r, `url(#sky-${tone})`);
  const radial = (name: string, colors: string[], light = '50%') =>
    `<radialGradient id="sky-${name}" fx="${light}" fy="${light}">${colors.map((c, i) => `<stop offset="${round((i / (colors.length - 1)) * 100)}%" stop-color="${c}"/>`).join('')}</radialGradient>`;
  const gleam = (x: number, y: number, r: number) =>
    `<g transform="translate(${x} ${y}) scale(${r})"><path fill="${ivory}" d="M0-1Q.03-.07.75 0Q.03.07 0 1Q-.03.07-.75 0Q-.03-.07 0-1"/>${disc(0, 0, 0.18, 'white')}</g>`;

  // A continuous field. Ribbon edges and dots are fixed in plate coordinates.
  function currents() {
    const line = (i: number) =>
      `M-35 ${465 + i} C105 ${565 - i} 205 ${372 + i} 317 ${462 + i} S476 ${580 - i} 609 ${485 + i / 2} S840 ${420 - i} 1035 ${511 + i}`;
    const lights = (i: number) => {
      const x = round(500 + 500 * Math.sin(i * 2.41 + i * i * 0.004));
      const y = round(472 + 64 * Math.cos(i * 1.65) + 13 * Math.sin(i * 0.73));
      return `M${x} ${y}h.1`;
    };
    return `<defs>
      <linearGradient id="sky-dusk" x2="0" y2="1">
       <stop stop-color="#15283d"/><stop offset=".42" stop-color="#1d3450"/>
       <stop offset=".76" stop-color="#101e36"/><stop offset="1" stop-color="#09152b"/>
      </linearGradient>
      ${radial('mist', ['#6e88b983', '#58529a51', '#23255200'])}
      ${radial('dust', ['#b2755370', '#95546734', '#7f416100'])}
      <clipPath id="sky-edge"><rect y="405" width="1000" height="205"/></clipPath>
    </defs>
    <g clip-path="url(#sky-edge)" stroke-linecap="round">
      <rect y="405" width="1000" height="205" fill="url(#sky-dusk)"/>
      <g transform="translate(0 473) scale(1 .46)">
        ${glow(177, 0, 190, 'mist')}${glow(515, 92, 129, 'dust')}${glow(719, -37, 240, 'mist')}${glow(977, 20, 158, 'dust')}
      </g>
      ${stroke(line(8), '#92afba', 34, 0.08)}
      ${stroke(line(-9), '#d89b75', 15, 0.11)}
      ${stroke(
        repeat(25, (i) => line(2 * i - 23)),
        '#a3c5dc',
        0.62,
        0.31,
      )}
      ${stroke(
        repeat(6, (i) => line(-8 + i * 3)),
        gold,
        0.8,
        0.65,
      )}
      ${stroke(
        repeat(
          7,
          (i) =>
            `M-12 ${535 + i * 5}C195 ${345 + i * 2} 235 ${617 - i * 5} 458 ${514 - i * 2}S864 ${395 + i * 7} 1032 ${554 - i * 5}`,
        ),
        '#83a9cc',
        0.74,
        0.42,
      )}
      ${stroke(repeat(234, lights), '#abd9ec', 1.45, 0.82)}
      ${stroke(
        repeat(69, (i) => lights(237 + i)),
        gold,
        2.1,
      )}
      ${stroke(
        repeat(32, (i) => lights(310 + i)),
        ivory,
        2.7,
      )}
    </g>`;
  }

  // A schematic helium-4 atom. The two loops count electrons and do
  // not represent measured trajectories or the shape of an orbital.
  function atoms() {
    const orbit = (angle: number) =>
      `<g transform="rotate(${angle})">
        <ellipse rx="68" ry="22" fill="none" stroke="#d6f6ff" stroke-width="1.8"/>
        <ellipse rx="72" ry="26" fill="none" stroke="${gold}" stroke-width=".8" stroke-dasharray="1 4"/>
        ${glow(54, -13.4, 19, 'halo')}${disc(54, -13.4, 5, ivory)}${disc(53, -14.4, 3, 'white')}
       </g>`;
    return `<defs>
      ${radial('halo', ['#fffcdd', '#ffd57a74', '#fcb32c00'])}
      ${radial('proton', ['#fff5c8', '#ef9254', '#a03927'], '27%')}
      ${radial('neutron', ['#f9f8e6', '#9ac6d6', '#3f6589'], '27%')}
    </defs>
    <g transform="translate(130 483)">
      ${glow(0, 0, 51, 'halo')}
      ${orbit(-34)}${orbit(41)}
      ${glow(-5, -7, 8, 'neutron')}${glow(6, -4, 8, 'proton')}${glow(-6, 5, 8, 'proton')}${glow(5, 7, 8, 'neutron')}
    </g>`;
  }

  function stars() {
    // Two foreshortened spiral arms, broken up into stipple and strands.
    const strand = (band: number, points: boolean) =>
      repeat(56, (i) => {
        const t = i / 55;
        const angle = 4.9 * t + band * 0.083 + (points ? Math.sin(i * band) * 0.19 : 0);
        const r = 7 + 111 * t + (points ? Math.sin(i * 2.7 + band) * 6 : 0);
        const x = round(r * Math.cos(angle)),
          y = round(r * 0.54 * Math.sin(angle));
        return points ? `M${x} ${y}h.1` : `${i ? 'L' : 'M'}${x} ${y}`;
      });
    const arm = `${stroke(
      repeat(6, (i) => strand(i, false)),
      '#bedaf2',
      0.82,
      0.47,
    )}
      ${stroke(
        repeat(5, (i) => strand(i + 2, true)),
        '#bfe2ff',
        1.7,
        0.92,
      )}
      ${stroke(strand(1, true), gold, 2.3)}
      ${stroke(strand(4, true), ivory, 2.6)}`;
    return `<defs>
      ${radial('cloud', ['#f9d38d', '#e8afa0ad', '#8799f082', '#7196bd00'])}
      ${radial('fire', ['#fffdec', '#ffe6a5b5', '#ffc15d45', '#ffc15d00'])}
    </defs>
    <g transform="translate(400 493) rotate(-23)" stroke-linecap="round">
      <g transform="scale(1 .47)">${glow(0, 0, 115, 'cloud')}</g>
      ${arm}<g transform="rotate(180)">${arm}</g>
      ${glow(0, 0, 36, 'fire')}${gleam(0, 0, 25)}
    </g>
    ${glow(557, 468, 47, 'fire')}${gleam(557, 468, 29)}
    ${gleam(492, 493, 9)}${gleam(610, 488, 12)}${gleam(620, 532, 7)}
    ${gleam(255, 504, 14)}${gleam(303, 454, 8)}${gleam(53, 525, 8)}`;
  }

  // The gold loop crosses both drawings at the same coordinates.
  const nearOrbit = stroke('M-52 49Q4 40 62 22', gold, 1.25);
  function earth() {
    // An illustration of accretion, without a claim about a particular impact.
    const cracks = `M-62-19l14 2 6-8 7-2 4-14 12-4 7-20M-42-25l12 11-3 10 9 11-10 6 3 7-6 12 11 13-3 12
      M-61 9l12 5 16-1M-30-14l13-3 6-10 9-6 4-13-8-8M-18-17l9 8-3 15-12 1M-12 6l10 9-1 13 15 8 3 13-5 13
      M-2-33l17 7 12-12 10 2 6-12M15-26l5 12-7 11 1 9-16 9M-9-9l10 3 4-4 8 7
      M20-14l14 4 10-12 17 5M34-10l-3 13 12 6 5 15 11-1M14 6l11 6 7-1-1-8M25 12l4 17-10 2-7 5
      M15 49l22-3 1-10 7-4 3-8M-3 28l-13 2-10 15M-37 32l-15-3`;
    const fragments = repeat(17, (i) => {
      const angle = i * 2.4;
      const x = round(104 * Math.cos(angle) + 8 * Math.sin(i * 8));
      const y = round(34 * Math.sin(angle) - x * 0.19);
      if (Math.abs(x) < 69) return '';
      const r = round(2.6 + 1.8 * Math.sin(i * 3.8));
      return `<g transform="translate(${x} ${y}) scale(${r})"><path d="M-1-.5L-.3-1 .7-.6 1 .3 .2 1-.8.6Z" fill="#87524a" stroke="${gold}" stroke-width=".25"/><path d="M-1-.5L-.3-1 .7-.6-.2-.1Z" fill="${ivory}"/></g>`;
    });
    return `<defs>
      ${radial('luna', ['#fff8da', '#b3ada0', '#26344b'], '24%')}
      ${radial('ember', ['#fff3a4', '#f98732', '#932f22', '#3e1823', '#20192b'], '23%')}
      ${radial('corona', ['#ffca42', '#ff952c', '#ee6d1d90', '#d53c0800'])}
      ${radial('rim', ['#ffb51400', '#ffb51400', '#ffb51400', '#ffb51400', '#ffb51400', '#ffa35088'])}
      <clipPath id="sky-rock">${disc(0, 0, 63, 'white')}</clipPath>
    </defs>
    <g transform="translate(820 491)">
      <g transform="rotate(-13)">
        <ellipse rx="154" ry="39" fill="none" stroke="${gold}" stroke-width="1.3"/>
        <ellipse rx="162" ry="44" fill="none" stroke="${ivory}" stroke-dasharray="2 5" opacity=".6"/>
      </g>
      ${glow(0, 0, 88, 'corona')}${glow(0, 0, 64, 'ember')}
      <g clip-path="url(#sky-rock)" stroke-linejoin="round">
        ${stroke(cracks, '#fc5821', 7, 0.32)}
        ${stroke(cracks, '#ff9517', 3, 0.66)}
        ${stroke(cracks, '#ffe282', 1.24)}
        ${stroke(
          repeat(112, (i) => `M${round(57 * Math.sin(i * 1.718))} ${round(55 * Math.cos(i * 3.8))}l1-.7`),
          ivory,
          1,
          0.62,
        )}
        ${glow(-2, -29, 22, 'corona')}${glow(23, 15, 13, 'corona')}${glow(-40, 4, 18, 'corona')}
        ${glow(0, 0, 63, 'rim')}
      </g>
      ${stroke('M-63 3A63 63 0 0 1 35-52', ivory, 2)}
      ${fragments}${nearOrbit}
      <g transform="translate(128 -49)">
        ${glow(0, 0, 16, 'luna')}
        ${stroke('M-10 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0M-2-8a2 2 0 1 1 4 0M1 5a3 3 0 1 1 6 0', '#52515c', 1.5, 0.65)}
      </g>
    </g>`;
  }

  function today() {
    // A curved seam leaves part of the earlier illustration visible.
    const seam = 'M-12-63Q-62-9-23 62';
    // Coastlines sketched on a globe centred on the eastern Atlantic.
    const continents = `M-19-24l9-2 6 5 7-1 6 3 9 1 3 7 6 7 7-2-4 7-6 5-1 8-4 4 1 5-4 7-3 1-4 7-6 1-3-11-4-7 1-9-6-5-1-6-7-2-9 1-6-7 1-8 6-6Z
      M29 16l1 7-5 8-1-6 1-6Z
      M-18-29l1-6 8-1 3-4-3-2 5-1 2 3 4-4 5 2 3-2-3-3 4-3 4-5 7-1 2 3-8 4-2 6 4-1 1-5 5-1 1 4 4-2-2-4 5-2 6 3 3-1 10 6 13 23-5 16-3 5-4-12-6-4-5 1-6-4-6 1 5 6 5-1-3 6-8 4-8-13-1-5-9-1-2-3 7-3-4-3-6 3-4-2 2 5-3 1-4-6-4-2 2 4 3 3-2 2-6-8-4 1-2 5Z
      M-15-41l-3-2 3-3-1-4 4 3 1 6Z M-21-44l3-1-1 4-3 1Z
      M-49-39l-12 12 2 11 4-4-1-7 5-6 7-3 4-5Z
      M-44-50l14-10 14-1-6 6-5 1-8 6Z M-59-4l3-2 6 3 2 4 7 4-4 10-6 7-1 8-6-10Z`;
    const grid = repeat(5, (i) => {
      const angle = ((i - 2) * Math.PI) / 6;
      const z = round(63 * Math.sin(angle)),
        extent = round(63 * Math.cos(angle));
      return `M${-extent} ${z}h${extent * 2}M0 -63C${round(z * 1.33)} -59 ${round(z * 1.33)} 59 0 63`;
    });
    return `<defs>
      ${radial('air', ['#9bf4ff', '#6ec2ff', '#6ec5ff00'])}
      ${radial('ocean', ['#97dadc', '#377ca0', '#164666'], '21%')}
      ${radial('land', ['#e9d7a3', '#adbd85', '#638c78'], '28%')}
      ${radial('shadow', ['#10223b00', '#14233b10', '#06162b68', '#030f27ed'], '25%')}
      <clipPath id="sky-modern"><path d="${seam}L-15 86H85V-88H3Z"/></clipPath>
      <clipPath id="sky-globe">${disc(0, 0, 63, 'white')}</clipPath>
    </defs>
    <g transform="translate(820 491)" clip-path="url(#sky-modern)">
      ${glow(0, 0, 78, 'air')}${glow(0, 0, 64, 'ocean')}
      <g clip-path="url(#sky-globe)" transform="rotate(14)">
        <path d="${continents}" fill="url(#sky-land)" stroke="#fce3b1" stroke-width=".85"/>
        ${stroke(grid, ivory, 0.75, 0.54)}
        ${stroke('M-54-32q17 7 34 1m-35 6q8 4 16 2M-51 18q8 6 28 2t26 3m-46 1q9 4 22 1M-32 45q23-4 41-2t35-8M21 9q12-6 23-4t21-4', '#fffbee', 2.5, 0.55)}
        ${glow(0, 0, 64, 'shadow')}
      </g>
      ${stroke('M-63 3A63 63 0 0 1 35-52', ivory, 2)}
      <g clip-path="url(#sky-globe)">${stroke(seam, ivory, 4)}</g>${nearOrbit}
    </g>`;
  }

  const drawings = new Map([
    ['bang', currents],
    ['atoms', atoms],
    ['stars', stars],
    ['earth', earth],
    ['today', today],
  ]);
  let instance = 0;
  window.omniaSky = (id) => (drawings.get(id)?.() ?? '').replaceAll('sky-', `sky-${++instance}-`);
})();
