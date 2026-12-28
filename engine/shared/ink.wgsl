// The ink on what stands on the ground: a line where a thing ends before another, and a finer one where two of its sides
// meet. It is laid over the light that is worked out already, and it knows nothing of colours or lamps.

struct Ink {
  // How wide the pen is, in pixels.
  pen: f32,
  // How long a metre is, in widths.
  metre: f32,
}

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
  surface: Surface,
  // How far its middle lies toward the eye, in pixels, and how that changes for a pixel to the right and for one down.
  toward: f32,
  runs: vec2f,
}

@fragment
fn draw_ink(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let thing = textureLoad(things, vec2u(pixel.xy), 0).r;
  // The line lies on the nearer of two things, and on the ground itself there is none.
  if thing < ON_GROUND { return vec4f(0); }
  let depth = textureLoad(depths, vec2u(pixel.xy), 0);
  let wide = pixel_at(toward_at(depth, eye), eye);
  let here = piece_at(pixel.xy, wide);
  let edge = edge_in(here.surface.spot.y);
  var line = 0.0;
  if edge.far < ink.pen + 0.5 {
    line = line_at(here, pixel.xy, edge, wide);
  } else {
    line = line_at_foot(here, pixel.xy, wide);
  }
  return vec4f(INK, line * eye.drawn);
}

fn piece_at(at: vec2f, wide: f32) -> Piece {
  let pixel = vec2u(clamp(at, vec2f(0), eye.pixels - 1));
  let surface = unpacked(textureLoad(things, pixel, 0).r, textureLoad(rest, pixel, 0));
  let toward = toward_at(textureLoad(depths, pixel, 0), eye) / wide;
  let steep = max(surface.faces.z, 0.04);
  return Piece(surface, toward, vec2f(-surface.faces.x, surface.faces.y) / steep);
}

// The line at the edge of a face. The edge is known to a part of a pixel, and so is the line.
fn line_at(here: Piece, at: vec2f, edge: Edge, wide: f32) -> f32 {
  let beyond = floor(at + edge.way * (edge.far + 0.8)) + 0.5;
  if any(beyond < vec2f(0)) || any(beyond > eye.pixels) { return 0; }
  let there = piece_at(beyond, wide);
  // Both faces are carried on to the edge between them. An even wall that runs away from the eye is one there.
  let border = at + edge.way * edge.far;
  let behind = here.toward + dot(here.runs, border - at) - there.toward - dot(there.runs, border - beyond);
  let ends = select(line_at_an_edge(behind * wide / ink.metre, wide / ink.metre), 0.9, there.surface.thing == 0);
  let thickness = saturate(ink.pen + 0.5 - edge.far);
  if ends > 0.1 || behind < -2 { return ends * thickness; }
  // Where both sides tell of the edge, each of them has half of the line.
  let other = edge_in(there.surface.spot.y);
  let is_shared = there.surface.thing >= ON_GROUND && other.far < 1.5 && dot(other.way, edge.way) < -0.5;
  let half = select(thickness, saturate(ink.pen / 2 + 0.5 - edge.far), is_shared);
  return line_at_a_fold(here.surface.faces, there.surface.faces, wide / ink.metre) * half;
}

// The line where a wall goes into the ground, or into the roof of another house. No face ends there, so it is found from
// where the two meet, right under the pixel.
fn line_at_foot(here: Piece, at: vec2f, wide: f32) -> f32 {
  let far = ink.pen + 0.5;
  let beyond = floor(at + vec2f(0, far + 0.5)) + 0.5;
  if beyond.y > eye.pixels.y { return 0; }
  let there = piece_at(beyond, wide);
  if there.surface.thing == 0 { return 0; }
  let under = beyond.y - at.y;
  let meets = (there.toward - there.runs.y * under - here.toward) / (here.runs.y - there.runs.y);
  if !(meets > 0 && meets < under) { return 0; }
  return line_at_a_fold(here.surface.faces, there.surface.faces, wide / ink.metre) * saturate(ink.pen + 0.5 - meets);
}
