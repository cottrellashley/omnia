// What is clear: skins, drops, glass. It is laid over what the lamp has lit already, and what lies behind shows through.

@group(2) @binding(0) var depths: texture_depth_2d;

struct Laid {
  @location(0) light: vec4f,
  // What is hardly there leaves the lens at what lies behind it.
  @location(1) lens: vec4f,
}

// What is clear begins to thin out where it comes so near to the eye, and is gone where the eye would enter it. So nothing
// is cut off with a hard edge.
const THINS = 0.45;

// A skin seen from straight above lets most light through. Toward its rim the eye looks along it, and it closes.
@fragment
fn clear(put: Put) -> Laid {
  take_up(put.who);
  let form = form_of(put);
  let point = point_at(put.corner.xy);
  let hit = hit_at(form, point);
  if (hit.met.enters > hit.met.leaves) { discard; }
  let sight = sight_at(point);
  let depth = textureLoad(depths, vec2i(put.corner.xy), 0);
  let solid = select(1e9, -toward_of(depth), depth > 0);
  if (hit.met.enters > solid) { discard; }
  let stuff = stuffs[form.what.y];
  let place = sight.start + hit.met.enters * sight.way;
  let look = looked(speck_at(form, point, place, hit.met.facing));
  // A look says so where the form is empty.
  if (look.glow < 0) { discard; }
  let facing = normalize(picture_way(turned(form.turn, look.facing)));
  let eye = normalize(vec3f(-picture.perspective * point, 1));
  let straight = saturate(dot(facing, eye));
  // The far side of the skin counts too, unless something solid stands before it.
  let sides = select(1.0, 1.6, hit.met.leaves < solid);
  let through = pow(stuff.clear, sides / max(straight, 0.16));

  let lamp = picture.lamp.xyz;
  let falls = 0.45 + 0.55 * dot(facing, lamp);
  let all_round = mix(samples[which].dark, samples[which].light, 0.5 + 0.5 * dot(facing, lamp)) + 0.05;
  var colour = look.wash * (LAMP / PI * falls * falls + all_round) * (1 - through);
  let halfway = normalize(lamp + eye);
  let rough = max(look.rough, 0.06);
  let a = rough * rough;
  let nh = saturate(dot(facing, halfway));
  let spread = nh * nh * (a * a - 1) + 1;
  // What is hardly there at all, as mist, throws next to nothing back.
  let mirrors = saturate(10 * (1 - stuff.clear));
  colour += LAMP * min(a * a / (PI * spread * spread), 60.0) * 0.012 * saturate(dot(facing, lamp) * 4) * mirrors;
  let edge = (0.03 + 0.75 * pow(1 - straight, 4.0)) * mirrors;
  colour += from_way(reflect(-eye, facing), rough) * edge * 0.6;
  colour += look.wash * look.glow * 3 * (1 - through);

  var closes = 1 - through * (1 - 0.6 * edge);
  if (samples[which].sight > 0) {
    let lost = exp2(-max(0.0, -place.z - 0.05) / samples[which].sight);
    colour *= lost;
    closes *= lost;
  }
  let thinned = select(1 - smoothstep(THINS, TOO_NEAR, place.z), 1.0, pieces[part].way == IS_CUT);
  let shows = form.line.x * form.line.y * thinned * select(1.0, picture.things, which == 1);
  let holds = saturate(3 * closes) * shows;
  return Laid(vec4f(colour, closes) * shows, vec4f(lens_at(place.z) * holds, 0, 0, holds));
}
