// The same places, dates and reaches as the builder on the ground. A wash
// suggests groups of roofs between lines of open space. It owns no geometry.
// The source map always owns its rivers, roads, shores, ice and exact relief.

fn settlement_row(start: u32) -> vec4f {
  return bitcast<vec4f>(vec4u(table[start], table[start+1], table[start+2], table[start+3]));
}

// The same seeds as contract/seeds.ts, including signed quarter numbers.
fn town_seed(seed: u32, index: u32) -> u32 {
  var n = seed + (index+1u)*0x9e3779b9u;
  n = (n ^ (n >> 16u)) * 0x21f0aaadu;
  n = (n ^ (n >> 15u)) * 0x735a2d97u;
  return n ^ (n >> 15u);
}

// noiseAt(x,y,0.5) from kit/templates/typical/noise.ts. Work out the four
// corners of one face at once. The two faces have equal weight at half height.
fn town_slopes(bits: vec4u, x: vec4f, y: vec4f, z: f32) -> vec4f {
  var n = (bits ^ (bits >> vec4u(15))) * 0x2c1b3c6du;
  n = (n ^ (n >> vec4u(12))) * 0x3d4d51cbu;
  let k = (n ^ (n >> vec4u(15))) & vec4u(15);
  let a = select(y, x, k < vec4u(8));
  let b = select(select(vec4f(z), x, (k & vec4u(13)) == vec4u(12)), y, k < vec4u(4));
  return select(a, -a, (k & vec4u(1)) != vec4u(0)) + select(b, -b, (k & vec4u(2)) != vec4u(0));
}

fn town_noise(seed: u32, at: vec2f) -> f32 {
  let i = bitcast<vec2u>(vec2i(floor(at)));
  let bits = vec4u(seed) ^ ((i.xxxx + vec4u(0,1,0,1)) * 0x9e3779b1u)
    ^ ((i.yyyy + vec4u(0,0,1,1)) * 0x85ebca77u);
  let f = fract(at);
  let x = f.xxxx - vec4f(0,1,0,1);
  let y = f.yyyy - vec4f(0,0,1,1);
  let both = town_slopes(bits,x,y,0.5) + town_slopes(bits ^ vec4u(0xc2b2ae3du),x,y,-0.5);
  let t = f*f*f*(f*(f*6-15)+10);
  let rows = mix(both.xz,both.yw,t.x);
  return 0.5*mix(rows.x,rows.y,t.y);
}

// The builder bends a square net, then turns it around the first block.
// Undo that displacement at the sample, in units of one quarter.
fn corner_shift(seed: u32, ij: vec2u) -> vec2f {
  let n = town_seed(town_seed(seed,ij.x),ij.y);
  let draws = vec2u(town_seed(n,0u),town_seed(n,1u)) >> vec2u(8);
  return 0.17*(vec2f(draws)/8388608-1);
}

fn town_net(seed: u32, at: vec2f, winds: f32) -> vec2f {
  if winds == 0 { return at; }
  let bend = town_seed(seed,13u);
  let displaced = vec2f(town_noise(town_seed(bend,0u),at*2),town_noise(town_seed(bend,1u),at*2));
  let p = at - winds*(17.0/240.0)*displaced;
  let i = bitcast<vec2u>(vec2i(floor(p)));
  let f = fract(p);
  let n = town_seed(seed,12u);
  let bottom = mix(corner_shift(n,i),corner_shift(n,i+vec2u(1,0)),f.x);
  let top = mix(corner_shift(n,i+vec2u(0,1)),corner_shift(n,i+vec2u(1,1)),f.x);
  return p - winds*mix(bottom,top,f.y);
}

