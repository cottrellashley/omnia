// Smoke, soot and dust that lie high over a ground and hide it: dark heaps that roll over one another, drawn out and wound up
// by the wind. Where it lies thin, a little shows of what is under it. It takes 8 readings.
fn smoke(spot: Spot) -> Skin {
  let slow = hills(vec3f(1.6, 1.6, 2.6) * spot.at + 6.2, 2.4 * spot.pixel);
  // To go across the slope of soft hills gives whirls, as for the bands of gas.
  var at = spot.at + 0.07 * cross(spot.at, slow.xyz);
  let stir = hills(vec3f(6.4, 6.4, 9.5) * at + 2.1, 8.4 * spot.pixel);
  at += 0.012 * cross(spot.at, stir.xyz);
  // What is wound up is drawn out as well, so a pixel covers more of it.
  let threads = hills_on_hills(vec3f(8, 8, 25) * at + 8.8, 40 * spot.pixel, 2, 0.5).w;
  let heaps = hills_on_hills(vec3f(29, 29, 36) * at + 4.4, 70 * spot.pixel, 4, 0.55);
  let high = 0.45 * slow.w + 0.42 * stir.w + 0.3 * threads + 0.34 * heaps.w;
  let thick = smoothstep(-0.85, 0.7, high);
  var skin = matt(mix(vec3f(0.03, 0.023, 0.018), vec3f(0.235, 0.182, 0.135), thick * sqrt(thick)));
  skin.leans = 0.03 * stir.xyz + 0.035 * heaps.xyz;
  skin.hides = mix(0.9, 1.0, smoothstep(-0.7, -0.1, high));
  return skin;
}
