// Walls of brick. From afar such a wall is one wash with a little grain. Then its rows come in, then the tone of each
// brick, and at last each has a face with worn edges, and joints that lie back in a shade of their own.
//
// Where a brick lies and how it looks follow from its place in the wall and from the house alone. So the same brick is
// there at every visit, and nobody has to keep it.

// How high a row is and how long a brick, each with one joint, and how wide a joint is, in metres.
const ROW = 0.0677;
const BRICK = 0.2127;
const JOINT = 0.01;
// How far the mortar lies behind the faces of the bricks, and how round their corners are.
const BACK = 0.005;
const ROUND = 0.0045;
// One row of so many shows the short ends of its bricks. They hold the wall together.
const TIED = 6.0;

// The brick at a spot of a wall.
struct Laid {
  // Its number in the row, and the row.
  brick: vec2i,
  // How far inside its outline the spot lies, in metres. In a joint that is less than 0.
  inside: f32,
  // The way from the spot to the nearest edge of the brick: to one side, or up or down.
  way: vec2f,
  // Where the spot lies from the middle of the brick, and half of the size of the brick.
  off: vec2f,
  half: vec2f,
}

// `at` is a spot of the wall in metres, and `worn` says how much further out the outline of a brick runs there.
fn laid(at: vec2f, seed: i32, worn: f32) -> Laid {
  let row = floor(at.y / ROW);
  let is_tied = row - TIED * floor(row / TIED) == TIED - 1;
  let long = select(BRICK, BRICK / 2, is_tied);
  // Each row lies half a brick aside from the one under it, and nobody lays two of them quite alike.
  let half = select(0.5 * (row - 2 * floor(row / 2)), 0.5, is_tied);
  let aside = half * long + 0.03 * (strewn(vec3i(i32(row), seed, 3)).x - 0.5);
  let number = floor((at.x + aside) / long);
  let chance = strewn(vec3i(i32(number), i32(row), seed));
  let middle = vec2f((number + 0.5) * long - aside, (row + 0.5) * ROW) + 0.0035 * (chance.xy - 0.5);
  let off = at - middle;
  let turned = off + 0.02 * (chance.z - 0.5) * vec2f(off.y, -off.x);
  let size = (vec2f(long, ROW) - JOINT) / 2;
  let over = abs(turned) - size + ROUND;
  let inside = ROUND + worn - length(max(over, vec2f(0))) - min(max(over.x, over.y), 0);
  let way = select(vec2f(0, sign(turned.y)), vec2f(sign(turned.x), 0), over.x > over.y);
  return Laid(vec2i(i32(number), i32(row)), inside, way, turned, size);
}

// How much of a pixel lies on a brick.
fn on_brick(laid: Laid, pixel: vec2f) -> f32 {
  return saturate(laid.inside / dot(abs(laid.way), pixel) + 0.5);
}

// How a brick differs from the mean of its wall. A few were burnt darker than the others, and a few have stayed pale.
fn tone_of_brick(brick: vec2i, seed: i32) -> vec3f {
  let chance = strewn(vec3i(brick, seed + 57));
  var tone = vec3f(mix(0.8, 1.22, chance.x));
  if chance.y > 0.86 { tone *= vec3f(1.08, 1.15, 1.21); }
  if chance.y < 0.09 { tone *= vec3f(0.62, 0.6, 0.68); }
  return tone;
}

// Which side of a brick the eye meets that sees past its face to this spot of it: its upper side, or the one end that is
// turned to the eye.
fn side_seen(laid: Laid, on: OnWall) -> vec2f {
  let left = laid.half - laid.off * vec2f(sign(on.behind.x), 1);
  return select(vec2f(0, 1), vec2f(sign(on.behind.x), 0), left.x * on.behind.y < left.y * abs(on.behind.x));
}

