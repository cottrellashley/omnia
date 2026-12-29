// The solids of a specimen as triangles. A chip draws those far faster than it asks each flat side of each solid, for every
// pixel of the square round it. So this finds which form is nearest wherever that is a solid. How it looks there is still
// asked of the solid itself, once for each pixel.

struct Face {
  @builtin(position) corner: vec4f,
  // How far before the middle of the picture it lies.
  @location(0) toward: f32,
  @location(1) @interpolate(flat) who: u32,
}

// `whose` says which sample, which piece and which copy. The corner says where it lies in the piece, and in which form.
@vertex
fn put_solid(@location(0) corner: vec4f, @builtin(instance_index) whose: u32) -> Face {
  var out: Face;
  out.corner = vec4f(0, 0, 0, 1);
  take_up(whose);
  let who = (whose & ~NTH) + (whose & NTH) * pieces[part].forms.y + u32(corner.w);
  let form = placed(who);
  if (form.home.w <= 0) { return out; }
  // What is too small to be seen is left out, as every other form is.
  var least = vec2f(1e9);
  var most = vec2f(-1e9);
  reached(form.from_end, &least, &most);
  if (max(most.x - least.x, most.y - least.y) <= BEGINS * picture.pixel) { return out; }

  let place = seen(form.home.xyz + form.home.w * turned(form.turn, corner.xyz));
  let away = 1 - picture.perspective * place.z;
  // Its depth is told pixel by pixel. So this one only has to lie within what is drawn.
  out.corner = vec4f(place.xy / picture.half, away / 2, away);
  out.toward = place.z;
  out.who = who;
  return out;
}

@fragment
fn found_solid(face: Face) -> Nearest {
  if (face.toward > TOO_NEAR) { discard; }
  return Nearest(face.who, nearness(face.toward));
}

// The lamp sees whatever lies before it, however near.
@fragment
fn shade_solid(face: Face) -> @builtin(frag_depth) f32 {
  return nearness(face.toward);
}
