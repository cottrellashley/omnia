// Surface module 0.34 0.73 1
// Low suspended sediment, broad calm reaches and narrow streaks of wind. The pattern is
// anchored on the sphere and filtered at the footprint of a pixel, even over the horizon.
fn inland_water(spot: Spot) -> Skin {
  let p = spot.at;
  let width = spot.pixel;
  let slow = hills_on_hills(p * 86, 86 * width, 2, 0.28);
  let currents = hills_on_hills(590 * p + 0.6 * slow.xyz, 590 * width, 2, 0.25);
  let streaks = hills((TURNED * p) * vec3f(3700, 22000, 8800) + 0.4 * currents.xyz, 22000 * width);
  let suspended = smoothstep(-0.6, 0.66, slow.w + 0.37 * currents.w + 0.17 * streaks.w);
  var skin = matt(mix(vec3f(0.009, 0.046, 0.079), vec3f(0.046, 0.16, 0.18), suspended));
  skin.gloss = 0.89 + 0.055 * currents.w;
  skin.leans = 0.012 * currents.xyz + 0.017 * streaks.xyz;
  return skin;
}
