// Authored surveys keep their own cover. In rough country let the actual
// hillsides, their vegetation, water and snow show between individual assets.
fn visible_cover(at:vec2f) -> f32 {
  if survey_grid.show_under==0 { return 1; }
  var survey = 0.0;
  for(var i=0u;i<rims.many;i++){
    let one = rims.each[i];
    if one.survey > 0 {
      let here = on_level_ground(at,one.ball);
      let left = left_at(here,Rim(one.middle,one.rim_begins,one.rim_ends));
      survey = max(survey,one.survey*left);
    }
  }
  if survey>=1 { return 1; }
  let middle = survey_grid.middle;
  let axes = mat3x3f(survey_grid.x,survey_grid.y,survey_grid.z);
  let own = normalize(on_level_ground(at,middle) - middle)*axes;
  let ground = relief_at(own);
  let grade = max(length(ground.broad),length(ground.shape.xy));
  let up = ground.shape.z/survey_grid.metres;
  // Do not mistake a bench on a cliff or a bowl between ridges for a
  // lowland farm. Check a fixed distance along both axes across tile edges.
  let across = survey_uv(own);
  let reach = 0.000058;
  let step = reach/(6.2831853*max(0.01,length(own.xy)));
  let row = survey_grid.rows[0];
  let middle_at = across*row.x + row.yz;
  var rough = grade;
  for (var i=0; i<4 && row.w>0; i++) {
    let delta = select(vec2f(step,0),vec2f(0,step),i>=2)*select(1.0,-1.0,i%2==0);
    let p = middle_at + delta*row.x;
    let entry = height_entry(0,vec2i(floor(p)));
    if entry<0 { continue; }
    let neighbour = surveyed_height(fract(p)*256,i32(entry)%64);
    rough = max(rough,2*fract(entry)*abs(neighbour/survey_grid.metres-up)/reach);
  }
  let upland = smoothstep(0.00023,0.00036,up);
  let wild = max(upland,smoothstep(0.014,0.068,rough));
  // Keep the dated parent visible while the finer reading is in flight.
  return 1 - mix(0.58,wild,ground.weight)*(1-survey);
}
