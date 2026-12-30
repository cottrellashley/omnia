// Water over the flooded edge of a continent, no more than some 200 m deep: the pale ground and the green life in it shine
// through. It takes 6 readings.
fn shallow_sea() -> Water {
  return SHALLOW_WATER;
}

const SHALLOW_WATER = Water(vec3f(0.008, 0.045, 0.069), vec3f(0.04, 0.138, 0.143));
