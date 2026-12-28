// How bright the arms of a disc are at a place: a crest for each of them, and a weaker one between every two further out.
// They fade out toward the middle, and none is quite even. `round` is how far round the place lies from the nearest arm's
// start, in rounds, and `steps` how far outward, as a logarithm.
fn arm_light(number: f32, gap: f32, round: f32, steps: f32) -> f32 {
  let turn = 6.283185307179586;
  let uneven = 0.018 * sin(turn * (3 * round + 0.9 * steps)) + 0.012 * sin(turn * (7 * round - 1.7 * steps) + 2);
  let phase = turn * number * (round + uneven);
  let crest = exp(2.6 * (cos(phase) - 1));
  let between = 0.45 * smoothstep(0.0, 0.9, steps) * exp(4 * (cos(phase + 0.5 * turn + 0.8 * steps) - 1));
  let shows = smoothstep(-2.2, -0.7, steps);
  return 1 - gap * shows * (1 - min(crest + between, 1));
}
