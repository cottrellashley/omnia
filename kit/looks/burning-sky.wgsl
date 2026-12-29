// A sky into which countless small stones fall back and burn up. It glows as an oven does, in clots and in threads. It takes
// 7 readings.
fn burning_sky(spot: Spot) -> Skin {
  let slow = hills(2.3 * spot.at + 3.7, 2.3 * spot.pixel);
  var at = spot.at + 0.035 * cross(spot.at, slow.xyz);
  let clots = hills_on_hills(15 * at + 1.9, 15 * spot.pixel, 2, 0.5);
  at += 0.004 * clots.xyz;
  let threads = hills_on_hills(vec3f(70, 70, 48) * at + 5.3, 62 * spot.pixel, 3, 0.6).w;
  let sparks = hills(330 * at.yzx + 2.2, 330 * spot.pixel).w;
  let heat = saturate(0.45 + 0.27 * slow.w + 0.36 * clots.w + 0.34 * threads + 0.16 * sparks);
  var skin = matt(vec3f(0.04, 0.026, 0.02));
  skin.gives = 0.8 * glow(heat);
  // Between its threads the ground shows, so that no front of it runs as a line.
  skin.hides = mix(0.12, 0.97, smoothstep(0.22, 0.62, heat));
  return skin;
}
