// A giant of gas under a deep haze: many soft bands in cream and honey, none of them wild. The haze is thickest where one
// looks along it, so toward the edge the bands go under. It takes 4 readings.
fn pale_gas(spot: Spot) -> Skin {
  let slow = hills(vec3f(3, 3, 7) * spot.at + 1.7, 5 * spot.pixel);
  let north = latitude_of(spot.at.z) + 0.004 * slow.w;
  // The bands have no two alike in width. A walk along one line through soft hills tells how each looks.
  let broad = hills(vec3f(0.9, 4.3, 3.3 * north + 0.75), 3.3 * spot.pixel).w;
  let narrow = hills(vec3f(5.7, 1.3, 17 * north + 2.4), 17 * spot.pixel).w;
  let threads = hills(vec3f(2.6, 2.6, 88) * spot.at + 0.6 * slow.w, 88 * spot.pixel).w;
  let clear = smoothstep(0.05, 0.75, spot.square);
  // The middle belt is the palest, and the poles are cooler and darker.
  let middle = smoothstep(0.3, 0.06, abs(north + 0.02));
  let shade = 0.62 * middle + clear * (0.8 * broad + 0.42 * narrow + 0.13 * threads);
  var colour = mix(vec3f(0.335, 0.252, 0.145), vec3f(0.475, 0.39, 0.25), smoothstep(-0.55, 0.65, shade));
  colour = mix(colour, vec3f(0.255, 0.235, 0.185), 0.75 * smoothstep(0.85, 1.4, abs(north)));
  return matt(colour * pow(max(spot.square, 0.04), 0.27));
}
