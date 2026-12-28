// Molten rock: a thin dark crust that breaks into rafts, with the glow of what lies under it in between. It takes 7
// readings.
fn molten(spot: Spot) -> Skin {
  let drift = hills(1.7 * spot.at + 0.9, 1.7 * spot.pixel);
  let torn = hills_on_hills(29 * spot.at + 0.5 * drift.xyz, 29 * spot.pixel, 2, 0.2);
  let bent = TURNED * (spot.at + 0.028 * drift.xyz + 0.0011 * torn.xyz);
  let great = mud(4.6 * bent, 4.6 * spot.pixel);
  let middle = mud(19 * bent.yzx + 2.9, 19 * spot.pixel);
  let small = mud(88 * bent.zxy + 6.1, 88 * spot.pixel);
  let tiny = mud(520 * (bent.yxz + 0.0009 * torn.zxy) + 1.3, 520 * spot.pixel);
  // Where much comes up from below the crust is young, thin and torn, and elsewhere it is thick and closed.
  let hot = smoothstep(-0.12, 0.5, drift.w + 0.1 * torn.w);
  let open = 0.012 + 0.05 * hot;
  let below = max(
    exp(-great.x / open) * (0.8 + 0.3 * hot),
    max(exp(-middle.x / (0.02 + 0.07 * hot)) * (0.35 + 0.55 * hot), exp(-small.x / (0.03 + 0.06 * hot)) * (0.15 + 0.5 * hot)),
  );
  // A skin of small scales swims on what is open, and it is darkest in the middle of each scale.
  let scales = smoothstep(0.02, 0.3, tiny.x);
  let heat = below * (1.12 - 0.5 * scales * (0.5 + tiny.z)) + 0.2 * hot * (1 - scales);
  // A closed crust still shows a little of the warmth under it.
  let warm = heat + 0.3 * hot * (1 - heat) * saturate(0.6 + torn.w);
  var skin = matt(mix(vec3f(0.1, 0.085, 0.077), vec3f(0.045, 0.037, 0.034), middle.z) * (1 + 0.6 * torn.w));
  skin.leans = 0.08 * torn.xyz * (1 - saturate(heat));
  skin.gives = glow(saturate(warm));
  return skin;
}

// The colour of something hot, from a dull red to a yellow that is nearly white.
fn glow(heat: f32) -> vec3f {
  let warm = heat * heat;
  return vec3f(2.4 * warm, 0.85 * warm * heat + 0.25 * warm * warm * warm, 0.3 * warm * warm * warm * warm);
}
