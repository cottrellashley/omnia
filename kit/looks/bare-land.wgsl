// Land before the first plants: the same mountains, valleys and snow, in the colours of rock, gravel and wet clay. It takes
// 11 readings.
fn bare_land(spot: Spot) -> Skin {
  return land_with(spot, CLAY);
}

const CLAY = Covering(
  vec3f(0.31, 0.215, 0.13),
  vec3f(0.225, 0.155, 0.1),
  vec3f(0.15, 0.108, 0.076),
  vec3f(0.15, 0.108, 0.076),
  vec3f(0.2, 0.165, 0.135),
);
