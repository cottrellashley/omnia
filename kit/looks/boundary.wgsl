// An annotation on the map. Its thin warm line is legible by night as well as by day.
fn boundary(spot: Spot) -> Skin {
  var line = matt(vec3f(0.34, 0.21, 0.045));
  line.gives = vec3f(0.84, 0.47, 0.09);
  return line;
}
