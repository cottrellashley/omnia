// Clouds, as they lie over a body with clear air when it is seen from space. No source says where they lay at an hour, so
// they are a pattern that looks like weather: a belt along the equator, dry skies on both sides of it, and long fronts
// that wind round the storms further out. `share` says how cloudy it is, from 0 to 1. It takes 5 readings.
fn clouds(spot: Spot, share: f32) -> Skin {
  // Storms turn the air round them, the other way round in the south. What lies near one is wound up into a spiral.
  var at = spot.at;
  for (var storm = 0u; storm < WHIRLS; storm += 1) {
    let dice = strewn(vec3i(i32(storm), 11, 5));
    // They keep to the middle latitudes of both halves.
    let north = select(-1.0, 1.0, storm % 2 == 0) * (0.3 + 0.5 * dice.y);
    let turn = 6.2831853 * dice.x;
    let middle = vec3f(sqrt(1 - north * north) * vec2f(cos(turn), sin(turn)), north);
    let way = at - middle;
    let reach = 0.05 + 0.13 * dice.z;
    let near = dot(way, way) / (reach * reach);
    if near > 9 { continue; }
    let wound = sign(north) * 3.6 * exp(-1.6 * sqrt(near + 0.02));
    at = at * cos(wound) + cross(middle, at) * sin(wound) + middle * dot(middle, at) * (1 - cos(wound));
  }
  // The air streams along the hills of a slow pattern and not down them, which draws the clouds out into fronts.
  let slow = hills(1.35 * at + 3.7, 1.35 * spot.pixel);
  at += 0.055 * cross(at, slow.xyz);
  let stream = hills(vec3f(4.2, 4.2, 6.0) * at + 1.9, 4.8 * spot.pixel);
  at += 0.014 * cross(at, stream.xyz);
  let lie = hills_on_hills(vec3f(5.2, 5.2, 8.4) * at, 6 * spot.pixel, 3, 0.42);

  let far = abs(spot.north);
  let belt = 0.34 * exp(-pow(spot.north / 0.11, 2)) - 0.36 * exp(-pow((far - 0.4) / 0.17, 2)) + 0.16 * smoothstep(0.55, 0.8, far);
  let thick = lie.w + 0.55 * slow.w + 0.3 * stream.w + belt + 1.5 * share - 0.93;
  // A veil comes first, and then what no light goes through.
  let hides = 0.96 * (1 - exp(-3.4 * max(thick, 0) * max(thick, 0) - 0.55 * max(thick, 0)));
  return Skin(vec3f(0.8, 0.81, 0.82), 0, 0.012 * vec3f(5.2, 5.2, 8.4) * lie.xyz * saturate(3 * thick), hides, vec3f(0));
}
const WHIRLS = 9u;
