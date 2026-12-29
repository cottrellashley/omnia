// A body under clouds of melted rock, in air that is rock as well. It is as hot as a small star and gives light of its own:
// nearly white where one sees deep into it, and orange where its cloud stands high. It takes 6 readings.
fn glowing_cloud(spot: Spot) -> Skin {
  let edge = hills(vec3f(0.6, 0.6, 3.4) * spot.at + 4.1, 3.4 * spot.pixel);
  let slow = hills(vec3f(4.2, 4.2, 9) * spot.at + 2.7, 8 * spot.pixel);
  var at = spot.at + 0.03 * cross(spot.at, slow.xyz);
  let stir = hills(vec3f(15, 15, 30) * at, 24 * spot.pixel);
  at += 0.006 * cross(spot.at, stir.xyz);
  let bands = hills(vec3f(0.5, 0.5, 5.4) * at + 7.7, 5.4 * spot.pixel).w;
  let threads = hills_on_hills(vec3f(5, 5, 46) * at + 1.3, 46 * spot.pixel, 2, 0.45).w;
  let deep = smoothstep(-0.75, 0.75, 0.75 * bands + 0.3 * edge.w + 0.3 * threads + 0.12 * stir.w);
  var skin = matt(vec3f(0));
  // The higher and the cooler gas swallows more of it toward the edge.
  skin.gives = glow(mix(0.6, 1.0, deep)) * mix(0.36, 1.0, pow(max(spot.square, 0), 0.5));
  return skin;
}
