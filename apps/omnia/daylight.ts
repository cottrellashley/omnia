import { sineAndCosine } from '../../contract/angles.ts';
import { type ExactDate, NANOSECONDS_A_SECOND, SECONDS_A_DAY } from '../../contract/time/dates.ts';

const DEGREE = Math.PI / 180;
const [TILT] = sineAndCosine(23.4);

/**
 * The circular orbit of pages/seasons.ts. March (2) starts the orbit, June (5) is the northern solstice.
 * Angles are in degrees. Hold declination fixed for a 24-hour turn. Daylight counts the Sun's centre
 * above a level horizon, with no refraction, terrain or twilight.
 */
export function daylight(latitude: number, month: number, hour: number) {
  const [season] = sineAndCosine((month - 2) * 30);
  const sinDeclination = TILT * season;
  const declination = Math.asin(sinDeclination) / DEGREE;
  const noon = 90 - Math.abs(latitude - declination);
  const midnight = Math.abs(latitude + declination) - 90;

  // Project the direction of the Sun onto the local vertical. The projection is zero at the horizon.
  const [up, level] = sineAndCosine(latitude);
  const mean = up * sinDeclination;
  const swing = level * Math.sqrt(1 - sinDeclination ** 2);
  const [, turn] = sineAndCosine((hour - 12) * 15);
  const altitude = turn === 1 ? noon : turn === -1 ? midnight : Math.asin(unit(mean + swing * turn)) / DEGREE;

  // At an equinox the Sun sits on the horizon at either pole. Use the 12-hour limit from lower latitudes.
  // Else handle both polar caps, including a single touch of the horizon, before dividing by the swing.
  let hours = 12;
  if (declination !== 0) {
    if (midnight >= 0) hours = 24;
    else if (noon <= 0) hours = 0;
    else hours = (24 / Math.PI) * Math.acos(unit(-mean / swing));
  }
  return { altitude, declination, hours, noon };
}

/** Roundoff near the zenith or polar circle can put a sine or cosine just outside the unit interval. */
function unit(value: number) {
  return Math.max(-1, Math.min(1, value));
}

const DAY = SECONDS_A_DAY * 1000;
const EPOCH = Date.UTC(2000, 0, 1);

/**
 * Cosmos counts from 2000-01-01 (content/cosmos/release.yaml). Use the modern calendar as in words.ts.
 * Season depends on UTC alone. Longitude advances mean solar time by one hour per 15 degrees east.
 * The scene uses its own elliptical orbit and may hold the lighting steady during fast playback.
 */
export function solarMoment({ day, nanoseconds }: ExactDate, longitude: number) {
  const start = EPOCH + day * DAY;
  if (start < Date.UTC(1583, 0, 1) || start >= Date.UTC(10000, 0, 1)) return;
  const fraction = nanoseconds / (NANOSECONDS_A_SECOND * SECONDS_A_DAY);
  // Shift each 21st to the first of the month so that the calendar supplies the exact interval to the next.
  const shifted = new Date(start - 20 * DAY);
  const index = shifted.getUTCMonth();
  const length = new Date(Date.UTC(shifted.getUTCFullYear(), index + 1, 0)).getUTCDate();
  const month = index + (shifted.getUTCDate() - 1 + fraction) / length;
  const hour = (24 * fraction + longitude / 15) % 24;
  return { month, hour: hour < 0 ? hour + 24 : hour };
}
