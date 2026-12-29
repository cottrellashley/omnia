import type { Page } from './markdown.ts';
import { type Entry, type Reading, type Result, readRow, readSentence, withoutNumbers } from './readings.ts';

/** The candidate shares of the chip's time, in milliseconds. */
const SHARES: Reading = {
  'Selection and depth: #': 'selectionMs',
  'Surfaces and direct light: #': 'surfacesMs',
  'Gas, glass and things that glow: #': 'gasMs',
  "Ink, the final picture, the page's own drawing: #": 'inkMs',
  'Reserve for a crossing: #': 'reserveMs',
};

/** The candidate peaks of what is held on the chip, in MiB. */
const PEAKS: Reading = {
  'The pictures drawn into: #': 'picturesMiB',
  'The parent and the way back: #': 'parentMiB',
  'Main data: #': 'mainMiB',
  'Data arriving: #': 'arrivingMiB',
  'Light: #': 'lightMiB',
  'Indexes: #': 'indexesMiB',
  'In flight: #': 'inFlightMiB',
  'Total: #': 'totalMiB',
  'Spare to 512: #': 'spareMiB',
};

/** The most time that something may take, and for how many of every hundred. */
const AT_MOST: Reading = { '# ms or less, for #%': ['atMostMs', 'forPercent'] };

/** The same for the work of the chip, which has a second number for its hardest pictures. */
const FOR_THE_CHIP: Reading = {
  ': # ms or less for #%': ['atMostMs', 'forPercent'],
  'and # ms or less for #%': ['hardestAtMostMs', 'hardestForPercent'],
};

/**
 * For each heading on docs/limits.md, the rows and the sentences that hold a limit. A row is known by the words in
 * its first cell, with `#` for each number. Beside it stand the place where code finds it, and its numbers.
 */
