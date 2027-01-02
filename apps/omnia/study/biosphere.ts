// A section through the living shore. Each pass adds ink to the same plate.
// Organisms are enlarged independently, like specimens in a field guide.
declare global {
  interface Window {
    omniaBiosphere: (id: string) => string;
  }
}

(() => {
  const ink = '#213e3f',
    cream = '#fff3cf',
    tide = '#287376',
    fern = '#285a48',
    moss = '#8ea765',
    ochre = '#be753f',
    rust = '#943e24';
  const repeat = (n: number, draw: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => draw(i)).join('');
  const line = (d: string, fill = 'none', stroke = ink, width = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string, stroke = 'none') =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}"/>`;
  const place = (x: number, y: number, art: string, size = 1, angle = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">${art}</g>`;
  const strokes = (count: number, d: (i: number) => string, color: string, width = 0.7) =>
    line(repeat(count, d), 'none', color, width);

  const cell =
    ellipse(0, 0, 21, 10, '#daf0c9', ink) +
    ellipse(0, 0, 18, 7, '#7abfac', tide) +
    line(
      'M-20 -1C-33 -6 -28 10 -43 6M-21 2C-28 1 -31 15 -39 9M-15 0Q-12 -8 -9 0T-3 0T3 0T9 0T15 0',
      'none',
      ink,
      0.9,
    ) +
    strokes(9, (i) => `M${4 * i - 16} -7l1 -4m-2 18l1 4`, ink);
  const disc =
    ellipse(0, 0, 16, 16, cream, ink) +
    ellipse(0, 0, 13, 13, '#e8ba6d', ochre) +
    repeat(18, (i) => place(0, 0, line('M0 6v7m0 2v4', 'none', ink, 0.85), 1, i * 20)) +
    ellipse(0, 0, 5, 5, cream, ink) +
    ellipse(0, 0, 2, 2, tide);
  function coast() {
    const rim =
      'M-2 421Q65 432 135 421T282 424Q347 434 410 420T559 423Q632 432 691 421T837 421Q916 435 1002 419';
    return (
      line(
        rim +
          'V337Q932 319 869 324L784 304L745 309L696 298L608 320L554 307L507 319L466 310L433 314L379 294L-2 291Z',
        '#e8be82',
        ink,
        1.8,
      ) +
      line(
        'M0 293L342 291Q383 290 405 313L425 324L381 330L362 352L344 358L323 385L265 399L201 395L133 410L51 405L0 412Z',
        '#93d4cc',
        tide,
        1.4,
      ) +
      line(
        'M0 351Q55 337 104 355T211 357Q273 348 304 358L354 355L325 385L256 398L214 395L126 409L52 403L0 411Z',
        '#65b2ad',
        'none',
      ) +
      strokes(76, (i) => `M${(i * 137) % 306} ${298 + ((i * 19) % 80)}q6 -2 12 0t12 0`, '#d4f1db', 1.1) +
      strokes(26, (i) => `M${(i * 87) % 330} ${292 + (i % 5)}q7 -4 19 0`, tide) +
      line(
        'M0 294l26 -17 13 -2 42 17 -41 -3 -13 5ZM307 290l21 -8 4 -9 15 -3 14 9 20 1 30 23 -38 -8Z',
        '#b19d74',
        ink,
        1.25,
      ) +
      line('M33 276l-7 13 -19 2ZM347 270l-10 18 -26 1 17 -7 4 -9Z', '#547670', ink) +
      line('M298 402l49 -31 19 -24 35 -20 23 -1 18 -7 24 4 -36 10 -46 24 -15 24Z', '#ba794f', ochre) +
      strokes(15, (i) => `M${346 + i * 5} ${387 - i * 3}l12 -18`, ink) +
      line(
        'M406 389L485 368L573 395L644 384L711 396L792 387L846 400L960 380L1000 391M443 393l42 -16 86 23 77 -10 61 11 89 -8 38 12 124 -20 40 11',
        'none',
        ochre,
      ) +
      strokes(90, (i) => `M${(i * 121) % 992} ${409 + (i % 7)}l-6 6`, '#986342') +
      line(rim, 'none', ink, 2.8) +
      place(84, 334, cell, 1.2, -29) +
      place(118, 315, cell, 0.64, 18) +
      place(157, 348, disc, 1.15) +
      place(128, 363, disc, 0.54) +
      place(199, 313, cell, 0.76, -18) +
      place(237, 329, disc, 0.61) +
      repeat(12, (i) => ellipse(39 + ((i * 67) % 213), 307 + ((i * 11) % 56), 2, 2, cream, tide))
    );
  }

  function frond() {
    return (
      line('M0 0Q2 -29 5 -43', 'none', ink, 1.4) +
      repeat(8, (i) =>
        place(
          i * 0.5,
          -i * 5 - 4,
          line('M0 0Q-6 -1 -10 -10Q-1 -7 0 0Q6 -9 11 -11Q7 -2 0 0Z', i % 2 ? moss : '#669355', fern, 0.8),
          1 - i * 0.074,
        ),
      )
    );
  }
  const leaf = frond();
  const crown = repeat(7, (i) => place(0, 0, leaf, 1, i * 28 - 84));
  const tree =
    line('M-9 0Q-3 -26 -6 -51H5Q1 -27 10 0Z', '#967450', ink, 1.5) +
    strokes(9, (i) => `M-5 ${-7 - i * 5}l11 -4`, ink) +
    place(0, -48, crown, 1.2, 9) +
    place(0, -47, crown, 0.86, -13);
  const pine =
    line(
      'M0 -51L-6 -38L-3 -39L-10 -26L-6 -27L-13 -14L-7 -16L-15 -4H-2V0H2V-4H15L7 -16L13 -14L6 -27L10 -26L3 -39L6 -38Z',
      '#66835a',
      fern,
    ) + line('M0 -45V-4M-5 -11l5 -6 7 5M-4 -24l4 -5 5 4', 'none', fern);
  const shell =
    line(
      'M-23 19C-34 2 -29 -21 -8 -28C18 -36 36 -8 21 12C12 24 -8 24 -14 9C-19 -6 -1 -15 7 -6C14 3 1 11 -2 4Q-3 0 1 1L-4 10L-16 19Z',
      '#f4c379',
      ink,
      1.7,
    ) +
    line(
      'M-24 16C-30 -18 -1 -29 14 -13C30 4 8 23 -4 12M-13 10C-24 -10 -4 -25 10 -15M-7 8Q-12 -5 2 -7',
      'none',
      ochre,
      1.2,
    ) +
    repeat(14, (i) =>
      place(0, -4, line('M-1 -13Q-3 -17 0 -22', 'none', ink, 1), 1.13 - i * 0.022, i * 19 - 113),
    );
  const medusa =
    repeat(6, (i) => line(`M${i * 6 - 15} 0q-4 7 0 14t-1 ${14 + (i % 3) * 5}`, 'none', tide, 1.4)) +
    line('M-22 0C-22 -31 21 -31 22 0Q17 8 11 0Q5 8 0 0Q-6 8 -12 0Q-18 8 -22 0Z', '#f6d7a1', ink, 1.4) +
    line('M-12 -1Q-13 -14 -3 -21M10 -1Q12 -14 3 -21M0 -2V-21M-20 -5Q1 -10 21 -5', 'none', ochre);
  const fish =
    line('M-18 0Q-11 -8 -3 -6L2 -11L5 -5L14 -1L23 -7L21 1L23 7L14 2Q-6 13 -18 0Z', cream, ink, 1.4) +
    line('M-16 -1Q-6 -10 14 0Z', tide, tide) +
    ellipse(-11, 0, 1.6, 1.6, ink);
  function animals() {
    return (
      line(
        'M385 333L454 304L486 302L544 280L557 284L604 269L650 296L706 276L762 296L796 303L818 339L767 358L612 366L521 352L436 374L349 379Z',
        '#acc186',
        fern,
        1.4,
      ) +
      line(
        'M494 300L544 280L525 301L581 281L604 269L589 294L640 299L600 312L490 318ZM650 296L706 276L676 306Z',
        '#7c9a78',
        fern,
        0.75,
      ) +
      repeat(19, (i) => place(478 + i * 18, 320 + ((i * 11) % 22), pine, 0.49 + ((i * 7) % 9) / 16)) +
      line(
        'M382 361Q459 311 553 332T721 336Q750 328 795 343L816 370L651 371L544 361L419 374L350 380Z',
        moss,
        fern,
        1.35,
      ) +
      strokes(42, (i) => `M${395 + ((i * 57) % 404)} ${349 + (i % 15)}l4 -5m-4 5l-1 -6`, fern) +
      place(466, 352, tree, 1.04, -6) +
      place(509, 348, tree, 0.7, 11) +
      place(785, 354, tree, 0.87, 6) +
      place(753, 362, crown, 0.78) +
      place(414, 360, crown, 0.67, -13) +
      place(513, 365, crown, 0.8) +
      place(303, 366, shell, 1.13, -16) +
      place(276, 317, medusa, 0.79, -9) +
      repeat(6, (i) => place(24 + ((i * 61) % 81), 364 + (i % 3) * 12, fish, 0.49 + (i % 3) / 9, 8 - i * 3)) +
      repeat(3, (i) => place(330 + i * 14, 358 - i * 7, fish, 0.56, 12)) +
      repeat(5, (i) => place(12 + i * 12, 401, leaf, 0.66 + (i % 3) * 0.19, i * 17 - 29))
    );
  }

  function dinosaur() {
    const profile =
      'M575 253Q580 247 590 247C620 239 625 289 653 291C677 282 694 293 711 304C739 322 754 331 800 313C778 332 744 338 715 328L704 337L714 361L696 361L686 335Q665 346 649 335L644 361H625L631 353L632 327C610 308 618 265 594 259L578 260Q570 260 575 253Z';
    return (
      ellipse(672, 362, 76, 4, '#627d50') +
      line(
        'M653 327L663 353L658 359H674L668 327ZM709 319L727 346L722 356H737L732 342L720 318Z',
        '#516e54',
        ink,
        1.5,
      ) +
      line(profile, '#89a75a', ink, 1.8) +
      line(
        'M582 258L594 256C621 256 616 306 641 319L634 325C611 299 616 264 594 259ZM647 323Q660 335 686 327L682 335Q663 342 649 334Z',
        '#ebcf83',
        'none',
      ) +
      line(
        'M591 247C620 245 620 293 652 293Q684 281 710 305C676 286 670 301 650 299C617 296 618 248 591 247Z',
        '#42664c',
        fern,
      ) +
      line(
        'M574 256L588 255M644 313Q651 319 649 335M686 336Q678 313 697 308M704 337L712 325M632 354l11 1M694 354h16M738 326q20 2 38 -4',
        'none',
        ink,
        1.15,
      ) +
      ellipse(591, 251, 3, 2.3, cream, ink) +
      ellipse(590, 251, 1.3, 1.5, ink) +
      ellipse(580, 251, 1, 1, ink) +
      strokes(9, (i) => `M${609 + i * 2} ${267 + i * 5}l5 -3`, fern) +
      strokes(12, (i) => `M${649 + i * 3} ${320 + (i % 4)}l-2 6`, fern) +
      repeat(8, (i) => ellipse(647 + i * 8, 303 + (i % 3) * 3, 2 + (i % 2), 2, '#537545')) +
      line('M628 361l3 -4 2 4 4 -4 1 4M696 361l3 -4 2 4 4 -4 2 4', cream, ink) +
      place(596, 364, crown, 0.82) +
      place(732, 370, crown, 0.62) +
      place(561, 365, crown, 0.46)
    );
  }

  function people() {
    const hunter =
      line('M0 0L-2 10L-11 18M-2 10L8 12L11 18M0 2L8 5L13 1M0 3L-7 2L-6 -4', 'none', rust, 2.3) +
      ellipse(1, -4, 2.7, 3.4, rust) +
      line('M-12 -6L20 0L15 -3', 'none', rust, 1.5);
    return (
      line(
        'M800 346L818 306L843 289L854 274L897 265L919 277L940 277L978 305L1002 308V369L953 377L886 367L840 375L791 364Z',
        '#dfa165',
        ink,
        1.6,
      ) +
      line(
        'M800 346L818 306L843 289L819 329L830 351L791 364ZM843 289L854 274L897 265L919 277L883 274ZM950 294L978 305L1002 308V369L950 374L972 350L967 322Z',
        '#b77146',
        ochre,
      ) +
      line('M825 343L842 307L878 284L924 289L959 310L965 342L944 355L870 353Z', '#edbd7d', '#ce8c51') +
      strokes(11, (i) => `M${848 + 6 * i} ${289 - i}l9 -5`, ochre) +
      strokes(13, (i) => `M${970 + i * 2} ${347 - i * 3}l8 -3`, rust) +
      line('M842 346l15 -4 6 5 32 -1 6 7 29 -1M829 328l9 12 -6 15 16 9M916 280l16 7 8 14', 'none', ochre) +
      place(847, 320, hunter, 0.93, 9) +
      place(867, 311, hunter, 1.12, 16) +
      line(
        'M891 318Q900 310 911 312Q922 295 935 307L948 313L943 319L935 318L938 329L948 333L935 331L927 321L923 336L921 333L919 324L907 322L893 336L888 336L899 324L893 324L885 330L892 320L885 314Z',
        rust,
        '#79311d',
        1.3,
      ) +
      line('M937 310Q937 304 945 300Q941 305 941 312M934 309Q926 303 929 297L938 307Z', rust, rust) +
      ellipse(940, 313, 1, 1, cream) +
      line('M903 315Q921 313 925 310L923 316', 'none', ochre, 1.2) +
      place(813, 367, crown, 0.56) +
      place(976, 365, crown, 0.47, 18)
    );
  }

  window.omniaBiosphere = (id) => {
    const art =
      id === 'cells'
        ? coast()
        : id === 'animals'
          ? animals()
          : id === 'dinosaurs'
            ? dinosaur()
            : id === 'people'
              ? people()
              : '';
    return art ? `<g stroke-linecap="round" stroke-linejoin="round">${art}</g>` : '';
  };
})();
