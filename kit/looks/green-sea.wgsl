// A sea under air without oxygen. Iron is dissolved in it, and makes it a dark green. Volcanoes stand out of it in long
// rows, black and brown, and nothing grows on them. It takes 11 readings.
fn green_sea(spot: Spot) -> Skin {
  var skin = sea_with(spot, IRON_WATER);
  let folds = hills(2.2 * spot.at + 14.2, 2.2 * spot.pixel);
  let row = smoothstep(0.17, 0.02, abs(folds.w)) * smoothstep(-0.4, 0.7, folds.y);
  let rough = hills_on_hills(19 * spot.at + 3.3, 19 * spot.pixel, 3, 0.26);
  let high = 0.66 * row + 0.62 * rough.w - 0.62;
  let land = smoothstep(0.0, 0.04 + 3 * spot.pixel, high);
  let ash = mix(vec3f(0.03, 0.027, 0.026), vec3f(0.15, 0.1, 0.07), smoothstep(0.02, 0.32, high + 0.12 * rough.w));
  var bare = matt(ash);
  bare.leans = 0.12 * rough.xyz;
  // Round the islands the water is shallow, and its green is lighter.
  skin.colour = mix(skin.colour, vec3f(0.024, 0.098, 0.052), 0.7 * smoothstep(-0.2, 0.0, high));
  return mixed(skin, bare, land);
}

const IRON_WATER = Water(vec3f(0.0045, 0.0265, 0.016), vec3f(0.0135, 0.066, 0.03));
