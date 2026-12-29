// The colour of what covers the ground close by, in the tone of that ground. On the way in a ground that the engine makes
// itself comes out of the look of its globe. Only its shapes come at first, and each wide piece of it stays as light as the
// globe is there, for red, green and blue. Its own colours follow when all of it is out.
//
// A shader that asks binds what `tone.wgsl` in the Ground stage has worked out by the name `cover_tone`. It needs what
// `cover.wgsl` needs too.

// `TONES` is how many places that picture has each way. It has as many again for water, on its right.
fn toned(cover: Covered, eye: Eye) -> vec3f {
  // There is room for more pixels in the pictures of the cover than are drawn. This one is drawn whole.
  let place = cover.at * vec2f(textureDimensions(cover_colours)) / (eye.pixels * COVER_REACHES);
  let across = clamp(place.x, 0.5 / TONES, 1 - 0.5 / TONES) + select(0.0, 1.0, wet_in(cover.gloss) > 0.5);
  let tone = textureSampleLevel(cover_tone, cover_between, vec2f(across / 2, place.y), 0);
  // Up to 1 it is the share of its light that is left. What it has over 1 is how far it goes on the way to white.
  let colour = mix(cover.colour * min(tone.rgb, vec3f(1)), vec3f(1), max(tone.rgb - 1, vec3f(0)));
  // No colour gets fuller than it was or than the globe is there. What makes grey stones tan would make sand as yellow as
  // paint.
  let most = max(fullness(cover.colour), tone.a);
  let brightest = max(colour.r, max(colour.g, colour.b));
  return brightest - (brightest - colour) * min(1, most / max(fullness(colour), 0.001));
}
