// Illustrated examples for the time sheets. Each etching stands on its own at rest.
declare global {
  interface Window {
    omniaEra(id: string): string;
  }
}

(() => {
  const ink = '#263c41',
    paper = '#fff5d7',
    gold = '#efb754',
    rust = '#a04c30';
  const repeat = (count: number, draw: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => draw(i)).join('');
  const round = (n: number) => Math.round(n * 10) / 10;
  const path = (d: string, fill = 'none', stroke = ink, width = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const oval = (x: number, y: number, rx: number, ry: number, fill: string, stroke = 'none', w = 1) =>
    `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const dot = (x: number, y: number, r: number, fill = ink, stroke = 'none', w = 1) =>
    oval(x, y, r, r, fill, stroke, w);
  const put = (x: number, y: number, art: string, scale = 1, angle = 0) =>
    `<g transform="translate(${round(x)} ${round(y)}) rotate(${round(angle)}) scale(${round(scale)})">${art}</g>`;
  const fade = (art: string, alpha: number) => `<g opacity="${alpha}">${art}</g>`;
  const move = (art: string, shift: string, speed: number, delay = 0, animation = 'shift', pivot = '0 0') =>
    `<g class="etch-${animation}" style="--etch-to:${shift};transform-origin:${pivot};animation-duration:${speed}s;animation-delay:-${delay}s">${art}</g>`;
  const gradient = (id: string, colors: string[], focus = '50% 50%') => {
    const [x, y] = focus.split(' ');
    return `<radialGradient id="etch-${id}" fx="${x}" fy="${y}">${colors
      .map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`)
      .join('')}</radialGradient>`;
  };
  const paint = (id: string) => `url(#etch-${id})`;
  const crop = (id: string, shape: string, art: string) =>
    `<clipPath id="etch-${id}">${shape}</clipPath><g clip-path="${paint(id)}">${art}</g>`;
  const wash = (art: string) => `<g mask="${paint('vignette')}">${art}</g>`;
  const ground = (color: string) => `<rect width="380" height="240" fill="${color}"/>`;
  const hatch = paint('hatch');

  // Stable speckling and hatching, including when the reader rewinds.
  let seed = 0;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const marks = (count: number, mark: (i: number) => string, color = ink, width = 0.65) =>
    path(repeat(count, mark), 'none', color, width);
  const grain = (count: number, w: number, h: number, color = ink, size = 1) =>
    marks(count, () => `M${round(rand() * w)} ${round(rand() * h)}l${round(rand() * size)} -.2`, color, size);
  const rays = (n: number, r: number, length: number, color: string, w: number) =>
    marks(
      n,
      (i) => {
        const a = (Math.PI * 2 * i) / n,
          start = r + rand() * 4,
          end = start + length * (0.2 + 0.8 * rand());
        return `M${round(start * Math.cos(a))} ${round(start * Math.sin(a))}L${round(end * Math.cos(a))} ${round(end * Math.sin(a))}`;
      },
      color,
      w,
    );

  // Hot matter extends through the entire field. There is no blast centre.
  function bang() {
    const currents = repeat(7, (i) => {
      const y = 9 + 40 * i;
      const wave = Math.round(35 + rand() * 34);
      const sweep = (j: number) =>
        `M-50 ${y + j}q42 -${wave} 99 -24t92 -4q45 -${wave - 13} 98 -1t94 -3t112 -18`;
      const hue = i % 2 === 0 ? '#9d442c' : paper;
      return move(
        fade(path(sweep(0), 'none', hue, 15) + marks(9, (j) => sweep(j * 2 + 10), hue), 0.44),
        i % 2 ? 'translate(24px,-7px)' : 'translate(-27px,8px)',
        3 + i * 0.2,
        i * 0.67,
      );
    });
    const plasma = repeat(4, (i) =>
      move(
        repeat(28, () => {
          const x = rand() * 380,
            y = rand() * 240,
            r = rand() * 3 + 1;
          const color = rand() > 0.52 ? rust : paper;
          return (
            dot(x, y, r * 2.4, paint('halo')) +
            dot(x, y, r, color, rust, 0.6) +
            dot(x - r * 0.3, y - r * 0.35, r * 0.3, paper)
          );
        }),
        `translate(${i % 2 ? 17 : -20}px,${i < 2 ? 24 : -18}px)`,
        2 + i * 0.39,
        i,
      ),
    );
    // Light repeatedly changing direction.
    const paths = marks(
      6,
      (i) =>
        `M0 ${i * 45 + 15}` +
        repeat(17, (j) => `l${round(rand() * 32 + 9)} ${round((rand() * 27 + 9) * (j % 2 ? 1 : -1))}`),
      paper,
      1.8,
    );
    return (
      gradient('fire', ['#fff5a0', '#ffd16c', '#e5883e', '#b14328'], '35% 39%') +
      wash(
        ground(paint('fire')) +
          currents +
          fade(grain(550, 380, 240, paper, 1.3), 0.7) +
          plasma +
          move(paths, 'none', 2, 0, 'scatter'),
      )
    );
  }

  function atoms() {
    // One nucleus per neutral hydrogen atom. Stipple represents a diffuse 1s cloud.
    const cloud = () => {
      const specks = marks(
        1050,
        () => {
          const a = rand() * Math.PI * 2,
            r = -11 * Math.log((1 - rand()) * (1 - rand()) * (1 - rand()));
          return `M${round(Math.cos(a) * r)} ${round(Math.sin(a) * r)}l.4 -.3`;
        },
        '#174659',
        1.2,
      );
      return (
        dot(0, 0, 105, paint('mist')) +
        fade(specks, 0.75) +
        dot(0, 0, 9, paint('proton'), ink, 1.2) +
        dot(-3, -3, 2, paper)
      );
    };
    const photon = path('M0 0q6 -13 12 0t12 0t12 0t12 0t12 0t12 0t12 0', 'none', '#c4771e', 1.9);
    return (
      gradient('mist', ['#2c6d80', '#69aabc', '#bcd8d7', '#d9e3cc00']) +
      gradient('proton', ['#ffde85', '#db7244', '#842c25'], '26% 20%') +
      wash(
        ground('#eae5cb') +
          fade(grain(730, 380, 240, '#5c767a'), 0.46) +
          put(62, 148, move(cloud(), 'translate(28px,-18px)', 4), 0.51) +
          put(300, 77, move(cloud(), 'translate(-20px,16px)', 5, 2), 0.57) +
          put(279, 189, move(cloud(), 'translate(21px,-14px)', 4.4, 3), 0.31),
      ) +
      put(179, 108, move(cloud(), 'translate(6px,10px)', 4.3, 1)) +
      put(49, 86, move(photon, 'translate(221px,0)', 3.4, 1.9, 'pass'), 1, -14) +
      put(51, 207, move(photon, 'translate(235px,0)', 3.5, 0.4, 'pass'), 1, -12)
    );
  }

  function stars() {
    const sky = repeat(3, (i) =>
      move(
        repeat(48, () => {
          const x = rand() * 380,
            y = rand() * 240,
            r = 0.3 + rand() ** 4 * 1.4;
          return dot(x, y, r, i === 1 ? gold : paper);
        }),
        'none',
        2 + i * 0.5,
        i * 1.6,
        'light',
      ),
    );
    const light = (x: number, y: number, s: number, t: number) =>
      put(
        x,
        y,
        dot(0, 0, 65, paint('halo')) +
          move(
            rays(68, 10, 27, '#e6f6eb', 0.65) +
              path('M0 -54L3 -4 44 0 3 3 0 55 -3 4 -50 0 -3 -3Z', paper, 'none'),
            'scale(1.22)',
            1.8,
            t,
            'light',
          ) +
          dot(0, 0, 10, '#f6ffff', paper, 1.7),
        s,
      );
    const filaments = repeat(4, (i) =>
      fade(
        put(
          -40,
          185 + i * 12,
          marks(
            13,
            (j) =>
              `M0 ${2 * j}q43 -${round(rand() * 44)} 80 -30t80 -24q48 -${round(rand() * 60)} 78 -22t80 -30q40 -24 113 -10`,
            i % 2 ? '#8fd3c7' : '#e29e51',
            1,
          ),
          1,
          -6,
        ),
        0.38,
      ),
    );
    return (
      gradient('night', ['#47838a', '#214b61', '#102b43']) +
      wash(
        ground(paint('night')) +
          filaments +
          fade(grain(1300, 380, 240, paper, 0.75), 0.62) +
          sky +
          light(175, 116, 1.35, 2) +
          light(253, 85, 0.66, 0.4) +
          light(105, 163, 0.44, 1.5) +
          light(278, 154, 0.35, 1.2) +
          light(99, 77, 0.27, 1.5),
      )
    );
  }

  function earth() {
    // Islands of cooling rock edged by molten seams.
    const crust = repeat(66, (i) => {
      const seam = repeat(13, (j) => {
        const angle = (Math.PI * 2 * j) / 13;
        const r = 5 + rand() * 20;
        return `${j === 0 ? 'M' : 'L'}${round(r * Math.cos(angle))} ${round(r * Math.sin(angle))}`;
      });
      return put(
        (i % 9) * 23 - 105 + rand() * 9,
        Math.floor(i / 9) * 27 - 89 + rand() * 12,
        path(`${seam}Z`, i % 2 ? '#784130' : '#aa3c22', '#ffb032', 1.3) +
          path('M-4 -4L-7 1 -1 3 2 6 5 8', 'none', '#ff7c2d', 1.1),
      );
    });
    const vapour = marks(6, (i) => `M-110 ${i * 32 - 98}q37 40 75 24t53 -4t98 -10`, paper, 1.35);
    const globe = put(
      206,
      126,
      dot(0, 0, 112, paint('halo')) +
        dot(0, 0, 83, paint('ember'), ink, 1.4) +
        crop(
          'globe',
          dot(0, 0, 82),
          put(
            0,
            0,
            move(
              fade(crust, 0.77) + fade(put(-77, -83, grain(690, 159, 170, gold, 1.5)), 0.85),
              'translate(14px,0)',
              7,
            ),
            1,
            -19,
          ) +
            move(fade(vapour, 0.45), 'translate(-12px,0)', 4) +
            dot(0, 0, 82, paint('shade')) +
            path('M-9 -84Q103 -22 5 85H91V-90Z', hatch, 'none') +
            marks(14, (i) => `M-86 ${i * 2 - 42} Q-68 ${126 - i * 2} 56 ${84 - i * 2}`, ink, 0.72),
        ) +
        path('M-73 34A81 81 0 0 1 -5 -81', 'none', paper, 2.4) +
        dot(0, 0, 87, 'none', rust, 0.75),
      1,
      13,
    );
    const particles = repeat(20, (i) =>
      put(
        26 + rand() * 310,
        50 + rand() * 170,
        move(
          path('M-3 -2L1 -4 5 0 2 3 -3 2Z', '#8d5c43', ink, 0.9),
          'translate(30px,-12px) rotate(95deg)',
          4 + (i % 3),
          i * 0.8,
        ),
        0.28 + rand() * 0.85,
      ),
    );
    return (
      gradient('ember', ['#fff6b1', '#ffab40', '#df6230']) +
      gradient('shade', ['#fdb94600', '#f6a24816', '#452137b8', '#222d3e'], '13% 23%') +
      wash(
        ground('#b7cccb') +
          grain(370, 380, 240, '#73898d') +
          put(
            57,
            68,
            move(rays(128, 24, 61, '#b97432', 0.63), 'rotate(15deg)', 6) +
              dot(0, 0, 23, paper, rust) +
              dot(0, 0, 26, 'none', gold),
          ) +
          fade(
            put(
              190,
              121,
              repeat(13, (i) => oval(0, 0, 209 - i * 2, 48 - i * 2, 'none', ink, 0.5)),
              1,
              -15,
            ),
            0.57,
          ) +
          particles,
      ) +
      globe
    );
  }

  function cells() {
    const membrane = 'M41 -28C20 -53 -44 -47 -56 -13C-79 52 24 60 41 26Q58 -1 41 -28Z';
    const microbe = (id: string) => {
      const coils = repeat(
        10,
        (i) => `l${round(rand() * 16 - 2)} ${round(rand() * 32 - 16)}q-14 14 -6 ${i % 2 ? 5 : -10}`,
      );
      return (
        path(membrane, paint('cell'), ink, 1.6) +
        put(-0.5, 0, path(membrane, 'none', '#e8f4ca', 1.8), 0.9) +
        crop(
          id,
          path(membrane, ink),
          put(-60, -50, fade(grain(280, 122, 105, '#0c6763', 1.5), 0.74)) +
            repeat(13, () =>
              dot(rand() * 78 - 41, rand() * 52 - 26, rand() * 3 + 1.5, '#f0bc61', '#416755', 0.8),
            ) +
            path(`M-33 8${coils}`, 'none', ink, 1.1) +
            marks(11, (i) => `M-58 ${i + 5}Q-33 ${i * 2 + 42} 44 ${i * 2 + 16}`, ink, 0.56),
        )
      );
    };
    const pair =
      move(microbe('left'), 'translate(-25px,7px) rotate(-9deg)', 6, 1.35, 'divide') +
      put(
        90,
        0,
        move(put(0, 0, microbe('right'), 1, 180), 'translate(24px,-8px) rotate(8deg)', 6, 1.35, 'divide'),
      );
    return (
      gradient('cell', ['#ecf3af', '#9dcab0', '#2d8279'], '40% 30%') +
      wash(
        ground('#c7deda') +
          fade(grain(660, 380, 240, '#598880'), 0.8) +
          move(
            repeat(27, () => {
              const r = rand() * 5 + 1;
              return dot(rand() * 380, rand() * 240, r, '#eef3ce', '#6e9c98', 0.8);
            }),
            'translate(15px,-14px)',
            4,
          ) +
          put(85, 66, move(microbe('small'), 'translate(-18px,22px) rotate(-17deg)', 3), 0.46, 33) +
          put(287, 180, move(microbe('tiny'), 'translate(16px,-13px) rotate(17deg)', 4), 0.55, 9),
      ) +
      put(144, 139, pair, 1.1, -24)
    );
  }

  function animals() {
    // Branching fronds anchored in sediment, with a quilted oval form on the sea floor.
    const frond = (x: number, y: number, s: number, angle: number, base: string, edge: string) => {
      const branches = repeat(34, (i) => {
        const height = Math.floor(i / 2) * 6;
        const w = round(27 * Math.sin(((height + 6) / 108) * Math.PI) ** 0.7);
        const side = i % 2 ? 1 : -1;
        return (
          `<g transform="translate(0 ${-21 - i * 3}) scale(${side} 1)">` +
          path(`M0 0Q${w + 3} -11 ${w} -23Q${round(w * 0.5)} -20 0 -8Z`, i % 2 ? base : edge, ink, 0.86) +
          marks(6, (j) => `M${round((j * w) / 6)} ${round(-2 - j * 2.4)}l2 -6`, i % 2 ? ink : paper, 0.67) +
          '</g>'
        );
      });
      return put(
        x,
        y,
        oval(0, 2, 18, 5, '#886f5680') +
          oval(0, 0, 13, 4, edge, ink) +
          put(
            0,
            0,
            move(
              path('M-2 0Q1 -28 -1 -119L3 -92 2 1Z', paper, ink) +
                branches +
                path('M0 -1V-122', 'none', paper, 1.1),
              'skewX(6deg)',
              2.7 + s,
              angle ** 2 % 4,
            ),
            1,
            angle,
          ),
        s,
      );
    };
    const quilt =
      oval(0, 1, 54, 27, '#9f5734', ink, 1.3) +
      repeat(29, (i) => {
        const x = i * 3.6 - 50;
        const h = Math.sqrt(1 - (x / 54) ** 2);
        const y = round(h * 24);
        return path(
          `M${x} -2q-12 ${-y} 1 ${-y}l3 0q-10 2 -1 ${y}Z M${x + 1} -2q-10 ${y} 1 ${y}h3q-10 0 -1 ${-y}Z`,
          '#e3a35f',
          ink,
          0.78,
        );
      }) +
      path('M-51 -2H49', 'none', paper, 1.6);
    return (
      gradient('sea', ['#edeccf', '#aed4c8', '#659ca9'], '40% 5%') +
      wash(
        ground(paint('sea')) +
          fade(
            move(
              marks(17, (i) => `M${22 * i} 0l-84 158`, paper, 7),
              'translate(21px,0)',
              5,
            ),
            0.21,
          ) +
          fade(
            frond(87, 163, 0.7, -12, '#8fb19a', '#68978a') +
              frond(245, 163, 0.8, 12, '#72a391', '#5c9a89') +
              frond(307, 170, 0.5, 23, '#8fb19a', '#6d9277'),
            0.61,
          ) +
          move(grain(170, 380, 186, paper, 1.35), 'translate(20px,5px)', 4) +
          path('M0 154q65 -19 131 2t123 2t126 -5v90H0Z', '#cfb480', '#4d706d') +
          put(0, 154, grain(760, 380, 82, '#806448', 0.96)) +
          marks(36, () => `M${round(rand() * 355)} ${round(rand() * 66 + 157)}q10 -3 29 -1`, '#7d684e') +
          frond(112, 187, 0.76, -19, '#7ebbac', '#a9ccb0') +
          frond(205, 175, 0.83, 22, '#b7774c', '#efba71') +
          frond(154, 183, 1.12, -4, '#478d84', '#aed0ac') +
          put(246, 192, quilt, 0.99, -9),
      )
    );
  }

  const sun = (x: number, y: number, r: number) =>
    put(
      x,
      y,
      fade(rays(120, r + 4, r * 1.6, '#b48f58', 0.66), 0.74) +
        dot(0, 0, r, '#f6cf7e', '#b77c42', 1.1) +
        dot(0, 0, r - 3, 'none', paper, 0.86),
    );
  const hills = (back: string, near: string) =>
    path(
      'M0 119L35 107 49 112 99 72 113 80 126 78 180 110 217 103 254 87 267 91 287 80 380 117V180H0Z',
      back,
      '#647b79',
      0.85,
    ) +
    fade(
      marks(17, (i) => `M${88 - i * 2} ${84 + i * 2}l22 -1 11 9 6 -1 37 27`, '#5e7677'),
      0.57,
    ) +
    path('M0 145L37 128 53 131 105 110 180 135 259 106 283 109 348 80 380 82V207H0Z', near, '#61706b') +
    fade(
      marks(41, (i) => `M${i * 10} ${152 + (i % 3)}l-28 11`, '#496055'),
      0.75,
    );
  const meadow = (color: string) =>
    path('M0 175Q67 146 193 169T380 139V240H0Z', color, '#51604b', 1) +
    put(0, 180, grain(460, 380, 58, '#6b6645')) +
    marks(
      62,
      () => `M${round(rand() * 372)} ${round(rand() * 49 + 172)}l-3 -4m3 4l2 -7m-1 7l4 -3`,
      '#697039',
      0.9,
    );

  function dinosaurs() {
    const cycad = (x: number, y: number, s: number) =>
      put(
        x,
        y,
        path('M-8 1L-6 -52 5 -52 9 -1Z', '#95663e', ink, 1.4) +
          marks(10, (i) => `M-6 ${-46 + i * 4}l12 6m-12 0l12 -6`) +
          put(
            0,
            -50,
            move(
              repeat(7, (i) =>
                put(
                  0,
                  0,
                  path('M0 0Q11 -36 -2 -62Q22 -30 0 0Z', i % 2 ? '#5d8d67' : '#477160', ink, 0.8) +
                    marks(
                      13,
                      (j) => `M${round(6 * Math.sin(j / 4))} ${-5 - j * 4}l-10 -6m10 6l10 -8`,
                      i % 2 ? '#346153' : '#536e4f',
                      2,
                    ),
                  0.75 + rand() * 0.4,
                  -101 + i * 33,
                ),
              ),
              'skewX(-7deg)',
              3,
              s,
            ),
          ),
        s,
      );
    const leg = (x: number, y: number, s: number, a: number, fill: string) =>
      put(
        x,
        y,
        path('M-14 -1Q-14 -18 2 -17Q12 -16 10 -5L8 1 -10 2Z', fill, 'none') +
          path('M-13 -3Q-16 8 -8 23L-6 49Q-5 55 11 51L13 48 8 43Q5 29 9 20Q15 6 10 -5', fill, ink, 1.2) +
          path('M-11 3Q-11 16 -5 19L-3 45 1 50 -6 49 -9 23Z', hatch, 'none') +
          marks(8, (i) => `M-6 ${23 + i * 2}q4 2 9 0M${-9 + i} ${-5 + i * 0.65}q-3 12 2 18`, ink, 0.6) +
          path('M1 50q3 -8 6 0m0 0q1 -6 5 -1', paper),
        s,
        a,
      );
    const trunk =
      'M111 115Q120 101 144 96Q171 90 205 102Q219 106 232 104L240 121Q222 127 216 139Q201 157 175 155Q163 164 140 151Q122 142 119 131Z';
    const tail =
      path('M133 101C93 114 81 145 23 141C74 154 104 132 133 129Z', '#628b73', ink, 1.4) +
      path('M23 141Q73 150 126 112', 'none', '#bfbd76', 2) +
      marks(21, (i) => `M${63 + i * 3} ${141 - Math.floor(i * i * 0.065)}l4 4`, ink, 0.77);
    const neck =
      path(
        'M200 104C245 112 246 44 295 43Q304 35 314 42L326 47 327 53Q322 57 305 54C266 52 266 122 211 143Z',
        '#709578',
        ink,
        1.25,
      ) +
      path('M216 136C267 109 264 48 304 54Q281 43 257 88Q241 115 214 120Z', '#dbc381', 'none') +
      marks(
        21,
        (i) => {
          const t = i / 21;
          return `M${round(220 + 68 * t)} ${round(104 - 61 * t * t * (3 - 2 * t))}l${round(8 * Math.sin(t * Math.PI))} 7`;
        },
        '#405f51',
        1.35,
      ) +
      path('M296 46Q307 40 313 44M307 51L326 52M300 51L304 53M311 45L318 47', 'none', ink, 0.94) +
      dot(305, 46, 2.5, gold, ink, 0.75) +
      dot(305.5, 46, 1.35) +
      dot(320, 48, 1);
    const body =
      path(trunk, '#729576', 'none') +
      path(
        'M129 101Q174 86 205 102L218 104M201 149Q191 157 175 155Q163 164 140 151Q122 142 119 131',
        'none',
        ink,
        1.35,
      ) +
      crop(
        'flank',
        path(trunk, ink),
        path('M104 122Q168 154 223 116V174H114Z', '#cfb376', 'none') +
          path('M113 128Q194 169 227 114V170H112Z', hatch, 'none') +
          marks(18, (i) => `M${122 + i * 6} 94q-6 10 -1 ${round(19 + rand() * 10)}`, '#446752', 2.5) +
          put(119, 101, fade(grain(270, 102, 52, '#253f3c', 1.1), 0.71)),
      );
    return (
      wash(
        ground('#e4e5ca') +
          sun(232, 64, 31) +
          hills('#a1b6a3', '#799987') +
          fade(cycad(72, 162, 0.69) + cycad(262, 166, 0.43) + cycad(292, 171, 0.69), 0.85) +
          meadow('#cbbe83') +
          oval(172, 194, 77, 8, '#67573863') +
          cycad(341, 184, 0.96),
      ) +
      leg(165, 141, 0.98, -5, '#39594e') +
      leg(194, 142, 0.96, 8, '#3f604d') +
      move(tail, 'rotate(-5deg)', 2.8, 0, 'shift', '128px 114px') +
      move(neck, 'rotate(-6deg)', 3.4, 0.66, 'shift', '213px 117px') +
      body +
      leg(139, 134, 1.28, 6, '#708b67') +
      leg(211, 142, 1.1, -4, '#6c8b70') +
      path('M122 133Q121 118 136 115M197 140Q192 123 205 119M149 145Q156 132 150 124') +
      wash(cycad(74, 228, 0.74) + cycad(295, 237, 0.49))
    );
  }

  function people() {
    // The nearer hand and flaked stone occupy the foreground of the landscape.
    const tree = (x: number, y: number, s: number) =>
      put(
        x,
        y,
        path(
          'M-6 0Q6 -22 -6 -43L-24 -58 -22 -62 -7 -53 -16 -68 -12 -69 -1 -51 1 -62 6 -66 4 -44 18 -52 30 -68 35 -68 30 -57 54 -68 51 -64 25 -49 6 -33 4 -17 7 0Z',
          '#5b5241',
          ink,
          1.3,
        ) +
          path(
            'M1 -65Q-8 -83 -38 -73Q-58 -73 -66 -61Q-51 -56 -36 -60Q-28 -55 -14 -59L6 -58Q19 -51 33 -56Q56 -53 65 -66Q52 -76 31 -70Q27 -76 20 -69Z',
            '#708453',
            ink,
          ) +
          put(-45, -71, grain(130, 84, 11, '#394f3a', 2)),
        s,
      );
    const walker = (x: number, y: number, s: number, delay: number) => {
      const limbs = (phase: number, fill: string) =>
        put(
          0,
          -34,
          move(
            path('M-5 0L-1 18 -4 32 -3 35 6 35 1 32 4 14 4 0Z', fill, ink, 0.84),
            'rotate(20deg)',
            0.88,
            phase,
          ),
          1,
          -10,
        ) +
        put(
          0,
          -56,
          move(path('M-3 -1L-3 10 4 23 6 24 6 20 2 10 3 0Z', fill, ink, 0.8), 'rotate(-20deg)', 0.88, phase),
          1,
          10,
        );
      return put(
        x,
        y,
        oval(0, 1, 16, 1.6, '#63513366') +
          limbs(delay + 0.88, '#443834') +
          path(
            'M-5 -34Q-4 -40 -6 -49Q-6 -57 -2 -58V-63Q-8 -69 -3 -74Q5 -78 6 -70L8 -67 6 -66 6 -63 3 -62 4 -58Q9 -54 5 -44L7 -34Z',
            '#915235',
          ) +
          path('M-6 -65Q-10 -75 -3 -76Q5 -79 7 -71L0 -69 -2 -65Z', ink) +
          path('M-5 -56L5 -49 4 -42 9 -30 -8 -28 -5 -43Z', '#b47943') +
          marks(4, (i) => `M${-5 + i * 3} -41l-1 9`, ink, 0.72) +
          limbs(delay, '#86482f'),
        s,
      );
    };
    const stone = 'M232 159Q210 142 222 106L246 59 272 31 282 38 300 79 312 118 303 157 273 174Z';
    const face = (d: string, fill: string) => path(d, fill, '#293f48', 1.1);
    const tool =
      path(stone, '#abb4ab', ink, 1.7) +
      face('M272 31L257 68 262 97 250 91 227 104 244 67Z', '#dcceaa') +
      face('M272 31L282 38 300 79 298 102 278 81 267 84Z', '#5e7876') +
      face('M268 81L288 113 268 131 248 117Z', '#7a9591') +
      face('M278 81L300 100 309 119 286 129 288 113Z', '#cbbda1') +
      face('M224 106L250 91 259 94 248 117 233 136 217 128Z', '#a2b4ae') +
      face('M233 136L248 117 268 131 286 129 309 119 292 152 278 166Z', '#4a6365') +
      face('M278 42L296 87 284 74Z', '#b8bea8') +
      path(
        'M231 101L246 62 270 35 258 69 264 92M247 117L266 82 287 111M290 117L308 120 299 100',
        'none',
        paper,
        1.3,
      ) +
      marks(
        8,
        (i) =>
          `M${238 - i * 2} ${117 + i * 2}q6 -9 17 -9M${267 + i * 2} ${124 - i * 2}l-7 -12M${267 - i} ${42 + i * 3}l4 11M${281 + i} ${47 + i * 3}l-7 11`,
        ink,
        0.71,
      );
    const hand =
      path(
        'M203 240Q195 202 201 179L195 150Q191 123 211 112L222 119 221 140 302 89Q331 87 328 117L323 151 310 190 285 212 280 240Z',
        '#b66943',
        ink,
        1.55,
      ) +
      tool +
      repeat(4, (i) =>
        put(
          317 - i * 3,
          103 + i * 21,
          path(
            'M7 -8Q-2 -14 -14 -9L-29 -4Q-40 3 -32 10Q-26 14 -19 10L-9 8 4 7Q14 4 7 -8Z',
            '#c67b50',
            ink,
            1.4,
          ) +
            path('M-28 -3Q-35 0 -31 7L-20 5Q-18 0 -22 -5Z', '#e5ac7d', ink, 0.85) +
            marks(5, (j) => `M${j - 9} 1l2 6`, ink, 0.6),
          1,
          13 - i * 8,
        ),
      ) +
      path(
        'M198 185Q203 163 219 151L247 128Q264 114 269 125Q273 134 255 151L248 169Q263 189 244 211',
        '#c87d50',
        ink,
        1.6,
      ) +
      path('M247 129L259 122Q267 120 267 128L259 140Q252 137 247 129Z', '#e4aa7d', ink, 0.8) +
      path(
        'M204 180L225 151 241 146M251 180Q262 198 244 211M264 196L278 193 296 181M214 219L257 224',
        'none',
        '#7c4231',
        1.18,
      ) +
      marks(
        11,
        (i) =>
          `M${202 + i * 2} ${185 + i * 2}l2 25M${238 + i * 2} ${151 + i * 2}l-9 -3M${277 + i} ${174 + i * 2}l19 -6`,
        '#773824',
        0.81,
      );
    return wash(
      ground('#f0d6a3') +
        sun(121, 73, 37) +
        hills('#d4aa77', '#b8965e') +
        meadow('#ddbc72') +
        tree(65, 155, 0.92) +
        tree(185, 147, 0.36) +
        move(walker(89, 173, 0.65, 0.7), 'translate(38px,0)', 5, 0.75, 'pass') +
        move(walker(124, 184, 1, 0.2), 'translate(42px,0)', 4.6, 1.1, 'pass') +
        move(walker(155, 176, 0.71, 1.14), 'translate(31px,0)', 4.9, 1.35, 'pass') +
        put(197, 215, move(put(-197, -215, hand), 'rotate(-5deg)', 3.9), 1, -4),
    );
  }

  function cities() {
    // Mud-brick houses and an irrigated riverbank, without a specific city plan.
    const house = (x: number, y: number, w: number, h: number, stone: string) => {
      const a = round(w * 0.4),
        b = round(w * 0.19);
      return put(
        x,
        y,
        path(`M0 0V-${h}h${w}V0Z`, stone, ink, 0.86) +
          path(`M${w} 0l${a} -${b}v-${h}l-${a} ${b}Z`, '#915938', ink, 0.86) +
          path(`M0 -${h}l${a} -${b}h${w}l-${a} ${b}Z`, '#f8d598', ink, 0.9) +
          path(`M1 ${3 - h}h${w - 1}l${a} -${b}`, 'none', '#654331', 1.45) +
          path(`M${round(w * 0.61)} 0v-${Math.round(h * 0.6)}h${round(w * 0.21)}V0`, ink) +
          marks(Math.floor(w / 4), (i) => `M${w + 1} ${-2 - i * 2}l${a - 2} -${b}`, ink, 0.56) +
          marks(4, (i) => `M${3 + i} ${5 - h}v3`) +
          put(0, 3 - h, grain(10, w, h - 3, '#734e37', 0.75)),
      );
    };
    const rows = repeat(3, (j) =>
      repeat(8, (i) =>
        house(
          10 + i * 44 + rand() * 10,
          119 + j * 18,
          23 + rand() * 14,
          15 + Math.floor(rand() * 24),
          i % 2 ? '#deb36d' : '#c18752',
        ),
      ),
    );
    const palm = (x: number, y: number, s: number) =>
      put(
        x,
        y,
        path('M-4 0Q4 -34 -7 -68L-4 -71Q8 -34 3 0Z', '#a46939', ink) +
          marks(16, (i) => `M-2 -${i * 3}l6 -2`, ink, 0.85) +
          put(
            -5,
            -68,
            move(
              repeat(9, (i) =>
                put(
                  0,
                  0,
                  path('M0 0Q6 -30 34 -17Q15 -19 0 0Z', '#406c50', ink, 0.8) +
                    marks(11, (j) => `M${j * 2 + 4} ${round(-9 - Math.sin(j / 5) * 10)}l3 6`, '#527749', 1.6),
                  1,
                  i * 31 - 96,
                ),
              ),
              'rotate(7deg)',
              2.4,
            ),
          ),
        s,
      );
    const boat =
      path('M-38 -17Q-27 -6 4 -9Q30 -9 42 -18L30 -3Q3 3 -27 -1Z', '#9a5531', ink, 1.45) +
      path('M-34 -12Q6 0 38 -13', 'none', gold, 1.4) +
      path('M0 -8V-58M-33 -11L0 -54 33 -10', 'none', ink, 1.05) +
      path('M-11 -51L15 -56Q31 -43 23 -21L-8 -17Q0 -36 -11 -51Z', '#fce9bf', ink, 1.25) +
      marks(5, (i) => `M${-9 + i * 5} ${-51 - i}q11 17 3 34`, '#b9925d', 0.95) +
      path('M-14 -51L18 -57M-10 -16L26 -21', 'none', ink, 1.44);
    return wash(
      ground('#ebdfb8') +
        sun(232, 63, 31) +
        hills('#c8ad84', '#a99464') +
        house(135, 118, 74, 40, '#bd8858') +
        house(155, 84, 45, 26, '#e0ad69') +
        rows +
        path('M0 150L111 156 171 152 380 154V240H0Z', '#83b1ad', ink) +
        marks(
          84,
          () => `M${round(rand() * 370)} ${round(155 + rand() * 69)}h${Math.ceil(rand() * 26)}`,
          paper,
          1,
        ) +
        fade(
          marks(
            86,
            () => `M${round(rand() * 380)} ${round(156 + rand() * 9)}h${round(rand() * 13)}`,
            '#394c46',
            1.2,
          ),
          0.7,
        ) +
        palm(80, 160, 1.27) +
        palm(108, 159, 0.78) +
        palm(300, 156, 0.93) +
        put(
          135,
          193,
          move(
            path('M-60 0H26M-50 3H12', 'none', paper, 1.8) +
              move(boat, 'translate(0,2px) rotate(2deg)', 1.46),
            'translate(72px,0)',
            11,
            5,
            'pass',
          ),
        ) +
        path('M-4 186Q78 186 156 221Q211 239 380 200V240H-4Z', '#858f53', ink, 1.1) +
        marks(42, (i) => `M${i * 3} 226l3 -${round(rand() * 21)}`, '#526441', 1.38),
    );
  }

  const pictures = new Map<string, () => string>([
    ['bang', bang],
    ['atoms', atoms],
    ['stars', stars],
    ['earth', earth],
    ['cells', cells],
    ['animals', animals],
    ['dinosaurs', dinosaurs],
    ['people', people],
    ['cities', cities],
  ]);

  let serial = 0;
  window.omniaEra = (id) => {
    const draw = pictures.get(id);
    if (!draw) return '';
    seed = 391;
    const defs =
      gradient('halo', ['#fff5cc', '#fff2b67a', '#f2bd6200']) +
      `<radialGradient id="etch-edge"><stop offset=".68" stop-color="white"/><stop offset="1" stop-color="black"/></radialGradient>
      <mask id="etch-vignette"><ellipse cx="190" cy="120" rx="190" ry="120" fill="url(#etch-edge)"/></mask>
      <pattern id="etch-hatch" patternUnits="userSpaceOnUse" width="3" height="3"><path d="M0 3L3 0" stroke="${ink}" stroke-width=".9"/></pattern>`;
    // Several sheets can be in view together. Keep their paint and clip references local.
    const art = `<defs>${defs}</defs>${draw()}`
      .replaceAll('id="etch-', `id="etch-${++serial}-`)
      .replaceAll('url(#etch-', `url(#etch-${serial}-`);
    return `<svg class="omnia-era" aria-hidden="true" viewBox="0 0 380 240" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
  };
})();
