// Old ice under snow: white, with blue where it is torn open. It takes 6 readings.
fn ice(spot: Spot) -> Skin {
  let slow = hills_on_hills(4.5 * spot.at, 4.5 * spot.pixel, 2, 0.15);
  let drift = hills_on_hills(150 * spot.at + 0.3 * slow.xyz, 150 * spot.pixel, 2, 0.16);
  // It tears where it slides, in long and narrow cells.
  let torn = smoothstep(0.02, 0.4, slow.w);
  let turned = TURNED * spot.at;
  let floes = mud(55 * turned + 0.35 * slow.xyz, 55 * spot.pixel);
  let cracks = mud(430 * turned.yzx + 0.35 * drift.xyz, 430 * spot.pixel);
  let deep = torn * max(smoothstep(0.06, 0.0, floes.x), 0.6 * smoothstep(0.08, 0.0, cracks.x));
  let snow = mix(vec3f(0.8, 0.835, 0.87), vec3f(0.68, 0.755, 0.82), smoothstep(-0.1, 0.5, slow.w + 0.4 * drift.w));
  var skin = matt(mix(snow, vec3f(0.3, 0.47, 0.6), 0.75 * deep) * (1 + 0.05 * drift.w + 0.05 * (floes.z - 0.5) * torn));
  skin.leans = 0.05 * slow.xyz + 0.05 * drift.xyz;
  skin.gloss = 0.3;
  return skin;
}
