// Gas in bands that slide past each other, with whirls where they meet and storms that ride between them. It takes 10
// readings, and looks at 6 storms.
fn banded_gas(spot: Spot) -> Skin {
  // A whirl carries what lies round it along with it. To go across the slope of soft hills and never up or down gives
  // such whirls, as Bridson, Houriham and Nordenstam show in "Curl-Noise for Procedural Fluid Flow" (2007).
  // They are wild where one band goes over into the next, and faint in the middle of a band.
  let edge = hills(vec3f(0.37, 0.71, 3.1 * asin(clamp(spot.at.z, -1, 1)) + 1.9), 3.1 * spot.pixel);
  let wild = 0.35 + 0.95 * smoothstep(0.1, 1.1, abs(edge.z));
  let slow = hills(vec3f(5, 5, 8) * spot.at + 2.3, 7 * spot.pixel);
  var at = spot.at + 0.012 * wild * cross(spot.at, slow.xyz);
  let stir = hills(vec3f(17, 17, 26) * at, 22 * spot.pixel);
  at += 0.0042 * wild * cross(spot.at, stir.xyz);
  let curl = hills(vec3f(60, 60, 90) * at, 75 * spot.pixel);
  at += 0.0011 * wild * cross(spot.at, curl.xyz);

  // Storms turn the gas round them, the more the closer it is.
  var storm = 0.0;
  var rim = 0.0;
  var pale = 0.0;
  for (var which = 0u; which < 6; which += 1) {
    let one = STORMS[which];
    let middle = vec3f(cos(one.x) * cos(one.y), sin(one.x) * cos(one.y), sin(one.y));
    let east = vec3f(-sin(one.x), cos(one.x), 0);
    // Their own shape is nearly smooth, whatever the gas does round them.
    let way = mix(spot.at, at, 0.35) - middle;
    let aside = vec2f(dot(way, east), dot(way, cross(middle, east)));
    let away = length(aside / vec2f(1.7, 1)) / one.z;
    if away > 2.2 || dot(at, middle) < 0 { continue; }
    let near = smoothstep(2.2, 0.2, away);
    let turn = 2.6 * near * near * sign(one.y);
    let turned = vec2f(aside.x * cos(turn) - 1.7 * aside.y * sin(turn), aside.x * sin(turn) / 1.7 + aside.y * cos(turn));
    at += (turned.x - aside.x) * east + (turned.y - aside.y) * cross(middle, east);
    storm = max(storm, smoothstep(1.02, 0.72, away));
    rim = max(rim, smoothstep(0.75, 1.0, away) * smoothstep(1.5, 1.08, away));
    pale = max(pale, one.w * smoothstep(1.02, 0.72, away));
  }

  let north = asin(clamp(at.z, -1, 1));
  // The bands have no two alike in width. A walk along one line through soft hills tells how each looks.
  let band = hills(vec3f(0.37, 0.71, 3.1 * north + 1.9), 3.1 * spot.pixel);
  let thin = hills(vec3f(3.37, 4.71, 13 * north + 0.3), 13 * spot.pixel);
  // Long threads that the wind has drawn out, finer and finer.
  let threads = hills(vec3f(2.2, 2.2, 44) * at + 0.4 * slow.w, 44 * spot.pixel).w
    + 0.6 * hills(vec3f(9, 9, 160) * at + 5.1, 160 * spot.pixel).w;
  let puffs = hills_on_hills(150 * at, 150 * spot.pixel, 2, 0.4).w;
  let calm = smoothstep(1.2, 0.75, abs(north));
  let shade = calm * (1.15 * band.w + 0.45 * thin.w) + 0.42 * threads + 0.16 * curl.w + 0.1 * puffs + 0.2 * stir.w;

  let cream = vec3f(0.55, 0.485, 0.385);
  let ochre = vec3f(0.42, 0.29, 0.165);
  let brown = vec3f(0.215, 0.115, 0.06);
  var colour = mix(ochre, cream, smoothstep(-0.2, 0.5, shade));
  colour = mix(colour, brown, smoothstep(0.02, -0.6, shade));
  colour = mix(vec3f(0.27, 0.255, 0.24) * (1 + 0.5 * threads + 0.5 * curl.w), colour, 0.25 + 0.75 * calm);
  colour = mix(colour, vec3f(0.62, 0.57, 0.49), 0.65 * rim);
  let heart = mix(vec3f(0.4, 0.15, 0.07), vec3f(0.64, 0.6, 0.54), saturate(pale));
  colour = mix(colour, heart * (1 + 0.2 * curl.w), 0.85 * storm);
  // The haze over the clouds swallows more light toward the edge.
  return matt(colour * (1 + 0.12 * puffs + 0.25 * threads) * pow(max(spot.square, 0.05), 0.22));
}

// Where the storms ride: how far round, how far north, how large, and how pale.
const STORMS = array<vec4f, 6>(
  vec4f(0.7, 0.31, 0.105, 0.0),
  vec4f(2.9, -0.52, 0.045, 1.0),
  vec4f(3.4, -0.55, 0.038, 1.0),
  vec4f(-2.2, 0.62, 0.05, 1.0),
  vec4f(-0.6, -0.5, 0.04, 1.0),
  vec4f(-1.4, -0.21, 0.052, 0.4),
);
