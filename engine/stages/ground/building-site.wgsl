// Each wall, roof and shadow uses the same footing. The generated houses in
// typical/page.ts carry the last value of SURENESS in contract/lives.ts.
const MADE_UP = 5u;

fn building_site(stay: Stay, page: StaysPage, standing: Placed) -> f32 {
  if survey_grid.show_under == 0 || f32(page.ball) != survey_grid.thing || sureness_of(stay) != MADE_UP {
    return 1;
  }
  let row = survey_grid.rows[0];
  if row.w <= 0 { return 1; }
  let axes = mat3x3f(survey_grid.x, survey_grid.y, survey_grid.z);
  let own = normalize(standing.foot - survey_grid.middle) * axes;
  let at = survey_uv(own) * row.x + row.yz;
  let entry = height_entry(0, vec2i(floor(at)));
  if entry < 0 { return 1; }
  // Test the neighbourhood on the broadest live grid. A road bank can be
  // steep in a level town, and one patch of a mountainside can be flat.
  let h = surveyed_height(fract(at) * 256, i32(entry) % 64);
  let high = smoothstep(0.00031, 0.00046, h / survey_grid.metres);
  let reach = 180.0;
  let step = reach * row.x / (6.2831853 * survey_grid.metres * max(0.01, length(own.xy)));
  var steep = 0.0;
  for (var i = 0; i < 4; i++) {
    let axis = select(vec2f(step,0), vec2f(0,step), i >= 2);
    let p = at + axis * select(1.0, -1.0, i % 2 == 0);
    let next = height_entry(0, vec2i(floor(p)));
    if next < 0 { continue; }
    let near = surveyed_height(fract(p) * 256, i32(next) % 64);
    let grade = abs(near - h) / reach;
    let slope = smoothstep(mix(0.14, 0.07, high), mix(0.30, 0.14, high), grade);
    steep = max(steep, 2 * fract(next) * slope);
  }
  return 1 - survey_grid.present * row.w * 2 * fract(entry) * steep;
}
