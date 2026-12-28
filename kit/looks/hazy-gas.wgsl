// A cold giant of gas under an even haze: pale green blue, nearly without a mark, and a little brighter toward one pole.
// It takes 2 readings.
fn hazy_gas(spot: Spot) -> Skin {
  let north = latitude_of(spot.at.z);
  let broad = hills(vec3f(1.9, 3.7, 2.1 * north + 0.4), 2.1 * spot.pixel).w;
  let threads = hills(vec3f(2.4, 2.4, 46) * spot.at + 2.2, 46 * spot.pixel).w;
  let clear = smoothstep(0.1, 0.8, spot.square);
  var colour = vec3f(0.262, 0.45, 0.485) * (1 + clear * (0.075 * broad + 0.018 * threads));
  colour = mix(colour, vec3f(0.42, 0.55, 0.56), 0.6 * smoothstep(0.55, 1.05, north));
  return matt(colour * pow(max(spot.square, 0.04), 0.24));
}
