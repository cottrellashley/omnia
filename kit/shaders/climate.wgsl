// The climate of a place on a globe. `contract/climate-page.ts` says how its maps lie on the chip, and the brain reads the same
// numbers there in the same way. So whoever comes down to the ground finds what its colour told from afar.

// The two maps that a date lies between, and how far it has gone from the first over into the second.
struct ClimateMaps {
  before: u32,
  after: u32,
  gone: f32,
  // How far the colours of the land follow them, from 0 to 1. At 0 there are none.
  told: f32,
}

struct Climate {
  // How warm the coldest month of a year is, and the warmest one, in degrees Celsius.
  coldest: f32,
  warmest: f32,
  // How much rain falls in a year, in millimetres.
  rain: f32,
}

// `at`: a place on a ball of radius 1, along the axes of the ground as it lies when its plate has turned by 0.
fn climate_at(at: vec3f, maps: ClimateMaps) -> Climate {
  let across = atan2(at.y, at.x) / 6.2831853 + 0.5;
  let down = clamp(acos(clamp(at.z, -1, 1)) / 3.1415927, 0.5 / CELLS_DOWN, 1 - 0.5 / CELLS_DOWN);
  let before = textureSampleLevel(climates, round_again, vec2f(across, down), maps.before, 0);
  let after = textureSampleLevel(climates, round_again, vec2f(across, down), maps.after, 0);
  let told = 255 * mix(before, after, maps.gone);
  return Climate(told.x + COLDEST_TOLD, told.y + COLDEST_TOLD, 256 * told.z + told.w);
}