fn over_settlements(seen: FromAbove, start: u32, own: vec3f, pixel: f32, dated: Dated) -> FromAbove {
  let east = settlement_row(start);
  let north = settlement_row(start + 4);
  let at = 0.5 + abs(east.w) * vec2f(dot(own, east.xyz), dot(own, north.xyz));
  if any(at < vec2f(0)) || any(at >= vec2f(1)) { return seen; }
  let cell = vec2u(at * 16);
  var towns = table[start + 8 + cell.x + 16 * cell.y];
  if towns == 0 { return seen; }
  let fine = pixel * north.w;
  // Same signed distances as contract/reserves.ts, in quarters.
  var first = start + 264;
  var allowed = 1.0;
  if east.w < 0 {
    let count = table[first];
    first += 1;
    for (var i = 0u; i < count; i++) {
      let middle = settlement_row(first);
      let strip = settlement_row(first+4);
      let delta = (own-middle.xyz)*north.w;
      var room = length(delta) - middle.w;
      // A circular extent is where our survey ends. It has no visible
      // boundary in the world. Ease in the wash outside it over one more
      // radius. A strip is a real boundary (such as a park) and stays sharp.
      var apron = middle.w;
      if strip.w > 0 {
        apron = 0;
        let across = dot(delta,strip.xyz);
        let along = sqrt(max(0, dot(delta,delta)-across*across));
        room = max(abs(across)-middle.w,along-strip.w);
      }
      allowed = min(allowed,smoothstep(0,max(max(fine,0.001),apron),room));
      first += 8;
    }
    if allowed <= 0 { return seen; }
  }
  var best = 0.0;
  var closest = 1.0;
  var place = vec2f(0);
  var net = vec4f(0);
  var light = vec2f(0);
  var solid = 0.0;
  for (var step=0u; step<32 && towns!=0; step+=1) {
    let which = firstTrailingBit(towns);
    towns &= towns - 1;
    let row = first + 12 * which;
    let middle = settlement_row(row);
    let delta = (own - middle.xyz) * north.w;
    let distance = length(delta) / middle.w;
    if distance >= 1 { continue; }
    let right = settlement_row(row + 4);
    let town_plan = settlement_row(row + 8);
    let along = cross(middle.xyz, right.xyz);
    let local = vec2f(dot(delta, right.xyz), dot(delta, along)) / max(dot(own,middle.xyz),0.5);
    // The edge follows townOf.needs in east/north metres, before any street rotation.
    // Only the outer belt can be outside, even at the longest detour.
    var need = length(local) / middle.w;
    if need > 0.59 {
      let eastward = select(vec3f(0,1,0),normalize(vec3f(-middle.y,middle.x,0)),length(middle.xy)>0);
      let sheet = vec2f(dot(delta,eastward),dot(delta,cross(middle.xyz,eastward))) / max(dot(own,middle.xyz),0.5);
      let bay = town_noise(town_seed(u32(town_plan.w*16777216),1u),sheet*(240.0/520.0));
      need *= 1 + 0.45*saturate(0.5 + 0.8*bay);
    }
    let band = clamp((0.24+fine)/middle.w,0.05,0.48);
    let weight = right.w * (1 - smoothstep(1-band,1,need));
    if weight > best || (weight == best && need < closest) {
      closest = need;
      best = weight;
      place = local;
      net = town_plan;
      solid = 1 - smoothstep(0.04, 0.98, need);
      light = vec2f(dot(dated.lamp, right.xyz), dot(dated.lamp, along));
    }
  }
  best *= allowed;
  if best <= 0 { return seen; }
  let steep = smoothstep(0.10, 0.40, length(seen.rises));
  let cover = best * (1 - seen.buried) * (1 - steep) * (1 - seen.coarse);
  if cover <= 0.001 { return seen; }
  let seed = u32(net.w*16777216);
  let phase = 6 * net.w;
  let grove = hills(vec3f(place * 0.26, phase), fine * 0.26);
  let ward = hills(vec3f(place * 0.039, phase), fine * 0.039);
  // Read the plans sampled 0, 6 and 24 quarters along the original street.
  // Radius here is a distance on the sheet. Growing the town never moves a street.
  let radius = length(place);
  let plans = (vec3u(u32(net.z)) >> vec3u(0,8,16)) & vec3u(255);
  let bend = vec3f(plans >> vec3u(5))/7;
  let winds = mix(mix(bend.x,bend.y,smoothstep(0,6,radius)),bend.z,smoothstep(6,24,radius));
  let line = 1 - smoothstep(0.34, 0.87, fine);
  let pivot = vec2u(u32(net.x) & 4095u, u32(net.x)>>12u);
  var quarter = place + (vec2f(pivot)-2048)/(8*240);
  if line > 0 { quarter = town_net(seed,quarter,winds); }
  let cell_number = vec2i(floor(quarter));
  let words = strewn(vec3i(cell_number,i32(seed)));
  // Neighbouring quarters can use different generations of the plan. Choose
  // once at their centres so a change of spacing never cuts across a block.
  let from_origin = length(vec2f(cell_number)+0.5);
  let inner = select(plans.x,plans.y,words.y < smoothstep(0,6,from_origin));
  let plan = select(inner,plans.z,words.y < smoothstep(6,24,from_origin));
  // As in plan.ts, a straight district around an older winding town
  // follows one direction for three quarters each way.
  let group_index = vec2i(floor(vec2f(cell_number) / 3));
  let index = bitcast<vec2u>(select(cell_number, group_index, (plan >> 5u) == 0u));
  let block_seed = town_seed(town_seed(town_seed(seed,14u),index.x),index.y);
  let turned = (plan & 16u) != 0 && town_seed(block_seed,1u) < 0x80000000u;
  let block = select(fract(quarter),fract(quarter.yx),turned);
  let axis = select(light,light.yx,turned);
  let edge = min(block,1-block);
  let lane = 1 - smoothstep(0.026 - fine*0.48, 0.035 + fine*0.48, min(edge.x,edge.y));
  let rgb = vec3f((vec3u(u32(net.y)) >> vec3u(0,7,14)) & vec3u(127)) / 127;
  let free = f32(u32(net.y) >> 21u)/7;
  let clear = smoothstep(0.01 + 0.44 * solid, 0.48 + 0.34 * solid,
    grove.w + 0.45*ward.w + line*(words.z-0.5)*0.33 + free*0.08);
  // The regional roofs are already lit in the same space as the underlying map.
  // Retain differences between blocks while keeping the town's overall tint.
  let pigment = select(vec3f(0.215,0.142,0.105),rgb*rgb,net.y>0);
  let warm = smoothstep(0.016,0.16,rgb.x-rgb.z);
  let slate = pigment*mix(vec3f(0.46,0.52,0.63),vec3f(0.26,0.42,0.64),warm);
  let tile = pigment*mix(vec3f(1.27,1.23,1.18),vec3f(1.77,1.03,0.55),warm);
  let stone = mix(pigment,vec3f(0.27,0.21,0.19),0.29);
  let group = smoothstep(-0.31,0.44,grove.w + (net.w - 0.5)*0.40);
  let roofs = mix(mix(slate,tile,group),stone,0.22 + 0.15*solid);
  let masonry = mix(mix(slate,tile,words.x),stone,words.y*0.73);
  var paint = mix(roofs,masonry,line*0.83);
  // Long strips of roof group the same rows of plots as the first coarse solids.
  // As in bandsOf on the first level of solids, group narrow rows in strips.
  let count = min(4.0,select(4.0,f32(plan & 15u),plan != 0));
  let along = floor(block.y*count);
  let front = block.x * (2.0+floor(words.x*3.5));
  let wing = floor(front);
  let roof = strewn(vec3i(cell_number,i32(seed)+i32(5*along+wing)));
  let row = fract(block.y*count);
  let side = min(row,1-row);
  let detail = 1 - smoothstep(0.42,1.15,fine*count);
  let shade = saturate(0.55 + 1.2*axis.y*(row-0.5));
  let material = mix(mix(slate,tile,smoothstep(0.18,0.82,roof.x)),stone,roof.y*0.49);
  let detached = smoothstep(0.46,0.97,free);
  let street = mix(vec3f(0.078,0.055,0.045),vec3f(0.068,0.087,0.055),detached);
  let lit = material*(0.41+0.71*shade);
  // Leave gardens between detached houses and a narrower gap between terraces.
  let gap = detached * smoothstep(0.3-fine,0.53+fine,abs(fract(front)-0.5));
  let strip = mix(street,lit,(1-gap)*smoothstep(0.012,0.09+fine*count*0.38,side));
  let greens = mix(vec3f(0.039,0.086,0.048),seen.colour,0.37);
  // Average roof and street shade in the uncovered map as well. Shrinking
  // the details at distance should only remove contrast, not brighten a town.
  paint = mix(paint*0.68,strip,detail) * (0.76 + 0.24*ward.w + 0.13*grove.w);
  paint = mix(paint,greens,clear);
  let ink = mix(vec3f(0.053,0.042,0.032),vec3f(0.163,0.119,0.09),smoothstep(-0.35,0.35,ward.w));
  paint = mix(paint,ink,line*lane*0.84);
  var town = seen;
  // Stipple the base map. A continuous wall of bright roofs would erase
  // the existing neighbourhoods, in particular across woods and waterways.
  // Use the same place-bound noise and seed as the roof groups above.
  let opening = max(max(seen.lines.x, seen.lines.y), seen.ink);
  let settled = smoothstep(-0.47,0.27,grove.w + 0.52*ward.w + 0.26*(words.y-0.5));
  let strength = cover * (1 - saturate(opening)) * (1 - 0.85*leaves_in(seen.colour))
    * (0.1 + (0.32 + 0.08*solid)*settled);
  town.colour = mix(seen.colour,paint,strength);
  // Tight groups of roofs interrupt the slope of the ground below them.
  town.leans *= 1 - 0.57 * strength * (1 - clear);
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
