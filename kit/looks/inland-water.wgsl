// Surface module 0.34 0.73 1
// Suspended sediment and streaks of wind, filtered at the footprint of a pixel.
fn inland_water(spot: Spot) -> Skin {
  let currents = hills(165 * spot.at, 165 * spot.pixel);
  let streaks = hills((TURNED * spot.at) * vec3f(3700, 22000, 8800) + 0.4 * currents.xyz, 22000 * spot.pixel);
  let suspended = smoothstep(-0.6, 0.66, currents.w + 0.17 * streaks.w);
  var skin = matt(mix(vec3f(0.009, 0.046, 0.079), vec3f(0.046, 0.16, 0.18), suspended));
  skin.gloss = 0.89 + 0.055 * currents.w;
  skin.leans = 0.012 * currents.xyz + 0.017 * streaks.xyz;
  return skin;
}
