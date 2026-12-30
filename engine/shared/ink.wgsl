// The ink on what stands on the ground: a line round a thing where it ends before what lies behind it, and a finer one
// where two of its sides meet. It is laid over the light that is worked out already, and it knows nothing of colours or
// lamps.

struct Ink {
  // How wide the pen is, in pixels.
  pen: f32,
  // How long a metre is, in widths.
  metre: f32,
  // How strong the ink is, from 0 to 1.
  strong: f32,
  // How far the ground has risen out of the picture from above. Till it has, both sides of an edge look alike, so an edge
  // cuts a pixel for as much as that.
  risen: f32,
}

// How wide a crown is as a rule, in metres.
const A_CROWN = 9.0;

@group(0) @binding(0) var<uniform> eye: Eye;
@group(0) @binding(1) var<uniform> ink: Ink;
@group(0) @binding(2) var things: texture_2d<u32>;
@group(0) @binding(3) var rest: texture_2d<u32>;
@group(0) @binding(4) var depths: texture_depth_2d;

@vertex
fn whole(@builtin(vertex_index) corner: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(vec2u(corner << 1, corner) & vec2u(2)) * 2 - 1, 0, 1);
}

// What a pixel shows, as a flat piece.
struct Piece {
  thing: u32,
  // Which way it faces.
  faces: vec3f,
  // How far its middle lies toward the eye, in pixels, and how that changes for a pixel to the right and for one down.
  toward: f32,
  runs: vec2f,
  edge: Edge,
}

// What the ink finds out about a pixel.
struct Found {
  // How much of it the line round something nearer covers.
  line: f32,
  // How the edge of something nearer cuts it.
  cut: Cut,
}

// Gives how much ink lies on a pixel, three times over, and how an edge cuts the pixel.
@fragment
fn draw_ink(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let depth = textureLoad(depths, vec2u(pixel.xy), 0);
  let wide = pixel_at(toward_at(depth, eye), eye);
  let here = piece_at(pixel.xy, wide);
  let round = round_the_nearer(here, pixel.xy, wide, depth);
  // A ball and the ground on it have no faces, so they have no lines of their own.
  if here.thing < ON_GROUND || (here.thing & LAND) != 0 {
    return vec4f(vec3f(round.line * ink.strong), told_cut(come_in(round.cut)));
  }
  var line = 0.0;
  if is_rough(here) {
    // Its sides do not meet in lines.
  } else if here.edge.far < ink.pen + 0.5 {
    line = line_at_own_edge(here, pixel.xy, wide);
  } else {
    line = line_at_foot(here, pixel.xy, wide);
  }
  var cut = cut_by(here.edge);
  if cut.much == 0 { cut = round.cut; }
  return vec4f(vec3f(max(line, round.line) * ink.strong), told_cut(come_in(cut)));
}

fn come_in(cut: Cut) -> Cut {
  return Cut(cut.side, cut.much * ink.risen);
}

fn piece_at(at: vec2f, wide: f32) -> Piece {
  let pixel = vec2u(clamp(at, vec2f(0), eye.pixels - 1));
  let surface = unpacked(textureLoad(things, pixel, 0).r, textureLoad(rest, pixel, 0));
  let toward = toward_at(textureLoad(depths, pixel, 0), eye) / wide;
  // The ground has no faces, so it tells of no edge. What is drawn on it may lean, and it goes on evenly under that.
  let is_land = (surface.thing & LAND) != 0;
  var faces = surface.faces;
  if is_land { faces = hill_under(surface); }
  let runs = vec2f(-faces.x, faces.y) / max(faces.z, 0.04);
  let edge = edge_in(select(surface.spot.y, NO_EDGE_TOLD, is_land));
  return Piece(surface.thing, faces, toward, select(runs, vec2f(0), (surface.thing & ROUGH) != 0), edge);
}

fn is_rough(piece: Piece) -> bool {
  return (piece.thing & ROUGH) != 0;
}

