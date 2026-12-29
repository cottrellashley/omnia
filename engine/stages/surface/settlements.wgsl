// The same places, dates and reaches as the builder on the ground. A wash
// suggests groups of roofs between lines of open space. It owns no geometry.
// The source map always owns its rivers, roads, shores, ice and exact relief.

fn settlement_row(start: u32) -> vec4f {
  return bitcast<vec4f>(vec4u(table[start], table[start+1], table[start+2], table[start+3]));
}

fn over_settlements(seen: FromAbove, start: u32, own: vec3f, pixel: f32, dated: Dated) -> FromAbove {
  let east = settlement_row(start);
  let north = settlement_row(start + 4);
  let at = 0.5 + east.w * vec2f(dot(own, east.xyz), dot(own, north.xyz));
  if any(at < vec2f(0)) || any(at >= vec2f(1)) { return seen; }
  let cell = vec2u(at * 16);
  var towns = table[start + 8 + cell.x + 16 * cell.y];
  if towns == 0 { return seen; }
  let fine = pixel * north.w;
  var best = 0.0;
  var closest = 1.0;
  var place = vec2f(0);
  var seed = 0.0;
  var light = vec2f(0);
  var solid = 0.0;
  for (var step=0u; step<32 && towns!=0; step+=1) {
    let which = firstTrailingBit(towns);
    towns &= towns - 1;
    let row = start + 264 + 12 * which;
    let middle = settlement_row(row);
    let delta = (own - middle.xyz) * north.w;
    let distance = length(delta) / middle.w;
    if distance >= 1 { continue; }
    let right = settlement_row(row + 4);
    let along = settlement_row(row + 8);
    let local = vec2f(dot(delta, right.xyz), dot(delta, along.xyz));
    // Irregular suburbs fade into the actual terrain. Fixed wavelengths keep
    // districts in place when the extent changes, including on a rewind.
    let variation = hills(vec3f(local * 0.076, 6 * along.w), fine * 0.076).w;
    let need = distance * clamp(1.22 + 0.63 * variation, 1, 1.5);
    let weight = right.w * (1 - smoothstep(0.64, 1, need));
    if weight > best || (weight == best && need < closest) {
      closest = need;
      best = weight;
      place = local;
      seed = along.w;
      solid = 1 - smoothstep(0.04, 0.85, need);
      light = vec2f(dot(dated.lamp, right.xyz), dot(dated.lamp, along.xyz));
    }
  }
  if best <= 0 { return seen; }
  let steep = smoothstep(0.10, 0.40, length(seen.rises));
  let cover = best * (1 - seen.buried) * (1 - steep) * (1 - seen.coarse);
  if cover <= 0.001 { return seen; }
  let phase = 6 * seed;
  let grove = hills(vec3f(place * 0.26, phase), fine * 0.26);
  // A continuous bend breaks up long avenues without rotating the town
  // as it grows. Keep the lane width below its projected spacing.
  let ward = hills(vec3f(place * 0.039, phase), fine * 0.039);
  let course = place + 1.55 * ward.xw + 0.14 * grove.wz;
  let quarter = vec2f(course.x+0.22*course.y,course.y*0.79);
  let words = strewn(vec3i(vec2i(floor(quarter)), i32(seed * 65536)));
  let edge = abs(fract(quarter) - 0.5);
  let line = 1 - smoothstep(0.34, 0.87, fine);
  let lane = smoothstep(0.448 - fine*0.48, 0.451 + fine*0.48, max(edge.x,edge.y));
  let clear = smoothstep(0.07 + 0.24 * solid, 0.36 + 0.27 * solid, grove.w + 0.6*ward.w + line * (words.z - 0.5)*0.49);
  let slate = vec3f(0.095,0.112,0.139);
  let tile = vec3f(0.34,0.147,0.079);
  let stone = vec3f(0.42,0.348,0.255);
  let group = smoothstep(-0.31,0.44,grove.w + (seed - 0.5)*0.40);
  let roofs = mix(mix(slate,tile,group),stone,0.22 + 0.15*solid);
  let masonry = mix(mix(slate,tile,words.x),stone,words.y*0.84);
  var paint = mix(roofs,masonry,line*0.83);
  // Streets catch the light, one side of a block catches the shadow. Finer roof
  // rows and courtyards appear only when the projected spacing is readable.
  let count = vec2f(1+floor(2.9*words.y),2+floor(2.9*words.z));
  let blocks = quarter * count;
  let yard = fract(blocks + .5) - .5;
  let eaves = min(0.5-abs(yard.x),0.5-abs(yard.y));
  let detail = 1 - smoothstep(0.083,0.27,fine);
  let shade = saturate(0.55 + 1.5*dot(light,yard));
  let row = mix(vec3f(0.052,0.046,0.049),paint*(0.65 + shade),smoothstep(0,0.15,eaves));
  let greens = mix(vec3f(0.039,0.086,0.048),seen.colour,0.37);
  paint = mix(paint,mix(row,greens,smoothstep(0.25,0.38,eaves)),detail);
  paint = mix(paint,greens,clear);
  let ink = mix(vec3f(0.096,0.084,0.074),vec3f(0.52,0.41,0.28),smoothstep(-0.24,0.29,ward.w));
  paint = mix(paint,ink,line*lane*0.78);
  var town = seen;
  town.colour = mix(seen.colour,paint,cover*(0.84 + 0.10 * solid));
  return town;
}

