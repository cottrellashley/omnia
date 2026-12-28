import { describe, expect, test } from 'vitest';
import inkCode from '../apps/rig/shapes/ink.wgsl?raw';
import { FIELD, TRIANGLES_A_COPY } from '../apps/rig/shapes/surfaces.ts';
import limits from '../limits/limits.json' with { type: 'json' };
import gates from './gates.json' with { type: 'json' };

const { time, chipShares, memory, chipPeaks, line, content, fastTime, pictures, trials } = limits;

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

describe('the number of a trial comes from another limit', () => {
  test('what the chip draws has its part of the time of one picture', () => {
    const inks = Object.values(chipShares).map(({ inkMs }) => inkMs);
    expect(trials.filling.atMostMs).toBe(Math.min(...inks));
    expect(trials.gas.atMostMs).toBe(chipShares.gasToImpact.gasMs);
    // The other half of the time for surfaces is for everything else that stands in the picture.
    expect(trials.copies.atMostMs).toBe(chipShares.townThroughHistory.surfacesMs / 2);
    expect(trials.heights.atMostMs).toBe(chipShares.globeToTown.surfacesMs / 2);
  });

  test('what the engine does for one picture leaves half of its thread to the brain', () => {
    expect(trials.sending.atMostMs).toBe(time.brain.atMostMs / 2);
  });

  test('what a person waits for is no slower than the limit on that wait', () => {
    expect(trials.pixel).toMatchObject({
      atMostMs: time.answer.atMostMs,
      forPercent: time.answer.forPercent,
    });
    expect(trials.held).toMatchObject({ atMostMs: time.longestGap.atMostMs, forPercent: 100 });
    const [, unpacking] = /(\d+) ms to unpack/.exec(content.growing.theSum) ?? [];
    expect(trials.unpacking).toMatchObject({
      atMostMs: Number(unpacking),
      packedKiB: line.firstPage.atMostKiB,
    });
  });

  test('a first picture has what its limit leaves after the line', () => {
    const { lineMbitPerSecond, roundTripMs, withinMB, withinSeconds, forPercent } = line.firstPicture;
    // All that may come, and five round trips: three to reach the host, one for the page and one for its code.
    const onTheLine = (8000 * withinMB) / lineMbitPerSecond + 5 * roundTripMs;
    const left = 1000 * withinSeconds - onTheLine;
    expect(left).toBe(1900);
    expect(trials.shaders).toMatchObject({ atMostMs: 100 * Math.round(left / 200), forPercent });
    // What is still left after that is for unpacking the first pages.
    expect(trials.first).toMatchObject({ shaders: trials.shaders.shaders, forPercent });
    expect(left - trials.first.atMostMs).toBeGreaterThanOrEqual(4 * trials.unpacking.atMostMs);
  });
});

test('the trials draw what the page of limits says that they draw', () => {
  const { widthPixels, heightPixels } = time.chip;
  expect(trials.gas).toMatchObject({ widthPixels, heightPixels });
  expect(TRIANGLES_A_COPY).toBe(trials.copies.triangles);
  expect(trials.heights.downSquares).toBe(trials.heights.acrossSquares);
  expect(FIELD.tilesAcross ** 2).toBeGreaterThanOrEqual(trials.heights.tiles);
  expect(inkCode).toContain(`place < ${trials.filling.reads};`);
});