// Lays bricks over a wall. Only a wall of a warm colour is built of them.
fn with_bricks(wall: Painted, on: OnWall) -> Painted {
  let warm = smoothstep(0.25, 0.45, (wall.colour.r - wall.colour.b) / max(wall.colour.r, 0.001));
  let much = warm * (1 - lost(on.pixel.y / ROW));
  if much == 0 { return wall; }
  let pixel = max(on.pixel.x, on.pixel.y);
  let near = 1 - smoothstep(0.0012, 0.004, pixel);
  let grain = hills_aslant(on.at / 0.045, f32(on.seed & 0xff), pixel / 0.045).w;
  var crumbs = vec4f(0);
  if near > 0 { crumbs = near * hills_aslant(on.at / 0.011, 7, pixel / 0.011); }
  let worn = 0.002 * grain + 0.002 * crumbs.w;

  // The eye comes down aslant. It meets the face of a brick, or past its edge the side of the next one, or the mortar.
  let face = laid(on.at, on.seed, worn);
  let back = on.at - BACK * min(on.behind, vec2f(3));
  let next = laid(back, on.seed, worn);
  let shown = on_brick(face, on.pixel);
  let side = (1 - shown) * on_brick(next, on.pixel);
  let mortar = 1 - shown - side;
  // The way from the mortar to the lamp may go through a brick.
  let hidden = on_brick(laid(back + BACK * way_to_lamp(on), on.seed, worn), on.pixel);
  let lamp = shown + side * lamp_on_side(side_seen(next, on), on) + mortar * (1 - hidden);

  // The bricks and what is seen of the mortar have the colour of the wall between them, so nothing changes as they come.
  let pale = mix(vec3f(0.46, 0.42, 0.36), wall.colour * 1.4 + 0.08, 0.3);
  let open = max(vec2f(JOINT) - BACK * min(abs(on.behind), vec2f(3)), vec2f(0)) / vec2f(BRICK, ROW);
  let brick = max((wall.colour - (open.x + open.y) * pale) / (1 - open.x - open.y), 0.6 * wall.colour);
  // Single bricks are told apart from nearer by than rows are.
  let known = 1 - lost(1.4 * on.pixel.x / BRICK);
  let tone = mix(vec3f(1), tone_of_brick(face.brick, on.seed), known);
  let other = mix(vec3f(1), tone_of_brick(next.brick, on.seed), known);
  // Water stands longest at the edges and has darkened them, and the worn rim turns to the lamp or away from it.
  let rim = near * exp(-max(face.inside, 0) / 0.0032);
  let worn_face = 1 - 0.22 * rim + 0.4 * rim * dot(face.way, on.lamp.xy);
  var colour = brick * (shown * tone * worn_face + 0.92 * side * other) + pale * (1 + 0.15 * grain) * mortar;
  if near > 0 { colour *= 1 + near * roughness(on, pixel, crumbs, 1 + mortar); }
  colour *= 1 - 0.92 * on.inked * line_round_brick(face, on);
  return Painted(
    mix(wall.colour, colour, much),
    wall.glass,
    wall.gives,
    wall.open * (1 - much * (0.25 * side + 0.45 * mortar)),
    wall.lamp * mix(1, lamp, much),
  );
}

// The pores and the grains of sand in clay or mortar, from about a centimetre down to a tenth of a millimetre. They are lit
// like small hills, and the deepest are dark. `crumbs` are the largest of them.
fn roughness(on: OnWall, pixel: f32, crumbs: vec4f, much: f32) -> f32 {
  let fine = hills_aslant(on.at / 0.0026, 11, pixel / 0.0026);
  let sand = hills_aslant(on.at / 0.0005, 13, pixel / 0.0005);
  let lit = dot(0.06 * crumbs.xy + 0.08 * fine.xy + 0.06 * sand.xy, -on.lamp.xy);
  let pores = 0.26 * smoothstep(0.35, 0.65, -crumbs.w) + 0.32 * smoothstep(0.35, 0.65, -fine.w);
  return much * (lit + 0.1 * crumbs.w + 0.12 * fine.w + 0.1 * sand.w) - pores;
}

// Hills on a wall. The pattern begins again after a few steps, and on a wall the eye would find that out. So the wall cuts
// through it aslant, and no two stretches of it are alike.
fn hills_aslant(at: vec2f, apart: f32, pixel: f32) -> vec4f {
  let one = hills(TURNED * vec3f(at, apart), pixel);
  return vec4f(one.xyz * TURNED, one.w);
}

// A line round a brick, from where a row is some pens high. The hand lifts the pen here and there.
fn line_round_brick(laid: Laid, on: OnWall) -> f32 {
  let known = smoothstep(8, 34, ROW / on.pen);
  if known == 0 { return 0; }
  let lifted = mix(0.15, 1, smoothstep(-0.2, 0.25, hills(vec3f(on.at / 0.16, 23), on.pen / 0.16).w));
  return known * lifted * (1 - smoothstep(0.35, 0.95, abs(laid.inside + 0.0006) / on.pen));
}
