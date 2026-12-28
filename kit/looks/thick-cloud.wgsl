// A body under cloud that never opens: cream, with broad and faint streaks that the wind has drawn into a V that lies on
// its side. It takes 4 readings.
fn thick_cloud(spot: Spot) -> Skin {
  let slow = hills(vec3f(1.6, 1.6, 3.2) * spot.at + 3.3, 2.6 * spot.pixel);
  let north = latitude_of(spot.at.z);
  // The wind is fastest over the middle, so what it carries lags behind toward the poles.
  let lag = 1.15 * abs(north);
  let round = vec2f(cos(lag), sin(lag));
  let at = vec3f(spot.at.x * round.x - spot.at.y * round.y, spot.at.x * round.y + spot.at.y * round.x, spot.at.z);
  let broad = hills(vec3f(1.3, 1.3, 4.6) * at + 0.12 * slow.xyz + 8.2, 4 * spot.pixel).w;
  let streaks = hills(vec3f(2.4, 2.4, 17) * at + 0.16 * slow.xyz + 2.7, 17 * spot.pixel).w;
  let threads = hills(vec3f(14, 14, 90) * at + 0.4 * slow.zxy, 90 * spot.pixel).w;
  let clear = smoothstep(0.0, 0.7, spot.square);
  let shade = clear * (0.62 * broad + 0.2 * streaks + 0.05 * threads);
  var colour = mix(vec3f(0.44, 0.348, 0.19), vec3f(0.56, 0.48, 0.305), smoothstep(-0.62, 0.55, shade));
  colour = mix(colour, vec3f(0.56, 0.51, 0.385), 0.7 * smoothstep(0.95, 1.3, abs(north)));
  return matt(colour * pow(max(spot.square, 0.04), 0.16));
}
