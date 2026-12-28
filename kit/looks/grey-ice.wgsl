// Old ice under dust, as on the moons of planets far out: grey, struck all over, and bright only where that was not long ago.
fn grey_ice(spot: Spot) -> Skin {
  let grey = vec3f(0.36, 0.35, 0.338);
  return struck(spot, Struck(grey, grey, vec3f(0.42, 0.425, 0.425), 0));
}
