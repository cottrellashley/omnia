// A body under cloud of water that never opens: white heaps and great whirls, with grey hollows between them, drawn out into
// belts because it turns fast. It takes 9 readings.
fn white_cloud(spot: Spot) -> Skin {
  let slow = hills(vec3f(1.7, 1.7, 2.9) * spot.at + 1.7, 2.6 * spot.pixel);
  // To go across the slope of soft hills gives whirls, as for the bands of gas.
  var at = spot.at + 0.07 * cross(spot.at, slow.xyz);
  let stir = hills(vec3f(5.2, 5.2, 7.5) * at + 3.9, 6.5 * spot.pixel);
  at += 0.017 * cross(spot.at, stir.xyz);
  let belts = hills(vec3f(0.8, 0.8, 4.2) * at + 2.2, 4.2 * spot.pixel).w;
  let threads = hills_on_hills(vec3f(9, 9, 15) * at + 5.5, 15 * spot.pixel, 2, 0.5);
  // The heaps go along with the great whirls, but nothing draws them out.
  let heaps = hills_on_hills(37 * (spot.at + 0.006 * stir.xyz) + 8.1, 37 * spot.pixel, 3, 0.55);
  let high = 0.6 * belts + 0.34 * slow.w + 0.3 * threads.w + 0.42 * stir.w + 0.24 * heaps.w;
  let thick = smoothstep(-0.85, 0.55, high);
  var skin = matt(mix(vec3f(0.36, 0.37, 0.39), vec3f(0.92, 0.915, 0.9), thick) * pow(max(spot.square, 0.05), 0.1));
  skin.leans = 0.03 * stir.xyz + 0.022 * heaps.xyz;
  return skin;
}
