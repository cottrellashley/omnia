// A cold giant of gas, deep blue: faint bands, a dark oval that rides in one of them, and white threads of frozen cloud
// high over it. It takes 4 readings.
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
  // Clouds gather in a few belts, and only here and there in those.
  let belts = smoothstep(0.16, 0.0, abs(abs(north + 0.08) - 0.55)) + 0.6 * smoothstep(0.07, 0.0, abs(north + 1.18));
  let high = smoothstep(0.12, 0.62, 1.1 * streaks + 0.22 * puffs + 0.45 * slow.w + 0.3 * brow - 0.1) * max(belts, brow);
  var colour = vec3f(0.036, 0.112, 0.385) * (1 + 0.3 * broad + 0.07 * streaks);
  colour = mix(colour, vec3f(0.018, 0.055, 0.21), 0.72 * oval);
  colour = mix(colour, vec3f(0.5, 0.58, 0.66), 0.8 * saturate(high));
  // Over the edge one looks through much haze, and that is paler.
  let along = 1 - spot.square;
  colour = mix(colour, vec3f(0.1, 0.225, 0.47), 0.55 * along * along);
  return matt(colour * pow(max(spot.square, 0.04), 0.2));
}
const OVAL = vec3f(0.875, 0.33, -0.354);
const OVAL_EAST = vec3f(-0.3529, 0.9357, 0);
const OVAL_NORTH = vec3f(0.3312, 0.1249, 0.9353);