const LIMITS: Readonly<Record<string, Readonly<Record<string, readonly [string, Reading]>>>> = {
  Time: {
    'These hold over four #-minute journeys after warm-up, at # pictures a second, on each laptop.': [
      'time.journeys',
      { 'over # #-minute journeys': ['count', 'minutesEach'], 'at # pictures a second': 'picturesPerSecond' },
    ],
    'Pictures that arrive on time': ['time.onTime', { 'At least #%': 'atLeastPercent' }],
    'From one picture to the next': ['time.interval', AT_MOST],
    'The longest gap': ['time.longestGap', { 'None above # ms': 'atMostMs' }],
    'From an input to a change that is seen': ['time.answer', AT_MOST],
    'Chip work for one picture, at # x #': [
      'time.chip',
      { 'at # x #': ['widthPixels', 'heightPixels'], ...FOR_THE_CHIP },
    ],
    'The brain, for one picture': ['time.brain', { '# ms': 'atMostMs' }],
    "The page's own thread, for one picture": ['time.pageThread', { '# ms': 'atMostMs' }],
    'The lowest quality in force': ['time.lowestQuality', { 'Under #% of the time': 'underPercent' }],
    'A lost device': ['time.lostDevice', { 'back within # s': 'withinSeconds' }],
    'After a jump with nothing held': [
      'time.coldJump',
      {
        'within # s, for #% of jumps': ['withinSeconds', 'forPercent'],
        'a # Mbit/s line with a # ms round trip': ['lineMbitPerSecond', 'roundTripMs'],
      },
    ],
  },
  "Candidate shares of the chip's time": {
    'A disc of gas to an impact': ['chipShares.gasToImpact', SHARES],
    'A globe to a town': ['chipShares.globeToTown', SHARES],
    'A town through its history': ['chipShares.townThroughHistory', SHARES],
    'The ground into a specimen': ['chipShares.groundToSpecimen', SHARES],
  },
  'What gives way, and in what order': {
    'The pictures above # a second, once # steps of pixels are not enough for them.': [
      'givesWay.morePictures',
      { 'above # a second': 'picturesPerSecond', 'once # steps': 'stepsFewer' },
    ],
    'In space, the size at which colour and light are worked, from that of the screen down to # x #.': [
      'givesWay.fullSize',
      { 'down to # x #': ['widthPixels', 'heightPixels'] },
    ],
    'Pixels inside the picture, down to # x #. Ink and names stay at the size of the screen.': [
      'givesWay.fewerPixels',
      { 'down to # x #': ['widthPixels', 'heightPixels'] },
    ],
    'A named mode at # pictures a second, reported as a result of its own.': [
      'givesWay.slowerMode',
      { 'at # pictures a second': 'picturesPerSecond' },
    ],
    'From one picture to the next': ['slowerMode.interval', AT_MOST],
    'The longest gap': ['slowerMode.longestGap', { 'None above # ms': 'atMostMs' }],
    'From an input to a change that is seen': ['slowerMode.answer', AT_MOST],
    'Chip work for one picture': ['slowerMode.chip', FOR_THE_CHIP],
  },
  Memory: {
    'Held on the chip': ['memory.chip', { '# MiB': 'atMostMiB' }],
    'Held in the page': [
      'memory.page',
      {
        '# MiB': 'atMostMiB',
        '# packed pages': 'packedPagesMiB',
        '# workers and scratch': 'workersMiB',
        '# the directory and indexes': 'indexesMiB',
        '# waiting to be handed over': 'waitingMiB',
        '# passing': 'passingMiB',
      },
    ],
    'A disc of gas to an impact': ['chipPeaks.gasToImpact', PEAKS],
    'A globe to a town': ['chipPeaks.globeToTown', PEAKS],
    'A town through its history': ['chipPeaks.townThroughHistory', PEAKS],
    'The ground into a specimen': ['chipPeaks.groundToSpecimen', PEAKS],
  },
  'The line': {
    'First useful picture, on a # Mbit/s line with a # ms round trip': [
      'line.firstPicture',
      {
        'on a # Mbit/s line with a # ms round trip': ['lineMbitPerSecond', 'roundTripMs'],
        '# s for #% of cold starts, within # MB': ['withinSeconds', 'forPercent', 'withinMB'],
      },
    ],
    'Bytes that are asked for while travelling': [
      'line.travelling',
      {
        'At most # MB over any # s': ['burstMB', 'burstSeconds'],
        'which is # MB a second': 'perSecondMB',
        'Up to # MB of them may come at once': 'atOnceMB',
      },
    ],
    'The first page of a thing just chosen': ['line.firstPage', { '# KiB or less': 'atMostKiB' }],
    'A page with the coarse look of a map on earlier dates': ['line.looks', { '# KiB or less': 'atMostKiB' }],
    'A page with the outlines of a map': ['line.outlines', { '# KiB or less': 'atMostKiB' }],
    'A page with the lights of a catalogue': [
      'line.catalogue',
      { '# KiB or less': 'atMostKiB', '# lights or fewer': 'atMostLights' },
    ],
    'The page with the climate of a globe': [
      'line.climate',
      { '# KiB or less, and # maps or fewer': ['atMostKiB', 'atMostMaps'] },
    ],
    'The page with the rules for the ground of a globe': ['line.rules', { '# KiB or less': 'atMostKiB' }],
    'The page with the known ground of a globe': [
      'line.knownGround',
      { '# KiB or less, for all of its places and dates': 'atMostKiB' },
    ],
    'A page of the directory, once it is unpacked': [
      'line.pageOfDirectory',
      { '# KiB or less': 'atMostKiB' },
    ],
    'Dates on which the light of all that lies in a thing is told': [
      'line.lightByDate',
      { '# or fewer': 'atMostDates' },
    ],
    'Requests in a row to reach any page': [
      'line.requests',
      { '# from the root': 'fromTheRoot', '# for the first page': 'forTheFirstPage' },
    ],
    'Pages of the directory that a picture of # x # needs for one level, along one set of axes': [
      'line.directory',
      { 'a picture of # x #': ['widthPixels', 'heightPixels'], '# or fewer': 'atMostPages' },
    ],
    'Pages of the directory that it needs for the tiles of each map, over both levels that it mixes and all the plates in the map':
      ['line.directoryInAll', { '# or fewer': 'atMostPages' }],
    'Pages of the directory that it needs besides, for what stands on the ground': [
      'line.directoryOfLives',
      { '# or fewer': 'atMostPages' },
    ],
    'Pages with what stands on the ground, for one picture': ['line.stays', { '# or fewer': 'atMostPages' }],
    'At one power of ten a second, # levels pass each second': [
      'content.levels',
      { '# levels pass each second': 'perSecond' },
    ],
    'About # KB for each tile, all layers together, during a steady zoom': [
      'content.tile',
      { 'About # KB for each tile': 'aboutKB', 'levels of about # tiles': 'tilesInView' },
    ],
    'A descent of # levels lasts # s and can bring # MB': [
      'content.descent',
      { 'of # levels lasts # s and can bring # MB': ['levels', 'seconds', 'bringsMB'] },
    ],
    'A thing that grows from # to # pixels at three doublings a second leaves # s, and at most about # MB can arrive in it':
      [
        'content.growing',
        {
          'from # to # pixels at # doublings': ['fromPixels', 'toPixels', 'doublingsPerSecond'],
          'leaves # s, and at most about # MB': ['leavesSeconds', 'bringsMB'],
        },
      ],
  },
  'The trials': {
    'Filling pixels': [
      'trials.filling',
      {
        'picture of # x #': ['widthPixels', 'heightPixels'],
        'reads # of what was drawn': 'reads',
        ...AT_MOST,
      },
    ],
    'Drawing many copies': [
      'trials.copies',
      { '# copies of a shape of # triangles': ['copies', 'triangles'], ...AT_MOST },
    ],
    'Reading bricks of gas': [
      'trials.gas',
      {
        '# steps along one ray': 'steps',
        'each square of # x # pixels': ['acrossARay', 'downARay'],
        'at # x #': ['widthPixels', 'heightPixels'],
        ...AT_MOST,
      },
    ],
    'Reading heights': [
      'trials.heights',
      {
        'ground of # tiles': 'tiles',
        'grid of # x # squares': ['acrossSquares', 'downSquares'],
        'reads # heights and # histories': ['readsHeights', 'readsHistories'],
        ...AT_MOST,
      },
    ],
    'Sending tiles to the chip': ['trials.sending', { '# MiB sent': 'sentMiB', ...AT_MOST }],
    'Building shaders from cold': ['trials.shaders', { '# shaders': 'shaders', ...AT_MOST }],
    'Reading back one pixel': ['trials.pixel', AT_MOST],
    'Unpacking in a worker': ['trials.unpacking', { 'page of # KiB': 'packedKiB', ...AT_MOST }],
    'Unpacking the ground of a picture': [
      'trials.ground',
      { '# packed pages of ground': 'pages', 'to # workers': 'workers', ...AT_MOST },
    ],
    'Drawing while the page is held': ['trials.held', { 'held for # ms': 'heldMs', ...AT_MOST }],
    'A first picture from cold': ['trials.first', { 'uses # new shaders': 'shaders', ...AT_MOST }],
  },
  'Fast time, and flashing': {
    'Motion keeps its strength': [
      'fastTime.motionKept',
      {
        'Up to # of the pictures shown each second': 'upToShare',
        '# cycles at # pictures a second': ['cycles', 'atPicturesPerSecond'],
      },
    ],
    'Motion is gone': [
      'fastTime.motionGone',
      {
        'Above # of the pictures shown each second': 'aboveShare',
        '# cycles at #': ['cycles', 'atPicturesPerSecond'],
      },
    ],
    'A change of brightness over more than a quarter of the picture': [
      'fastTime.brightness',
      {
        'over more than a # of the picture': 'overShare',
        'Fades from # cycles a second, and is gone by #': ['fadesFromCycles', 'goneByCycles'],
      },
    ],
    'What a picture is about, and the light over the ground under the eye': [
      'fastTime.standsStill',
      { 'up to # round a second, and has come to a stand by #': ['fromRounds', 'toRounds'] },
    ],
    'Whatever else goes round': [
      'fastTime.becomesRing',
      { 'between # and # rounds a second': ['fromRounds', 'toRounds'] },
    ],
    'The hour under the eye, over a ground that stands still': [
      'fastTime.hour',
      { '# degrees past noon': 'degreesPastNoon' },
    ],
    'The sky behind a globe': [
      'fastTime.evenSky',
      { 'up to a day in # s of watching': 'fromSeconds', 'from a day in # s on': 'bySeconds' },
    ],
    'A mark for a passed happening': [
      'fastTime.passedMark',
      { 'within # second of watching': 'withinSeconds' },
    ],
    'A change of the pace': [
      'fastTime.paceChange',
      { 'A new pace comes in over # s': 'comesInSeconds', 'a pause over # s': 'pauseSeconds' },
    ],
    'The mark of something that begins or ends, while time runs': [
      'fastTime.comesAndGoes',
      { 'Comes out over # s of watching': 'seconds' },
    ],
    'Something that stands on the ground, while time runs': [
      'fastTime.tooShort',
      { 'lasts at least # s of watching': 'seconds' },
    ],
  },
  Pictures: {
    'Every mark in pixels counts in a picture # pixels high.': [
      'pictures.size',
      { 'in a picture # pixels high': 'highPixels' },
    ],
    'A jump at the handover of a crossing': ['pictures.jump', { '# pixel or less': 'atMostPixels' }],
    'A pinned point, against a high-precision answer': [
      'pictures.pin',
      { 'Drifts # pixel or less': 'atMostPixels' },
    ],
    'Light on the two sides of a crossing': ['pictures.light', { 'Within #%': 'withinPercent' }],
    'Strokes, through a zoom and a change of band': [
      'pictures.strokes',
      {
        'Stray # pixel or less for #% of cases': ['strayAtMostPixels', 'forPercent'],
        'None jumps more than # pixel': 'jumpAtMostPixels',
      },
    ],
    'A photograph on the software chip, against its last picture': [
      'pictures.photograph',
      { '# pixels differ': 'differingPixels', 'by even # step in # bits': ['bySteps', 'bits'] },
    ],
    'The same settled view, reached by different routes on one stack': [
      'pictures.sameView',
      { 'At least #% of pixels within # step in # bits': ['atLeastPercent', 'withinSteps', 'bits'] },
    ],
    'A tile counts as true in a settled picture': [
      'pictures.stretch',
      { 'Up to # times its own size': 'upToTimes' },
    ],
    'A tile that was not here in time': [
      'pictures.comesOut',
      { 'Begins to come out # s after': 'beginsAfterSeconds', 'Comes out over # s': 'seconds' },
    ],
    'The join between the stars and the ground': [
      'pictures.groundJoin',
      {
        'At a width of # radii of the body': 'atRadii',
        'disc is then # pixels across in a picture # pixels high': ['discPixels', 'highPixels'],
      },
    ],
    'The way in to a thing from what lies round it': [
      'pictures.wayIn',
      {
        'between # times and # times the distance': ['fromTimes', 'toTimes'],
        'is done at a #nd of that distance': 'topAtPartOf',
      },
    ],
    'A sample of matter that opens in what it lies in': [
      'pictures.sample',
      {
        'a width of # times its reach': 'opensAtReaches',
        'or of # times where it was cut out of a surface as one block': 'blockOpensAtReaches',
        'hides all of that at # times': 'hidesAtReaches',
      },
    ],
    'What lies under the middle of a picture, to go into it': [
      'pictures.underMiddle',
      {
        'from a width of # m': 'fromMetres',
        'a reach of # m or less': 'reachAtMostMetres',
        'more than a #th of the picture': 'crossesAtMostOneIn',
      },
    ],
    'The loop that samples of matter and strokes on water move on': [
      'pictures.beat',
      { '# s from one beat to the next': 'seconds', 'takes # steps in each second': 'drawingsASecond' },
    ],
    'What stands in front of the chosen thing': [
      'pictures.inFront',
      { 'whole up to # width of the picture in front': 'wholeTo', 'gone from # widths': 'goneFrom' },
    ],
    'What the eye would fly into': [
      'pictures.inTheWay',
      {
        'whole from # of its radii from the eye': 'wholeFromRadii',
        'gone at #': 'goneAtRadii',
        'in full where the way of the eye passes within # radius': 'inFullWithinRadii',
        'not at all from # radii on': 'notFromRadii',
        'once it lies # of its radius before the middle': 'beforeRadii',
      },
    ],
    'Perspective in space': ['pictures.perspective', { 'takes in # degrees': 'degrees' }],
    'Where the view flattens over a ball': [
      'pictures.flattens',
      { 'between a width of # and of # radii': ['fromRadii', 'toRadii'] },
    ],
    'Where the ground close by comes out of the picture from above': [
      'pictures.groundRises',
      { 'between a width of # and of # m': ['fromMetres', 'toMetres'] },
    ],
    'Where what covers that ground takes the place of the picture from above': [
      'pictures.coverShows',
      { 'between a width of # and of # m': ['fromMetres', 'toMetres'] },
    ],
    'Where ground that the engine makes itself goes over from the colours of its globe to its own': [
      'pictures.ownColours',
      { 'between a width of # and of # m': ['fromMetres', 'toMetres'] },
    ],
    'The sharpness of ground on a sharper screen': [
      'pictures.groundLevel',
      { 'a picture no more than # pixels high': 'atMostPixels' },
    ],
    'The tiles of one layer of a globe': [
      'pictures.tilesOfLayer',
      {
        'At most # where the view is flat': 'flat',
        '# where it has all of its depth': 'deep',
        'than # x # pixels': ['widthPixels', 'heightPixels'],
      },
    ],
    'A screen that can show more than # pictures a second': [
      'pictures.fastScreen',
      {
        'more than # pictures a second': 'moreThan',
        'up to #': 'upTo',
        'the chip needs no more than # ms': 'chipAtMostMs',
      },
    ],
    'What a click leaves over': [
      'pictures.leftOver',
      {
        'gone at a #th of the width of the click, and at # times that width': ['partOf', 'times'],
        'for as long as more than a #th of it still counts': 'dragAnewAtPartOf',
      },
    ],
    'A drag': [
      'pictures.drag',
      {
        'While the hand goes # width, the picture turns by no more than # degrees': [
          'widths',
          'atMostDegrees',
        ],
      },
    ],
    'The wheel': ['pictures.wheel', { '# pixels of it change the width by #%': ['pixels', 'percent'] }],
    'The wheel over a ground': [
      'pictures.pointer',
      {
        'comes in between a width of # and of # radii': ['inFromRadii', 'inToRadii'],
        'up to # degrees from the middle of the disc': 'edgeDegrees',
        'goes again between a width of # and of # radii': ['outFromRadii', 'outToRadii'],
        'Between # and # m it begins': ['middleFromMetres', 'middleToMetres'],
        'each time the width halves, # of its way is left': 'halvingLeaves',
      },
    ],
    'The glide': [
      'pictures.glide',
      {
        '#% of a move is done after # s': ['percent', 'afterSeconds'],
        'The last #% goes at once': 'lastPercent',
      },
    ],
    'What was picked': ['pictures.picked', { 'no more than # times as far from the eye': 'timesAsFar' }],
    'A flight': [
      'pictures.flight',
      {
        'It takes # s': 'seconds',
        '# s more for each # doublings of the way': ['moreSeconds', 'doublings'],
        'up to # s': 'atMostSeconds',
      },
    ],
    'A straight flight to something in space': [
      'pictures.straight',
      {
        'Half of the way round takes # s': 'turnsInSeconds',
        'once #% of that time is over': 'setsOffAtPercent',
        'by # degrees each time that its distance doubles or halves': 'degreesADoubling',
      },
    ],
    'Where a flight arrives': [
      'pictures.arrival',
      {
        '# radii from the middle of a ball': 'radii',
        '# degrees beside the line to its brightest lamp and # degrees over it': [
          'degreesBesideLamp',
          'degreesOverLamp',
        ],
        'Where rings go round it, # degrees over the side of them that the lamp shines on':
          'degreesOverRings',
        'What is no ball reaches over #% of the picture': 'percentOfPicture',
        'from # degrees or more over its level': 'degreesOverLevel',
      },
    ],
    'The end of the ruler on a date': [
      'pictures.whole',
      {
        'Over the first #th of the doublings by which the whole grows, and over # of them at most': [
          'standsForPartOf',
          'standsForDoublings',
        ],
        'Over # doubling before that is over, and over as many after it': 'slowsForDoublings',
        'within # times of the end': 'goesAlongWithin',
      },
    ],
    'A change of pace': [
      'pictures.changeOfPace',
      {
        'It comes in over # s': 'comesInSeconds',
        'a pause over # s': 'stopsInSeconds',
        'it takes # s for half of the way round': 'turnsInSeconds',
        'it slows down over # s': 'endsInSeconds',
      },
    ],
    'Time from close by': [
      'pictures.closeBy',
      { 'evenly from # times the width that counts as close': 'fromTimes' },
    ],
    'A change of theme': ['pictures.changeOfTheme', { 'goes over into another in # s': 'seconds' }],
    'Something that stands on the ground': [
      'pictures.standing',
      { 'begins to come out at # pixels': 'fromPixels' },
    ],
    'Names drawn by the page in milestone 1': ['pictures.names', { 'At most #': 'atMost' }],
  },
};

