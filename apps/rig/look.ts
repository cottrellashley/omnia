import { openChip } from '../../engine/gpu/chip.ts';
import { seeBattery, seeRhythm } from './machine.ts';
import { isOnBattery, wrongRhythm } from './watch.ts';

/** One thing that the page sees of the laptop before a run, and what is wrong with it, if anything. */
export interface Sight {
  readonly what: string;
  readonly seen: string;
  readonly wrong?: string;
}

/** Looks at what would spoil a run, so that a person can mend it first. */
export async function lookAtLaptop(): Promise<Sight[]> {
  const [chip, screen, power] = [await lookAtChip(), await lookAtScreen(), await lookAtPower()];
  return [chip, screen, ...power];
}

async function lookAtChip(): Promise<Sight> {
  const what = 'The graphics chip';
  try {
    const { about, device } = await openChip();
    device.destroy();
    const { vendor, architecture, description, hasTimer, isSoftware } = about;
    const name = [vendor, architecture, description].filter((word) => word !== '').join(', ');
    const seen = `${name || 'The browser gives it no name'}. ${hasTimer ? 'It has a timer' : 'It has no timer'}`;
    if (isSoftware)
      return { what, seen, wrong: 'This is a software chip, and nothing can be measured on it.' };
    return { what, seen };
  } catch (error) {
    const wrong = error instanceof Error ? error.message : String(error);
    return { what, seen: 'None that this page can use', wrong: `${wrong} Open this page in Chrome.` };
  }
}

async function lookAtScreen(): Promise<Sight> {
  const rhythm = await seeRhythm(60);
  const wrong = wrongRhythm(rhythm);
  const refreshes = Math.round(1000 / rhythm.refresh);
  return { what: 'The screen', seen: `It refreshes ${refreshes} times a second`, ...(wrong && { wrong }) };
}

async function lookAtPower(): Promise<Sight[]> {
  const battery = await seeBattery();
  if (battery === undefined) return [];
  const what = 'The power';
  if (!isOnBattery(battery)) return [{ what, seen: 'The laptop is plugged in' }];
  return [{ what, seen: 'The laptop runs on its battery', wrong: 'Plug it in, or it will save power.' }];
}
