// A body that lies whole in orange haze: no ground, no cloud, only one half a little darker than the other, and a cap of
// darker haze over one pole. It takes 1 reading.
fn orange_haze(spot: Spot) -> Skin {
  let slow = hills(vec3f(1.2, 1.2, 3.4) * spot.at + 6.1, 3 * spot.pixel).w;
  let north = spot.at.z + 0.03 * slow;
  var colour = mix(vec3f(0.44, 0.235, 0.05), vec3f(0.36, 0.18, 0.036), smoothstep(-0.12, 0.3, north));
  colour = mix(colour, vec3f(0.23, 0.12, 0.034), 0.6 * smoothstep(0.86, 0.95, north));
  return matt(colour * (1 + 0.05 * slow) * pow(max(spot.square, 0.04), 0.33));
}
