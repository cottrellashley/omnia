import { SEASON } from '../../contract/ground-by-date.ts';
import { type GroundAtDate, type Plan, SNOW_ACROSS, type SnowSeen } from '../../engine/plan/plan.ts';

/**
 * The same picture on a day on which snow lies on its land, or ice on its water, or both. The two do not come and go
 * together, because ice is longer behind the sun. The place has to lie more than five degrees north of the equator.
 */
export function inWinter(
  plan: Plan,
  { snow, ice, evened = 0 }: { readonly snow: boolean; readonly ice: boolean; readonly evened?: number },
  more: Partial<SnowSeen> = {},
): Plan {
  const { on } = plan.lands[0] ?? {};
  const ball = plan.things.find(({ thing }) => thing === on);
  if (on === undefined || !ball?.ball) throw new Error('This picture has no ground from close by.');
  const season = seasonWith(snow ? -0.3 : 0.3, ice ? -0.3 : 0.3);
  const dated: GroundAtDate = { lamp: [1, 0, 0], season, evened, lit: 0, ice: 0, sea: 0 };
  const seen = {
    face: 0,
    squares: 4096,
    first: [0, 0],
    // By the number in the middle snow lies while the sun stands south of the equator.
    numbers: Array.from({ length: SNOW_ACROSS ** 2 }, () => 128),
    ...more,
  } as const;
  const { at, radius } = ball;
  const own = plan.globes.find(({ of }) => of === on);
  const globe = own ?? { of: on, gone: 0, at, radius, axes: ball.ball.axes, layers: [] };
  return {
    ...plan,
    lands: plan.lands.map((land) => ({ ...land, snow: seen })),
    globes: [...plan.globes.filter((one) => one !== own), { ...globe, dated }],
  };
}

/** The season in which the lamp stood so high as it brought the snow of a day, and so high as it brought its ice. */
function seasonWith(forSnow: number, forIce: number): readonly [now: number, before: number] {
  const [snow, ice] = [2 * Math.PI * SEASON.snow, 2 * Math.PI * SEASON.ice];
  const apart = Math.sin(ice - snow);
  return [
    (forSnow * Math.sin(ice) - forIce * Math.sin(snow)) / apart,
    (forIce * Math.cos(snow) - forSnow * Math.cos(ice)) / apart,
  ];
}
