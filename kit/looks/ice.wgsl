// Old ice under snow: white, with blue where it is torn open. It never takes all of the light, or nothing of it would be
// seen in ink. It takes 8 readings.
fn ice(spot: Spot) -> Skin {
  let slow = hills_on_hills(4.5 * spot.at, 4.5 * spot.pixel, 2, 0.15);
  let drift = hills_on_hills(150 * spot.at + 0.3 * slow.xyz, 150 * spot.pixel, 2, 0.16);
  // It tears where it slides, in long and narrow cells.
  let torn = smoothstep(0.02, 0.4, slow.w);
  let turned = TURNED * spot.at;
  let floes = mud(55 * turned + 0.35 * slow.xyz, 55 * spot.pixel);
  let cracks = mud(430 * turned.yzx + 0.35 * drift.xyz, 430 * spot.pixel);
  // From lower down each stream of ice has rows of crevasses of its own, and the wind has laid the snow in long drifts.
  let crevasses = mud(vec3f(9000, 9000, 2600) * turned + 0.6 * drift.xyz, 9000 * spot.pixel);
  let blown = hills_on_hills(vec3f(5200, 5200, 21000) * spot.at + 0.8 * drift.xyz, 21000 * spot.pixel, 2, 0.25);
  let broken = smoothstep(-0.45, 0.25, drift.w);
  let deep = max(
    torn * max(smoothstep(0.06, 0.0, floes.x), 0.6 * smoothstep(0.08, 0.0, cracks.x)),
    broken * smoothstep(0.1, 0.085 - min(0.05, 9000 * spot.pixel), crevasses.x),
  );
  let snow = mix(vec3f(0.62, 0.66, 0.7), vec3f(0.47, 0.565, 0.655), smoothstep(-0.1, 0.5, slow.w + 0.4 * drift.w));
  // The brick of cells has pixels too. Where those are seen, a slab of ice would end in a torn edge, so it goes over softly.
  let slabs = 0.14 * smoothstep(0.004, 0.02, 9000 * spot.pixel);
  let shade = 1 + 0.12 * drift.w + 0.05 * (floes.z - 0.5) * torn + 0.2 * blown.w + slabs * (crevasses.z - 0.5) * broken;
  var skin = matt(mix(snow, vec3f(0.1, 0.29, 0.46), 0.85 * deep) * shade);
  skin.leans = 0.05 * slow.xyz + 0.05 * drift.xyz + 0.05 * blown.xyz;
  skin.gloss = 0.3;
  return skin;
}
