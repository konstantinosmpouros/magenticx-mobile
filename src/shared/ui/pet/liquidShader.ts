/**
 * The liquid inside the orb, in SkSL: a port of the platform's shader
 * (agentic_ui/src/shared/ui/logo/logo-renderer.ts) with only what the pet uses.
 * It moves the artwork's own pixels: the inside flows and swirls, the outline
 * stays, a soft light circles the glass, and the patch behind the face is calm
 * and dark so the face reads on it. With `amount` 0 the artwork holds still.
 *
 * No Skia import here, so a test can compile it without a phone.
 */
export const LIQUID_SHADER = `
uniform shader artwork;
uniform float side;
uniform float phase;
uniform float amount;
uniform float flow;
uniform float swirl;
uniform float breath;
uniform float dim;

const float FLOW = 0.022;
const float SWIRL = 0.45;
const float SWEEP = 0.3;
const float SCALE = 0.95;

vec4 art(vec2 uv) {
  return vec4(artwork.eval(uv * side));
}

// 1 well inside the artwork, falling to 0 near its outline.
float inside(vec2 uv) {
  float r = 0.035;
  float d = r * 0.7071;
  float m = min(art(uv + vec2(r, 0.0)).a, art(uv - vec2(r, 0.0)).a);
  m = min(m, min(art(uv + vec2(0.0, r)).a, art(uv - vec2(0.0, r)).a));
  m = min(m, min(art(uv + vec2(d, d)).a, art(uv - vec2(d, d)).a));
  m = min(m, min(art(uv + vec2(d, -d)).a, art(uv - vec2(d, -d)).a));
  return smoothstep(0.5, 1.0, m);
}

// A smooth flow field, periodic in the phase (whole harmonics only: no seam).
vec2 field(vec2 q, float p) {
  return vec2(
    sin(q.y * 7.0 + 1.6 * sin(q.x * 5.0 + p) + p),
    sin(q.x * 6.0 + 1.4 * sin(q.y * 4.0 - p) - 2.0 * p)
  );
}

vec4 main(vec2 position) {
  float scale = SCALE * (1.0 + amount * breath * (0.5 - 0.5 * cos(2.0 * phase)));
  vec2 q = (position / side - 0.5) / scale + 0.5;

  // The calm patch, where the face sits.
  float calm = 1.0 - smoothstep(0.15, 0.33, length((q - vec2(0.5, 0.53)) * vec2(0.95, 1.2)));

  // Flow and swirl.
  float inner = inside(q) * amount * (1.0 - 0.8 * calm);
  vec2 r = q - 0.5;
  float far = length(r);
  float twist = SWIRL * swirl * inner * sin(phase + far * 6.0) * (1.0 - smoothstep(0.0, 0.5, far));
  r = vec2(cos(twist) * r.x - sin(twist) * r.y, sin(twist) * r.x + cos(twist) * r.y);
  vec4 color = art(r + 0.5 + FLOW * flow * inner * field(q, phase));

  // A highlight circling the glass.
  vec2 o = q - 0.5 - 0.26 * vec2(cos(phase - 2.2), sin(phase - 2.2));
  float light = 0.6 * exp(-dot(o, o) / 0.03) * (0.5 - 0.5 * cos(phase));
  color.rgb += amount * SWEEP * light * (color.a - color.rgb);

  // The calm patch: greyer, darkened towards a deep ink.
  const vec3 LUMA = vec3(0.3, 0.59, 0.11);
  vec3 calmed = mix(color.rgb, vec3(dot(color.rgb, LUMA)), 0.45) * 0.36
    + vec3(0.02, 0.03, 0.11) * color.a;
  color.rgb = mix(color.rgb, calmed, calm * 0.88);

  // Asleep or sad: paler and darker.
  color.rgb = mix(color.rgb, vec3(dot(color.rgb, LUMA)), 0.42 * dim) * (1.0 - 0.1 * dim);
  return color;
}`;