/** The columns that say how a limit is worked out, how it is measured, and what was measured. Code reads no number there. */
const EXPLAINS = [
  'How it is measured',
  'Made of',
  'The sum',
  'What changes beyond it',
  'Laptop A',
  'Laptop B',
];

/** The headings with a table that holds no limit. */
const NO_LIMITS = ['The two measure laptops', 'Still to be given a limit'];

const WHERE = 'The words that code knows a limit by are in tools/verify/limits.ts.';

/** Reads docs/limits.md into the names that code uses. */
export function limitsFrom(page: Page): Result<Record<string, Record<string, Entry>>> {
  const value: Record<string, Record<string, Entry>> = {};
  const faults: string[] = [];
  const add = (place: string, line: number, { value: entry, faults: wrong }: Result<Entry>) => {
    const [table = '', name = ''] = place.split('.');
    value[table] = { ...value[table], [name]: entry };
    faults.push(...wrong.map((fault) => `:${line} ${fault} ${WHERE}`));
  };

  const missing = new Set(
    Object.entries(LIMITS).flatMap(([heading, rows]) =>
      Object.keys(rows).map((row) => `${heading} | ${row}`),
    ),
  );
  for (const { heading, passages, tables } of page.sections) {
    const known = LIMITS[heading] ?? {};
    for (const { words, line } of passages) {
      const limit = known[withoutNumbers(words)];
      if (limit) add(limit[0], line, readSentence(words, limit[1]));
      missing.delete(`${heading} | ${withoutNumbers(words)}`);
    }
    if (NO_LIMITS.includes(heading)) continue;
    for (const table of tables) {
      for (const row of table.rows) {
        const name = withoutNumbers(row.cells[0]?.words ?? '');
        const limit = known[name];
        if (limit) add(limit[0], row.line, readRow(table, row, limit[1], EXPLAINS));
        else faults.push(`:${row.line} has the limit "${name}", which has no name in code. ${WHERE}`);
        missing.delete(`${heading} | ${name}`);
      }
    }
  }
  for (const limit of missing) faults.push(` has lost the limit "${limit}". ${WHERE}`);
  return { value, faults };
}
