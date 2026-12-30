// Apply the same site test to the crown, leaves, trunk and their shadows.
// Only generated woods can thin out on stone or above the tree line.
fn tree_growth(much: f32, stay: Stay, page: StaysPage, foot: vec3f, seed: u32) -> f32 {
  if much <= 0 || survey_grid.show_under == 0 || f32(page.ball) != survey_grid.thing || sureness_of(stay) != 5u {
    return much;
  }
  let axes = mat3x3f(survey_grid.x, survey_grid.y, survey_grid.z);
  let own = normalize(foot - survey_grid.middle) * axes;
  let ground = relief_at(own);
  let grade = max(length(ground.shape.xy), length(ground.broad));
  let treeline = mix(0.00056, 0.00006, smoothstep(0.36, 0.98, abs(own.z)));
  let stone = smoothstep(treeline - 0.000056, treeline + 0.000044, ground.shape.z / survey_grid.metres);
  let slope = smoothstep(0.08, 0.68, grade);
  let clearing = max(stone, slope * (1 - (1 - slope) * 0.16));
  let chance = share_of(seed, 2);
  let room = 1 - ground.weight * max(clearing, 0.64 * smoothstep(0.10, 0.42, grade));
  return much * smoothstep(0, 0.14, room - 0.86 * chance);
}
