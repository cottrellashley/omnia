// The upper margin of the atlas. These are emblems of subjects, not dated finds.
// The three impressions can share a page with any number of smaller impressions.
declare global {
  interface Window {
    omniaCulture: (id: string) => string;
  }
}

(() => {
  const ink = '#343d3a',
    rust = '#ac492d',
    clay = '#d48960',
    straw = '#e5ba6a',
    cream = '#fffae8',
    shade = '#dacaa4',
    jade = '#39746d',
    mist = '#a8c6b9',
    blue = '#386481';
  const repeat = (count: number, draw: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => draw(i)).join('');
  const path = (d: string, fill = 'none', stroke = ink, width = 1.2) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const etch = (d: string, stroke = ink) => path(d, 'none', stroke, 0.72);
  const set = (x: number, y: number, body: string) => `<g transform="translate(${x} ${y})">${body}</g>`;
  const oval = (x: number, y: number, rx: number, ry: number, fill: string, stroke = ink) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}"/>`;
  const ground = (span: number) =>
    etch(`M-${span} 77H${span}m-16 3h-40m-10 0h-24m-6 0h-19m27 3h42m5 0h13`, '#806641');

  function solids() {
    return (
      ground(77) +
      `<g stroke-dasharray="3 3">${etch('M-86 76L-34 10L16 76M-80 56H69M-34 6V85M-70 39L16 8M-78 76L54 9', blue)}${oval(-34, 43, 33, 33, 'none', blue)}</g>` +
      path('M-65 66V30L-38 19L-8 29V64L-35 76Z', cream) +
      path('M-65 66V30L-35 40V76Z', mist) +
      path('M-35 40L-8 29V64L-35 76Z', jade) +
      etch(
        repeat(8, (i) => `M${-61 + 3 * i} ${33 + i}l-3 4M${-63 + i * 3} ${64 + i}l${25 - i * 3} -24`),
        blue,
      ) +
      etch(
        repeat(8, (i) => `M${-32 + i * 3} ${41 - i}v30`),
        mist,
      ) +
      `<g stroke-dasharray="3 2">${etch('M-38 19V55L-65 66M-38 55L-8 64', rust)}</g>` +
      path('M11 57L37 11L72 62L42 76Z', straw) +
      path('M37 11L42 76L72 62Z', clay) +
      etch(
        repeat(8, (i) => `M${41 + 3 * i} ${21 + i * 5}L${43 + i * 3} ${73 - i * 1.4}`),
        rust,
      ) +
      oval(5, 60, 17, 17, cream) +
      etch(
        'M-9 51Q-5 40 13 46M-10 68Q3 79 19 64M-7 72Q8 78 21 60M3 76Q17 74 21 56M-12 61Q1 70 22 58M7 43Q-10 59 5 77M6 43Q24 58 5 77',
        blue,
      )
    );
  }

  function reasoning() {
    const grid = repeat(11, (i) => `M${-49 + i * 10} 17V77`) + repeat(7, (i) => `M-54 ${17 + i * 10}H56`);
    return (
      etch(grid, '#c5b792') +
      path('M-63 77H66M-50 83V10M-53 15L-50 10L-47 15M61 74L66 77L61 80', 'none', blue) +
      `<g fill-opacity=".5">${oval(-15, 37, 26, 26, straw, rust)}${oval(15, 37, 26, 26, mist, jade)}${oval(0, 59, 26, 26, '#82a6c0', blue)}</g>` +
      etch('M-9 32L3 19M-11 39L6 22M-10 44L8 26M-9 49L10 30M-6 53L11 36M-2 57L10 43', rust) +
      path('M-11 35Q0 30 11 35Q12 48 0 58Q-12 49 -11 35Z', jade) +
      etch('M-9 38L-3 34M-8 42L4 34M-7 46L9 36M-4 50L9 41M-2 54L7 47', cream) +
      etch('M-67 27H-56M-61 22V32M53 47H63M58 42V52M-44 65L-39 70M-39 65L-44 70', rust)
    );
  }

  function cypress(x: number, y: number, scale: number) {
    return `<g transform="translate(${x} ${y}) scale(${scale})">${path('M0 0V-12M0 -5C-9 -8 -6 -25 0 -42Q13 -7 0 -5Z', jade)}${etch('M-2 -10L0 -32M0 -14L3 -22M-3 -14L-4 -20', mist)}</g>`;
  }

  function temple() {
    return (
      ground(81) +
      cypress(-63, 76, 1.45) +
      cypress(-74, 76, 0.88) +
      cypress(70, 76, 1.13) +
      path('M-56 76V72H-51V68H-46V36H58V68H62V72H66V76Z', shade) +
      path('M-43 36H37V68H-43Z', ink) +
      path('M35 36H57V68H35Z', jade) +
      repeat(6, (i) =>
        set(
          -43 + i * 15,
          38,
          path('M-4 0H6L4 4L5 28H-3L-2 4Z', cream) + etch('M-2 4H4M0 6V27M3 6V27M-4 29H6'),
        ),
      ) +
      etch('M42 39V67M45 39V67M51 39V67M54 39V67M-50 68H61M-55 72H66') +
      path('M-52 31L-4 10L19 12L62 31V38H-52Z', clay) +
      path('M-54 31L-4 10L44 31H-54ZM-52 31H43V38H-52Z', cream) +
      path('M-40 28L-4 14L31 28Z', rust) +
      etch(repeat(14, (i) => `M${-49 + i * 6.7} 33v3h2v-3`) + repeat(6, (i) => `M${-1 + 3 * i} 12l43 18`)) +
      etch('M-27 26H16M-18 23L-6 21L0 18L11 25M-9 25L-3 18L0 25', cream)
    );
  }

  function language() {
    const binding = (x: number, y: number, color: string) =>
      set(
        x,
        y,
        path('M-59 0Q-68 7 -59 13H27V0Z', color) +
          path('M-44 2H26Q22 6 26 11H-44Z', cream) +
          etch('M-58 1Q-64 6 -58 12M-51 1Q-56 6 -51 12', straw) +
          etch('M-42 5H18M-40 8H22', '#a79771'),
      );
    return (
      ground(74) +
      binding(2, 63, rust) +
      binding(-5, 50, jade) +
      binding(5, 37, clay) +
      path('M-69 22Q-47 17 -18 33Q-2 17 31 20L35 36Q7 33 -16 40Q-42 32 -68 36Z', shade) +
      path('M-65 15Q-39 12 -18 30Q3 13 30 14L31 31Q8 27 -17 38Q-38 27 -66 32Z', cream) +
      etch(
        'M-18 30L-17 38M-60 19Q-40 18 -25 29M-58 23Q-39 22 -28 29M-8 28Q6 19 26 18M-6 31Q12 23 24 22',
        rust,
      ) +
      path('M5 72Q21 51 15 44Q13 39 21 39H63Q76 40 70 49L64 50Q62 62 53 76H11Q4 76 5 72Z', cream) +
      path(
        'M15 45Q21 34 24 46H64Q58 43 63 39Q73 40 69 49H63M5 72Q8 63 16 69H57Q49 69 53 76H11Q6 76 5 72Z',
        straw,
      ) +
      etch('M26 51H52M24 55H47M22 59H49M20 63H38M12 73H48', rust) +
      path('M39 41Q53 13 80 8L74 18L66 20L69 22L58 29L54 28L55 32Z', jade) +
      path('M72 14Q50 27 33 51', 'none', ink, 1.8) +
      etch('M44 35L49 26M51 29L56 20M59 23L64 16', mist)
    );
  }

  function music() {
    return (
      ground(69) +
      path('M-37 41C-75 18 -71 69 -42 56M-27 41C9 18 5 69 -22 56', 'none', rust, 4) +
      path('M-48 26H-17L-23 33V39C0 50 -17 64 -28 71L-21 76H-44L-37 71C-53 61 -63 48 -41 39V33Z', clay) +
      path('M-46 45H-19Q-11 53 -21 60H-43Q-52 50 -46 45Z', ink) +
      etch('M-44 48H-21L-25 53L-29 48L-33 53L-37 48L-41 53L-44 48M-42 56H-22', straw) +
      etch('M-44 30H-21M-40 34H-24M-41 38H-23M-41 63H-24M-39 66H-27') +
      set(
        32,
        0,
        path(
          'M-26 18Q-30 6 -21 11Q-14 15 -23 25Q-35 49 -17 54H17Q36 50 23 25Q14 15 21 11Q30 6 26 18Q38 39 30 58Q24 72 0 76Q-24 72 -30 58Q-38 39 -26 18Z',
          straw,
        ) +
          path('M-27 51Q0 57 27 51Q26 68 0 72Q-26 68 -27 51Z', rust) +
          path('M-31 18H31V23H-31ZM-17 57H17V60H-17Z', clay) +
          etch(repeat(9, (i) => `M${-16 + 4 * i} 15v44m-1 -43h2`)) +
          etch('M-19 60Q0 77 19 60M-10 61Q0 68 10 61', straw),
      )
    );
  }

  function abacus() {
    const beads = [0, 4, 2, 1, 3, 4, 1, 0, 2, 3, 1, 4];
    return (
      ground(76) +
      path('M-69 7H69V75H-69ZM-62 14V68H62V14Z', clay) +
      path('M-62 14H62V68H-62Z', cream) +
      etch('M-67 10H67V73H-67ZM-65 12V70M65 12V70') +
      path('M-62 31H62V35H-62Z', shade) +
      etch('M-63 33H63', rust) +
      beads
        .map((n, i) =>
          set(
            -55 + i * 10,
            0,
            etch('M0 14V31M0 35V68') +
              repeat(5, (j) => {
                const y = j === 0 ? (i % 3 === 0 ? 27 : 18) : j * 6 + (j <= n ? 33 : 40);
                return (
                  path(
                    `M-4 ${y - 1}l2 -2h4l2 2v2l-2 2h-4l-2 -2Z`,
                    i % 3 === 0 ? rust : i % 3 === 1 ? straw : shade,
                    ink,
                    0.9,
                  ) + etch(`M-2 ${y - 1}h3`, cream)
                );
              }),
          ),
        )
        .join('')
    );
  }

  function city() {
    const houses = (count: number, x: number, y: number) =>
      repeat(count, (i) => {
        const h = 16 + ((i * 7 + Math.abs(x)) % 14);
        return set(
          x + 19 * i,
          y - h,
          path(`M0 0L10 -7L22 0V${h}H0Z`, i % 2 ? shade : cream) +
            path('M-2 0L10 -7L23 0Z', i % 3 ? clay : jade) +
            etch('M4 4v4h1V4M10 4v4h1V4M16 4v4h1V4M1 10H20') +
            path(`M5 ${h}v-5q2 -4 4 0v5Z`, jade) +
            etch(
              repeat(3, (j) => `M${17 - j * 2} ${h - 1}l4 -4`),
              rust,
            ),
        );
      });
    const tower = (x: number, y: number) =>
      set(
        x,
        y,
        path(`M-9 0L0 -14L9 0V${70 - y}H-9Z`, cream) +
          path('M-11 0L0 -14L11 0Z', rust) +
          path('M-9 3H9M-6 12V8Q-3 3 0 8V12M0 12V8Q3 3 6 8V12M-9 15H9') +
          etch('M4 17V39M6 17V39M8 17V39'),
      );
    return (
      path('M-229 70Q-201 56 -175 57Q-125 30 -82 49Q-34 17 40 36Q98 16 127 46Q173 48 198 70Z', mist, jade) +
      etch('M-240 73H199M-219 77H168M-190 80H-50M16 81H97M99 77H227M-127 84H-79M25 78H170', jade) +
      cypress(-157, 69, 0.95) +
      cypress(-146, 69, 1.15) +
      cypress(118, 70, 1.1) +
      cypress(128, 70, 0.88) +
      houses(12, -120, 62) +
      tower(-80, 31) +
      tower(81, 28) +
      path('M-34 63V32H34V63Z', shade) +
      path('M-31 32Q-29 15 -4 9L0 2L4 9Q29 15 31 32Z', jade) +
      etch('M-24 32Q-22 16 0 9Q22 16 24 32M-16 32Q-14 17 0 9Q14 17 16 32M-7 32L0 9L7 32', cream) +
      path('M-36 32H36V36H-36Z', straw) +
      path(
        repeat(7, (i) => `M${-30 + i * 9} 47v-6q3 -6 6 0v6Z`),
        ink,
      ) +
      houses(6, -134, 72) +
      houses(5, 34, 72) +
      path('M-34 72V54H-38V49H38V54H34V72Z', clay) +
      path('M-11 72V61Q0 47 11 61V72Z', ink) +
      etch('M-8 71V61Q0 50 8 61V71', straw) +
      etch('M-32 57h19M-32 65h19M32 57H13M32 65H13', rust) +
      etch('M-31 54H31M-29 57V68M-23 57V68M-17 57V68M17 57V68M23 57V68M29 57V68') +
      path(
        repeat(6, (i) => `M${129 + i * 15} 73V60h15v13h-2v-5q-5.5 -10 -11 0v5Z`),
        shade,
      ) +
      path('M126 60V57H222V60Z', clay)
    );
  }

  function trade() {
    return (
      etch('M-118 71H123M-96 74H104M-78 78H18M25 78H68M-42 81H-8M17 81H48M72 78H85', blue) +
      path('M-55 54Q2 65 66 49L50 68Q15 75 -42 68Z', rust) +
      path('M-62 51Q3 66 75 45M-41 56V23M-11 61V4M23 55V15M53 51L80 37') +
      etch('M-56 53L-11 5L52 51M-39 21L-19 58M24 16L68 49M-46 57Q7 69 60 54M-42 65Q0 71 52 62', ink) +
      etch(
        repeat(14, (i) => `M${-37 + i * 6} ${61 + (i < 9 ? Math.floor(i / 3) : 9 - i)}h2`),
        cream,
      ) +
      path('M-11 4Q-21 11 -33 6Q-23 4 -11 1ZM23 16L40 14L23 10Z', rust) +
      path('M-40 24Q-58 34 -56 48L-40 53ZM24 20Q45 28 51 43L26 49Z', straw) +
      path(
        'M-29 14H7Q0 19 5 29Q-9 23 -32 30Q-35 23 -29 14ZM-35 33Q-17 28 11 32Q4 43 8 56Q-15 48 -35 55Q-40 43 -35 33ZM15 25L-2 12Q9 19 20 22L20 46Z',
        cream,
      ) +
      etch(
        'M-26 15Q-31 21 -29 26M-21 15Q-26 19 -25 25M-33 35Q-36 43 -32 52M-28 35Q-32 44 -28 50M-23 34Q-27 43 -23 50M28 25L30 45M32 28L34 44',
        clay,
      ) +
      path('M-13 33L-11 39L-5 41L-11 43L-13 49L-15 43L-21 41L-15 39Z', rust, rust) +
      path('M78 51H98V71H78ZM82 52L96 70M96 52L81 69', straw) +
      path('M62 47Q72 43 82 47Q88 58 82 72Q72 76 62 72Q57 59 62 47Z', clay) +
      oval(72, 47, 10, 2, shade) +
      etch(
        'M60 53Q73 57 84 53M60 66Q73 70 84 66M64 49Q60 61 65 71M69 50Q67 61 70 72M75 50V72M80 50Q84 61 79 72',
      )
    );
  }

  function modern() {
    const district = (heights: number[]) =>
      heights
        .map((h, i) =>
          set(
            i * 13,
            71 - h,
            path(`M0 0H13V${h}H0Z`, i % 2 ? mist : blue) +
              etch(
                repeat(Math.floor(h / 5) - 1, (j) => `M3 ${4 + j * 5}h2m3 0h2`),
                cream,
              ) +
              etch('M6 0V-9M4 0V-4'),
          ),
        )
        .join('');
    return (
      set(289, 130, district([19, 30, 45, 57, 31, 20])) +
      set(650, 130, district([34, 47, 60, 49, 18])) +
      set(
        245,
        174,
        path('M-19 -19H19V19H-19Z', jade) +
          path('M-12 -12H12V12H-12Z', ink) +
          etch(
            repeat(
              9,
              (i) => `M${-16 + 4 * i} -19v-7M${-16 + 4 * i} 19v7M-19 ${-16 + 4 * i}h-7M19 ${-16 + 4 * i}h7`,
            ),
          ) +
          etch('M-7 7V-7H0V0H7V7H1M-3 8V3H-7', straw),
      )
    );
  }

  const plates = new Map([
    ['people', set(690, 2, language()) + set(885, 2, music())],
    [
      'cities',
      set(118, 2, solids()) +
        set(315, 2, reasoning()) +
        set(500, 2, temple()) +
        set(140, 130, abacus()) +
        set(520, 130, city()) +
        set(845, 130, trade()),
    ],
    ['today', modern()],
  ]);
  window.omniaCulture = (id) => {
    const art = plates.get(id);
    return art
      ? `<g stroke-linejoin="round" stroke-linecap="round" stroke="${ink}" stroke-width="1.15" fill="none" pointer-events="none" aria-hidden="true">${art}</g>`
      : '';
  };
})();