// Regional land use. The four source cells enclosing the spot have two
// dated endpoints each. The atlas wraps east and west like the ground map.
fn worked_pair(at: u32, part: f32) -> vec2f {
  let ends = settlement_row(at);
  return mix(ends.xz, ends.yw, part);
}

fn over_fields(seen: FromAbove, start: u32, own: vec3f, pixel: f32, dated: Dated) -> FromAbove {
  let map = settlement_row(start);
  let area = settlement_row(start+4);
  let cover = area.x * (1-seen.buried) * (1-seen.coarse);
  if cover <= 0.001 { return seen; }
  let turns = vec2f(atan2(own.y,own.x), -asin(clamp(own.z,-1,1))) * 0.159154943;
  var here = (turns + vec2f(0.5,0.25)) * map.z - 0.5 - map.xy;
  here.x -= map.z*round((here.x-0.5*area.z)/map.z);
  if any(here < vec2f(0)) || any(here >= vec2f(area.z-1)) { return seen; }
  let left = start+8+2*(u32(here.x)+u32(here.y)*u32(area.z));
  let part = fract(here);
  let uses = mix(worked_pair(left,map.w),worked_pair(left+2*u32(area.z),map.w),part.y);
  let used = saturate(mix(uses.x,uses.y,part.x));
  // Terrain drives the distribution within the district. The long and
  // short marks stay on the globe, independent of the eye and date.
  let scale = area.y/1450;
  let fine = pixel*scale;
  let over = own*scale;
  let ridge = hills(over,fine);
  let wood = hills(TURNED * over * 4.1, fine * 4.1);
  let cells_here = mud(over*3.8+0.09*ridge.xyz, fine*3.8);
  let steep = smoothstep(0.022,0.155,length(seen.rises));
  let cool = leaves_in(seen.colour);
  let green = mix(vec3f(0.094,0.124,0.068), vec3f(0.031,0.083,0.054),cool);
  let treed = smoothstep(-0.30,0.26,ridge.w+0.45*wood.w);
  let grove = mix(seen.colour,green,(0.18+0.51*treed)*cool);
  let shade = clamp(1 + 0.22*wood.w + 0.18*ridge.w + dot(dated.lamp,wood.xyz)*0.042,0.59,1.47);
  var paint = grove*shade;
  if steep > 0.001 {
    let crest = mountains(TURNED * over * 0.65, fine * 0.65);
    let slope = crest.xyz - own * dot(own,crest.xyz);
    let crags = clamp(0.97 - dot(dated.lamp,slope)*0.16 + 0.27*wood.w,0.48,1.55);
    paint = mix(paint, mix(seen.colour, vec3f(0.166,0.155,0.13), 0.24)*crags, steep);
  }
  if used > 0 {
    let eligible = (1-steep)*(1-is_desert(seen.colour));
    let sown = eligible * smoothstep(0,0.08,used) * smoothstep(-0.055,0.055,used*0.84-0.075-cells_here.z+0.41*ridge.w);
    let season_here = lamp_stood(dated,LEAF_LAGS,own.z);
    let grain = smoothstep(0.20,0.85,cells_here.z+season_here*0.18+0.16*wood.w);
    let rows = mix(vec3f(0.093,0.127,0.062),vec3f(0.277,0.215,0.109),grain);
    let margin = smoothstep(0.006,0.078+fine, cells_here.x);
    let tilled = mix(green,rows,0.56+0.44*margin);
    paint = mix(paint,tilled*shade,0.57*sown);
  }
  var result = seen;
  result.colour = mix(seen.colour,paint,cover * (1-smoothstep(0.11,0.33,fine)));
  return result;
}
