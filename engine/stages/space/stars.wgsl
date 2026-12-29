// Draws each point of light: a bright core, and round it a wide faint glare. That a point has these two, and that its size
// goes by the light that arrives, is taken from OpenSpace (modules/space/shaders/star_fs.glsl). A galaxy that comes near
// enough to have a size is drawn as a small leaning disc.

struct Drawn {
  @builtin(position) place: vec4f,
  // From the middle of the point, in reaches of its core. For a galaxy in its radii, along its two axes.
  @location(0) off: vec2f,
  // The light of its core, and that of its glare.
  @location(1) @interpolate(flat) core: vec3f,
  @location(2) @interpolate(flat) glare: vec3f,
  // Of a body, how far out its edge lies. Then how wide its glare is, and how far out that is cut off.
  @location(3) @interpolate(flat) reaches: vec3f,
  // How much of it is drawn as a galaxy, how round that looks, how it is wound, and how much of it lies in arms.
  @location(4) @interpolate(flat) disc: vec4f,
  // How many times wider than of a faint point its core is.
  @location(5) @interpolate(flat) widens: f32,
}

const TURN = 6.283185307179586;

@vertex
fn corner(@builtin(vertex_index) corner: u32, @builtin(instance_index) one: u32) -> Drawn {
  let point = point_of(one);
  let light = light_unpacked(point.light) * left_of(point);
  let bright = max(light.r, max(light.g, light.b));
  if (bright <= 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f(), vec3f(), vec3f(), vec4f(), 1); }
  let off = vec2f(f32(corner & 1), f32(corner >> 1)) * 2 - 1;
  let radius = radius_of(point);
  // Reaches of the core, from the middle of the picture to its edges.
  let step = 2 * lens.core / eye.pixels;
  if (point.own == SOFT) {
    let share = 1 - in_small(radius);
    if (share == 0) { return Drawn(vec4f(9, 9, 0, 1), vec2f(), vec3f(), vec3f(), vec3f(), vec4f(), 1); }
    // Its light is shared out over all of it, and thins out toward its edge.
    let counts = softly(point, 1);
    let way = SOFT_REACH * off;
    let core = lens.finer * lens.finer * light * share / (counts * counts);
    let at = point.at + softly(point, 1 / lens.finer) * way * step;
    return Drawn(vec4f(at, 0, 1), way / lens.finer, core, vec3f(), vec3f(0, 1, 0), vec4f(), 1);
  }
  if (point.lean > 0 && radius > 2) {
    let lean = unpack2x16unorm(point.lean);
    // Even from its edge a galaxy looks as thick as an eighth of its width.
    let round = max(sqrt(lean.y * lean.y + 0.016), 1.5 / radius);
    let turn = (lean.x - 0.5) * TURN;
    let short_way = vec2f(cos(turn), sin(turn));
    let long_way = vec2f(-short_way.y, short_way.x);
    let reaches = off * 1.25;
    let way = radius * (reaches.x * long_way + reaches.y * round * short_way);
    let wound = f32(point.own & 1023) / 1023;
    let armed = f32((point.own >> 10) & 1023) / 1023;
    // Its arms trail. So it is wound the other way for whoever sees it from above.
    let flipped = select(1.0, -1.0, ((point.own >> 20) & 1) == 1);
    // Its light is shared out over all of it.
    var shared_out = light * TURN / (radius * radius * round * 0.36);
    // One that lies right before the eye is no brighter than its paper would be. It keeps its shape, and burns out nowhere.
    shared_out *= min(1, 1.6 / max(shared_out.r, max(shared_out.g, shared_out.b)));
    let is_disc = smoothstep(2.0, 4.0, radius);
    return Drawn(vec4f(point.at + way * step, 0, 1), reaches * vec2f(flipped, 1), shared_out, vec3f(), vec3f(), vec4f(is_disc, round, wound, armed), 1);
  }
  // The brighter a point is, the wider its glare: as much wider again for each tenfold of its light.
  let edge = select(radius, 0.0, point.lean > 0);
  let wide = max(GLARE * (1 + log2(1 + bright / 10) / log2(10.0)), 0.6 * edge);
  // Where a lamp shows its face, whoever draws bodies draws its glare as well. That one lies round the face and leaves it
  // clear. With both of them the face would be veiled.
  let faced = smoothstep(2.0, 30.0, edge);
  let glare = (1 - exp(-lens.glare * bright / MOST_GLARE)) * MOST_GLARE * (1 - faced);
  // The brightest few have a wider core as well. So whoever knows a pattern of stars finds it among all the faint ones.
  let widens = clamp(1 + WIDENS * log2(bright / WIDE_FROM) / log2(10.0), 1, WIDEST);
  // The core is gone at three reaches. The glare goes on for as long as it can be seen.
  let cut = max(3.2 * widens, wide * max(pow(300 * glare, 1 / 3.0) - 1, 0));
  // A body that shows a disc is drawn by whoever draws bodies, and leaves only its glare here.
  let core = min(1, MOST_CORE / bright) * (1 - smoothstep(1.2, 2.6, edge / widens));
  let far = edge + cut;
  return Drawn(vec4f(point.at + far * off * step, 0, 1), far * off, lens.finer * lens.finer * light * core, light / bright * glare, vec3f(edge, wide, cut), vec4f(), widens);
}

// The glare has fallen to an eighth of what it is in its middle this far out, in reaches of the core.
override GLARE: f32;
// How an arm of a small galaxy winds: how far round it goes while it leads e times further out, and how early it begins.
override WINDS: f32;
override BEGINS: f32;
// However bright a point is, its core and its glare come to no more than this.
const MOST_CORE = 30.0;
const MOST_GLARE = 0.9;
// A core grows by so much of its width with each tenfold of its light above the second of these, up to so many times.
const WIDENS = 0.7;
const WIDE_FROM = 12.0;
const WIDEST = 2.2;

@fragment
fn point(drawn: Drawn) -> @location(0) vec4f {
  if (drawn.disc.x > 0) { return vec4f(1 - exp(-drawn.core * disc(drawn.off, drawn.disc)), 0); }
  let square = dot(drawn.off, drawn.off);
  let out = sqrt(square) - drawn.reaches.x;
  let falls = max(glare(out / drawn.reaches.y) - glare(drawn.reaches.z / drawn.reaches.y), 0);
  let core = exp(-square * pow(lens.finer / drawn.widens, 2) / 2);
  return vec4f(drawn.core * core + drawn.glare * falls, 0);
}

fn glare(out: f32) -> f32 {
  let away = 1 + max(out, 0);
  return 1 / (away * away * away);
}

// A small galaxy: old and golden in the middle, and young and blue in its arms.
fn disc(at: vec2f, disc: vec4f) -> vec3f {
  let out = length(at);
  // Some chips know no angle for the very middle.
  let round = atan2(at.y, at.x + 1e-9);
  let armed = smoothstep(0.35, 0.6, disc.w);
  let wave = cos(2 * (round + WINDS * log(out + BEGINS)) + disc.z * TURN);
  let arms = 1 + 0.75 * armed * smoothstep(0.08, 0.3, out) * wave;
  let flat = exp(-4.2 * out) * smoothstep(1.2, 0.75, out) * arms;
  let middle = mix(1.4, 0.5, armed) * exp(-out * out / 0.012);
  return middle * vec3f(1.15, 0.98, 0.72) + flat * mix(vec3f(1.08, 0.98, 0.82), vec3f(0.86, 1, 1.22), armed * smoothstep(0.05, 0.4, out));
}
