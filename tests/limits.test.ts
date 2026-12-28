import { expect, test } from 'vitest';
import limits from '../limits/limits.json' with { type: 'json' };
import gates from './gates.json' with { type: 'json' };

const { time, chipShares, memory, chipPeaks, line, content, fastTime, pictures } = limits;

/** A number as docs/limits.md writes it, with so many places after the point. */
const written = (value: number, places: number) => Number(value.toFixed(places));

test.for(Object.values(chipShares))('the shares of the chip fill its time: $journey', (share) => {
  const { selectionMs, surfacesMs, gasMs, inkMs, reserveMs } = share;
  expect(written(selectionMs + surfacesMs + gasMs + inkMs + reserveMs, 1)).toBe(time.chip.atMostMs);
});

test.for(Object.values(chipPeaks))('what is held on the chip adds up, and fits: $journey', (peak) => {
  const { picturesMiB, parentMiB, mainMiB, arrivingMiB, lightMiB, indexesMiB, inFlightMiB } = peak;
  const total = picturesMiB + parentMiB + mainMiB + arrivingMiB + lightMiB + indexesMiB + inFlightMiB;
  expect(total).toBe(peak.totalMiB);
  expect(total + peak.spareMiB).toBe(memory.chip.atMostMiB);
});

test('what is held in the page adds up', () => {
  const { packedPagesMiB, workersMiB, indexesMiB, waitingMiB, passingMiB, atMostMiB } = memory.page;
  expect(packedPagesMiB + workersMiB + indexesMiB + waitingMiB + passingMiB).toBe(atMostMiB);
});

test('the limits on content follow from the line', () => {
  const { perSecondMB, burstMB, burstSeconds } = line.travelling;
  const { levels, tile, descent, growing } = content;
  expect(perSecondMB * burstSeconds).toBe(burstMB);
  expect(levels.perSecond).toBe(written(Math.log2(10), 1));
  expect(tile.aboutKB).toBe(written((1000 * perSecondMB) / (levels.perSecond * tile.tilesInView), 0));
  expect(descent.seconds).toBe(written(descent.levels / Math.log2(10), 1));
  expect(descent.bringsMB).toBe(written((perSecondMB * descent.levels) / Math.log2(10), 1));
  expect(growing.leavesSeconds).toBe(
    Math.log2(growing.toPixels / growing.fromPixels) / growing.doublingsPerSecond,
  );
});

test('the marks of fast time are the same as shares and as cycles', () => {
  for (const { cycles, atPicturesPerSecond, ...share } of [fastTime.motionKept, fastTime.motionGone]) {
    expect('upToShare' in share ? share.upToShare : share.aboveShare).toBe(cycles / atPicturesPerSecond);
  }
});

test('the join between the stars and the ground is the same as a width and as a disc', () => {
  const { atRadii, discPixels, highPixels } = pictures.groundJoin;
  expect((2 * highPixels) / discPixels).toBe(atRadii);
});

test('what a click leaves over takes as many doublings to go on the way in as on the way out', () => {
  expect(pictures.leftOver.partOf).toBe(pictures.leftOver.times);
});

test('a number that stands on the page of limits and on the page of gates is the same on both', () => {
  const { jump, pin, light, strokes, sameView, stretch } = pictures;
  const { journeys, lostDevice } = time;
  expect(gates[1]).toMatchObject({
    samePercent: sameView.atLeastPercent,
    withinSteps: sameView.withinSteps,
    bits: sameView.bits,
  });
  expect(gates[3]).toMatchObject({ stretchTimes: stretch.upToTimes });
  expect(gates[4]).toMatchObject({
    jumpPixels: jump.atMostPixels,
    driftPixels: pin.atMostPixels,
    lightPercent: light.withinPercent,
  });
  expect(gates[16]).toMatchObject({
    journeys: journeys.count,
    minutesEach: journeys.minutesEach,
    picturesPerSecond: journeys.picturesPerSecond,
  });
  expect(gates[18]).toMatchObject({
    overShare: fastTime.brightness.overShare,
    timesPerSecond: fastTime.brightness.goneByCycles,
  });
  expect(gates[19]).toMatchObject({ withinSeconds: lostDevice.withinSeconds });
  expect(gates[20]).toMatchObject({
    strayPixels: strokes.strayAtMostPixels,
    forPercent: strokes.forPercent,
    jumpPixels: strokes.jumpAtMostPixels,
    driftPixels: pin.atMostPixels,
  });
  expect(gates[23]).toMatchObject({
    requests: line.requests.fromTheRoot,
    firstPageRequests: line.requests.forTheFirstPage,
    firstPageKiB: line.firstPage.atMostKiB,
  });
});
