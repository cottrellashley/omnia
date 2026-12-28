// A cold giant of gas, pale blue under thin haze: faint bands, a darker oval that rides in one of them, and white threads of
// frozen cloud high over it, more of them in the south. It takes 4 readings.
fn blue_gas(spot: Spot) -> Skin {
  let slow = hills(vec3f(3, 3, 6) * spot.at + 4.1, 5 * spot.pixel);
  let north = latitude_of(spot.at.z) + 0.012 * slow.w;
  let broad = hills(vec3f(2.9, 0.7, 2.7 * north + 3.1), 2.7 * spot.pixel).w;
  let streaks = hills(vec3f(3.2, 3.2, 30) * spot.at + 0.7 * slow.xyz, 30 * spot.pixel).w;
  let puffs = hills(vec3f(24, 24, 150) * spot.at + 0.5 * slow.zxy, 150 * spot.pixel).w;
  // The oval, twice as wide as it is high, with a bright cloud along its southern side.
  let aside = vec2f(dot(spot.at, OVAL_EAST), dot(spot.at, OVAL_NORTH)) / vec2f(0.2, 0.095);
  let faces = step(0, dot(spot.at, OVAL));
  let oval = faces * smoothstep(1.15, 0.6, length(aside));
  let brow = faces * smoothstep(0.5, 0.0, abs(length(aside + vec2f(0.1, 0)) - 1.22)) * smoothstep(-0.35, -1.0, aside.y);
  // Clouds gather in a few belts, no two of them alike, and only here and there in those.
  let belts = smoothstep(0.17, 0.0, abs(north + 0.67)) + 0.35 * smoothstep(0.09, 0.0, abs(north - 0.44))
    + 0.5 * smoothstep(0.06, 0.0, abs(north + 1.16));
  let gathers = smoothstep(-0.25, 0.55, slow.w);
  let high = smoothstep(0.16, 0.8, 1.05 * streaks + 0.26 * puffs + 0.3 * brow) * max(belts * gathers, brow);
  var colour = vec3f(0.128, 0.28, 0.455) * (1 + 0.2 * broad + 0.05 * streaks);
  colour = mix(colour, vec3f(0.08, 0.19, 0.35), 0.7 * oval);
  colour = mix(colour, vec3f(0.56, 0.64, 0.7), 0.75 * saturate(high));
  // Over the edge one looks through much haze, and that is paler.
  let along = 1 - spot.square;
  colour = mix(colour, vec3f(0.215, 0.37, 0.505), 0.5 * along * along);
  return matt(colour * pow(max(spot.square, 0.04), 0.22));
}
const OVAL = vec3f(0.875, 0.33, -0.354);
const OVAL_EAST = vec3f(-0.3529, 0.9357, 0);
const OVAL_NORTH = vec3f(0.3312, 0.1249, 0.9353);
