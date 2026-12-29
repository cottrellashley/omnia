// A crust that has closed over melted rock a short while ago. Its lava is black where it is young and grey where it is
// old. Much heat still comes up from below, so its cracks glow, and in its hollows lie lakes of lava. It takes 8 readings.
fn cooling_crust(spot: Spot) -> Skin {
  let drift = hills(1.9 * spot.at + 5.3, 1.9 * spot.pixel);
  let torn = hills_on_hills(23 * spot.at + 0.5 * drift.xyz, 23 * spot.pixel, 3, 0.22);
  let bent = TURNED * (spot.at + 0.016 * drift.xyz + 0.0016 * torn.xyz);
  let great = mud(3.1 * bent.yzx + 1.9, 3.1 * spot.pixel);
  let middle = mud(12 * bent + 6.2, 12 * spot.pixel);
  let small = mud(58 * TURNED * (spot.at + 0.004 * drift.zxy + 0.0007 * torn.yzx) + 3.7, 58 * spot.pixel);
  // What comes up does so in some places. There the crust is thin and torn, and elsewhere it holds but for a few cracks.
  let hot = smoothstep(-0.3, 0.45, drift.w + 0.16 * torn.w);
  let lake = smoothstep(0.46, 0.58, drift.w - 0.2 * torn.w);
  let open = max(
    exp(-great.x / (0.008 + 0.012 * hot)) * (0.62 + 0.38 * hot),
    max(exp(-middle.x / (0.006 + 0.02 * hot)) * (0.22 + 0.7 * hot), exp(-small.x / (0.006 + 0.03 * hot)) * 0.75 * hot * hot),
  );
  let heat = saturate(max(open, lake * (0.55 + 0.35 * exp(-small.x / 0.1))));
  // Each floe has an age of its own, and lava greys as it lies there.
  let age = saturate(0.5 * great.z + 0.42 * middle.z + 0.12 * small.z - 0.45 * hot + 0.5 * torn.w);
  var skin = matt(mix(vec3f(0.017, 0.015, 0.0145), vec3f(0.16, 0.135, 0.115), age * age) * (1 - 0.9 * heat));
  // A floe is thickest in its middle, and so it sinks toward its cracks.
  skin.leans = (0.12 * torn.xyz) * (1 - heat);
  skin.gives = glow(heat);
  return skin;
}
