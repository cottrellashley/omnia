// Clouds of dots that glow, such as the places where an electron may be found. A dot keeps its size in the picture.

struct Dots {
  at: vec3f,
  // How far they reach, or the distance at which most of them lie.
  radius: f32,
  // The number of the shell, or 0 for anywhere in a ball.
  shell: u32,
  count: u32,
  seed: u32,
  // How large a dot is, in pixels of a picture that is 720 high.
  size: f32,
  colour: vec3f,
  glow: f32,
  // The copies that the cloud hangs on: the first, and how many. Then what they move by, or 0 where all keep step.
  copies: vec3u,
  // How far each of them strays.
  stray: f32,
}

@group(0) @binding(0) var<uniform> picture: Picture;
@group(1) @binding(0) var<uniform> samples: array<Sample, 2>;
@group(1) @binding(1) var<storage, read> rows: array<vec4u>;
@group(1) @binding(5) var<uniform> clouds: array<Dots, 64>;

struct Dot {
  @builtin(position) corner: vec4f,
  @location(0) out: vec2f,
  @location(1) @interpolate(flat) light: vec3f,
}

// How often in one beat a dot goes out and comes back somewhere else.
const TIMES = 3u;
// How bright all the dots of a cloud are together at most, on the mean over the cloud. From far away it is a spot with every
// dot in it, and that would blind.
const HEAPED = 4.0;

@vertex
fn put_dot(@builtin(vertex_index) corner: u32, @builtin(instance_index) who: u32) -> Dot {
  var dot_out: Dot;
  dot_out.corner = vec4f(0, 0, 0, 1);
  which = who >> 31;
  let dots = clouds[samples[which].firsts.w + ((who >> PIECE_AT) & 31)];
  let nth = who & NTH;
  let copy = nth / dots.count;
  let own = nth % dots.count;
  let first = bitcast<vec4f>(rows[samples[which].rows.y + 2 * (dots.copies.x + copy)]);
  let turn = bitcast<vec4f>(rows[samples[which].rows.y + 2 * (dots.copies.x + copy) + 1]);

  let clock = f32(TIMES) * picture.beat + chance(own * 5 + 1 + dots.seed * 77773);
  let life = u32(floor(clock)) % TIMES;
  let gone = fract(clock);
  let seed = stirred(own * 3 + life + dots.seed * 104729 + copy * 15485863);
  let up = 2 * chance(seed) - 1;
  let round = TURN * chance(seed + 1);
  let way = vec3f(sqrt(1 - up * up) * vec2f(cos(round), sin(round)), up);
  var far: f32;
  if (dots.shell == 0) {
    far = pow(chance(seed + 2), 1.0 / 3);
  } else {
    // The chance to lie at a distance goes as distance ^ (2 n) * exp(-2 n * distance). A sum of 2 n + 1 waits is so spread.
    var product = 1.0;
    for (var wait = 0u; wait < 2 * dots.shell + 1; wait += 1) { product *= chance(seed + 2 + wait) * 0.999 + 0.0005; }
    far = -log(product) / f32(2 * dots.shell);
  }
  // It goes along with the forms that hang on the same copy.
  let mover = stirred(dots.copies.z + copy);
  let keeps_step = dots.copies.z == 0;
  let gone_astray = astray(select(chances(mover), vec3f(0), keeps_step), select(chances(mover + 1), vec3f(0), keeps_step));
  let place = first.xyz + dots.stray * gone_astray + first.w * turned(turn, dots.at + way * far * dots.radius);
  let to_eye = (samples[which].x.xyz * place.x + samples[which].y.xyz * place.y + samples[which].z.xyz * place.z) * samples[which].reach + samples[which].at;
  let near = 1 - picture.perspective * to_eye.z;
  if (near < 0.12) { return dot_out; }
  let middle = to_eye.xy / near;
  // Nearer dots are a little larger, and those of the far side a little dimmer.
  let own_size = dots.size * picture.mark * clamp(1 / near, 0.6, 1.8);
  let spread = min(0.5 * abs(lens_at(to_eye.z)), LENS);
  let size = sqrt(own_size * own_size + spread * spread);
  let point = middle + (vec2f(vec2u(corner & 1, corner >> 1)) * 2 - 1) * max(size, 1.2 * picture.pixel) * 1.5;
  let small = min(1.0, size / (1.2 * picture.pixel));
  var strong = sin(gone * TURN / 2);
  strong = strong * strong * small * small / near * own_size * own_size / (size * size);
  if (which == 1) { strong *= picture.things; }
  if (samples[which].sight > 0) { strong *= exp2(-max(0.0, -to_eye.z) / samples[which].sight); }
  let across = dots.radius * first.w * samples[which].reach / near + own_size;
  strong *= min(1.0, HEAPED * 3.2 * across * across / (f32(dots.count) * dots.glow * own_size * own_size));
  dot_out.corner = vec4f(point / picture.half, nearness(to_eye.z), 1);
  dot_out.out = (vec2f(vec2u(corner & 1, corner >> 1)) * 2 - 1) * 1.5;
  dot_out.light = dots.colour * dots.glow * strong;
  return dot_out;
}

@fragment
fn glow(in: Dot) -> @location(0) vec4f {
  let away = dot(in.out, in.out);
  return vec4f(in.light * (exp(-3.2 * away) - 0.0008), 0);
}