// The line round everything that lies nearer to the eye than this pixel does. It lies beside the thing and not on it, so
// a thing that is hardly wider than the pen keeps its own colour.
fn round_the_nearer(here: Piece, at: vec2f, wide: f32, depth: f32) -> Found {
  let all = SIDES;
  let reach = u32(ceil(ink.pen));
  var found = Found(0, Cut(0, 0));
  for (var side = 0u; side < 4; side += 1) {
    for (var step = 1u; step <= reach; step += 1) {
      let aside = f32(step) * all[side];
      let place = at + aside;
      if any(place < vec2f(0)) || any(place > eye.pixels) { break; }
      // What is nearer to the eye has the greater depth.
      if textureLoad(depths, vec2u(place), 0) <= depth { continue; }
      let there = piece_at(place, wide);
      if there.thing < ON_GROUND { continue; }
      if here.thing < ON_GROUND && (there.thing & GOES_OVER) != 0 { continue; }
      // A surveyed surface and the procedural ground outside it can have different
      // depths at their common rim. The join is not the silhouette of a cliff.
      if (here.thing & LAND) != 0 && (here.thing ^ there.thing) == GOES_OVER { continue; }
      if (there.thing & THIN_AS_INK) != 0 { continue; }
      if step == 1 {
        let cut = cut_beside(there.edge, side);
        if cut.much > found.cut.much { found.cut = cut; }
      }
      // How far the edge of that thing lies from here. Where the thing does not say, it ends between two pixels.
      var far = f32(step) - 0.5;
      let told = -dot(there.edge.way, aside) - there.edge.far;
      if there.edge.far < NO_EDGE && abs(told - far) < 1 { far = told; }
      // Both are carried on to that edge. An even wall that runs away from the eye goes on there, and does not end.
      let border = normalize(aside) * clamp(far, 0, f32(step));
      let behind = there.toward + dot(there.runs, border - aside) - here.toward - dot(here.runs, border);
      let metres = select(behind * wide / ink.metre, 1000, here.thing == 0);
      let line = line_at_an_edge(metres, ink.pen * wide / ink.metre) * saturate(ink.pen + 0.5 - far);
      found.line = max(found.line, line * select(1, round_crowns(wide), is_rough(there)));
      break;
    }
  }
  return found;
}

// How much is left of the line round a crown. A crown is as wide as a house and has many more beside it, so at a few pixels
// each a wood would be nothing but lines. There its crowns tell what it is, and the shadows between them.
fn round_crowns(wide: f32) -> f32 {
  return mix(0.25, 1, smoothstep(3.0, 14.0, A_CROWN * ink.metre / wide));
}

// The line where the face goes over into another one of the same thing. The edge is known to a part of a pixel, and so is
// the line.
fn line_at_own_edge(here: Piece, at: vec2f, wide: f32) -> f32 {
  let beyond = floor(at + here.edge.way * (here.edge.far + 0.8)) + 0.5;
  if here.edge.is_thin || any(beyond < vec2f(0)) || any(beyond > eye.pixels) { return 0; }
  let there = piece_at(beyond, wide);
  if there.edge.is_thin { return 0; }
  let border = at + here.edge.way * here.edge.far;
  let behind = here.toward + dot(here.runs, border - at) - there.toward - dot(there.runs, border - beyond);
  // Where the two do not meet, one of them ends before the other, or something thin lies between them, such as the rim of
  // a roof. How far the edge lies is known to a small part of a pixel, and a steep face makes more of that.
  if abs(behind) > 0.3 + 0.06 * (length(here.runs) + length(there.runs)) { return 0; }
  // Where both sides tell of the edge, each of them has half of the line.
  let is_told_twice = there.thing >= ON_GROUND && there.edge.far < 1.5 && dot(there.edge.way, here.edge.way) < -0.5;
  let thick = select(ink.pen, ink.pen / 2, is_told_twice);
  return line_at_a_fold(here.faces, there.faces, wide / ink.metre) * saturate(thick + 0.5 - here.edge.far);
}

// The line where a wall goes into the ground, or into the roof of another house. No face ends there, so it is found from
// where the two meet, right under the pixel.
fn line_at_foot(here: Piece, at: vec2f, wide: f32) -> f32 {
  let far = ink.pen + 0.5;
  let beyond = floor(at + vec2f(0, far + 0.5)) + 0.5;
  if beyond.y > eye.pixels.y { return 0; }
  let there = piece_at(beyond, wide);
  if there.thing == 0 { return 0; }
  let under = beyond.y - at.y;
  let meets = (there.toward - there.runs.y * under - here.toward) / (here.runs.y - there.runs.y);
  if !(meets > 0 && meets < under) { return 0; }
  return line_at_a_fold(here.faces, there.faces, wide / ink.metre) * saturate(ink.pen + 0.5 - meets);
}
